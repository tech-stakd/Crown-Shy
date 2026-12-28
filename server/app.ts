import crypto from 'node:crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import {
  claimInitialAdminPassword,
  createAdminSession,
  extractBearerToken,
  getAdminAuthStatus,
  requireAdminAuth,
  revokeBearerToken,
  verifyAdminPassword,
  verifyBearerToken,
} from './auth.ts';
import { db, runMigrationsAndSeed } from './db.ts';
import {
  adminAuthSchema,
  createEnquirySchema,
  createReservationSchema,
  createReviewSchema,
  galleryItemSchema,
  menuItemPatchSchema,
  menuItemSchema,
  restaurantInfoPatchSchema,
  updateEnquiryStatusSchema,
  updateReservationStatusSchema,
  updateReviewSchema,
} from './validation.ts';
import { formatMenuPrice, getServiceSlotsForDate, normalizeConfirmationCode } from '../src/lib/rules.ts';

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 64) || `dish-${Date.now()}`
  );
}

function mapMenuRow(row: Record<string, unknown>) {
  return {
    id: Number(row.id),
    slug: String(row.slug),
    name: String(row.name),
    category: String(row.category),
    service: String(row.service),
    price: Number(row.price),
    priceLabel: formatMenuPrice(Number(row.price), String(row.price_label || '')),
    description: String(row.description),
    ingredients: String(row.ingredients || ''),
    dietaryInfo: String(row.dietary_info || ''),
    isVegetarian: Boolean(row.is_vegetarian),
    isAvailable: Boolean(row.is_available),
    isFeatured: Boolean(row.is_featured),
    imageUrl: String(row.image_url || ''),
    modelType: String(row.model_type || 'plate'),
  };
}

export function createApiApp() {
  runMigrationsAndSeed();

  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'", 'https://maps.googleapis.com', 'https://maps.gstatic.com'],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
          imgSrc: ["'self'", 'data:', 'blob:', 'https://maps.googleapis.com', 'https://maps.gstatic.com', 'https://*.ggpht.com'],
          connectSrc: ["'self'", 'https://maps.googleapis.com', 'https://fonts.googleapis.com'],
          workerSrc: ["'self'", 'blob:'],
          frameAncestors: ["'self'", 'https://aistudio.google.com', 'https://*.google.com'],
        },
      },
      crossOriginEmbedderPolicy: false,
      frameguard: false, // Allow AI Studio preview iframe
    })
  );

  // Strict origin check on state-changing requests when Origin is present
  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    const origin = req.headers.origin;
    if (origin) {
      const host = req.headers['x-forwarded-host'] || req.headers.host;
      const allowedAppUrl = process.env.APP_URL ? new URL(process.env.APP_URL).origin : null;
      const originHost = (() => {
        try {
          return new URL(origin).host;
        } catch {
          return '';
        }
      })();
      const hostMatches = typeof host === 'string' && originHost === host;
      const appUrlMatches = allowedAppUrl !== null && origin === allowedAppUrl;
      const isLocalDev = originHost.startsWith('localhost:') || originHost.startsWith('127.0.0.1:');
      if (!hostMatches && !appUrlMatches && !isLocalDev) {
        res.status(403).json({ error: 'Cross-origin request rejected.' });
        return;
      }
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.use(express.json({ limit: '100kb' }));

  const generalLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 180,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests. Please slow down.' },
  });

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 15,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many sign-in attempts. Please try again in 15 minutes.' },
  });

  const writeFormLimiter = rateLimit({
    windowMs: 10 * 60 * 1000,
    max: 25,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Submission limit reached. Please wait a few minutes.' },
  });

  app.use('/api', generalLimiter);

  // Health
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'crown-shy-api' });
  });

  // Public restaurant details
  app.get('/api/restaurant', (_req, res) => {
    const info = db.prepare('SELECT * FROM restaurant_info WHERE id = 1').get() as Record<string, unknown> | undefined;
    if (!info) {
      res.status(404).json({ error: 'Restaurant metadata unavailable.' });
      return;
    }
    res.json({
      name: info.name,
      tagline: info.tagline,
      address: info.address,
      neighborhood: info.neighborhood,
      phone: info.phone,
      ordersEmail: info.orders_email,
      eventsEmail: info.events_email,
      website: info.website,
      instagram: info.instagram,
      mapsUrl: info.maps_url,
      latitude: info.latitude,
      longitude: info.longitude,
      award: info.award,
      founders: info.founders,
      hoursSummary: info.hours_summary,
      announcement: info.announcement,
    });
  });

  // Public Menu
  app.get('/api/menu', (req, res) => {
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const service = typeof req.query.service === 'string' ? req.query.service.trim() : '';
    const vegOnly = req.query.vegetarian === 'true';
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const includeUnavailable = req.query.includeUnavailable === 'true' && verifyBearerToken(extractBearerToken(req));

    const clauses: string[] = [];
    const params: Array<string | number> = [];

    if (!includeUnavailable) {
      clauses.push('is_available = 1');
    }
    if (category && category !== 'All') {
      clauses.push('category = ?');
      params.push(category);
    }
    if (service && service !== 'All') {
      clauses.push('LOWER(service) LIKE ?');
      params.push(`%${service.toLowerCase()}%`);
    }
    if (vegOnly) {
      clauses.push('is_vegetarian = 1');
    }
    if (q) {
      clauses.push('(LOWER(name) LIKE ? OR LOWER(description) LIKE ? OR LOWER(ingredients) LIKE ? OR LOWER(category) LIKE ?)');
      const like = `%${q}%`;
      params.push(like, like, like, like);
    }

    const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const rows = db
      .prepare(`SELECT * FROM menu_items ${where} ORDER BY is_featured DESC, id ASC`)
      .all(...params) as Array<Record<string, unknown>>;

    res.json({ items: rows.map(mapMenuRow) });
  });

  app.get('/api/menu/:slug', (req, res) => {
    const slug = String(req.params.slug || '').trim();
    const row = db.prepare('SELECT * FROM menu_items WHERE slug = ?').get(slug) as Record<string, unknown> | undefined;
    if (!row) {
      res.status(404).json({ error: 'Menu item not found.' });
      return;
    }
    const relatedRows = db
      .prepare('SELECT * FROM menu_items WHERE category = ? AND slug != ? AND is_available = 1 LIMIT 3')
      .all(String(row.category), slug) as Array<Record<string, unknown>>;

    res.json({
      item: mapMenuRow(row),
      related: relatedRows.map(mapMenuRow),
    });
  });

  // Public Gallery
  app.get('/api/gallery', (_req, res) => {
    const rows = db.prepare('SELECT * FROM gallery_items ORDER BY id ASC').all() as Array<Record<string, unknown>>;
    res.json({
      items: rows.map((r) => ({
        id: Number(r.id),
        title: String(r.title),
        category: String(r.category),
        caption: String(r.caption),
        imageUrl: String(r.image_url),
        aspectRatio: String(r.aspect_ratio),
      })),
    });
  });

  // Public Reviews (only approved)
  app.get('/api/reviews', (_req, res) => {
    const rows = db
      .prepare("SELECT id, author_name, source, visit_type, rating, quote, is_verified, created_at FROM reviews WHERE status = 'approved' ORDER BY is_verified DESC, id DESC")
      .all() as Array<Record<string, unknown>>;
    res.json({
      reviews: rows.map((r) => ({
        id: Number(r.id),
        authorName: String(r.author_name),
        source: String(r.source),
        visitType: String(r.visit_type),
        rating: Number(r.rating),
        quote: String(r.quote),
        isVerified: Boolean(r.is_verified),
        createdAt: String(r.created_at),
      })),
    });
  });

  app.post('/api/reviews', writeFormLimiter, (req, res) => {
    const parsed = createReviewSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid review submission.' });
      return;
    }
    const { authorName, visitType, rating, quote } = parsed.data;
    const result = db
      .prepare(
        "INSERT INTO reviews (author_name, source, visit_type, rating, quote, is_verified, status) VALUES (?, 'Guest Submission (Pending Moderation)', ?, ?, ?, 0, 'pending')"
      )
      .run(authorName, visitType, rating, quote);

    res.status(201).json({
      id: Number(result.lastInsertRowid),
      status: 'pending',
      message: 'Thank you. Your feedback has been received and queued for review.',
    });
  });

  // Reservations availability & booking
  app.get('/api/reservations/availability', (req, res) => {
    const date = typeof req.query.date === 'string' ? req.query.date.trim() : '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      res.status(400).json({ error: 'Valid date parameter (YYYY-MM-DD) is required.' });
      return;
    }

    const countsRows = db
      .prepare(
        "SELECT time_slot, COUNT(*) as booked FROM reservations WHERE reservation_date = ? AND status IN ('pending', 'confirmed', 'seated') GROUP BY time_slot"
      )
      .all(date) as Array<{ time_slot: string; booked: number }>;

    const countsMap: Record<string, number> = {};
    for (const r of countsRows) {
      countsMap[r.time_slot] = Number(r.booked);
    }

    const slots = getServiceSlotsForDate(date, countsMap, 6);
    res.json({ date, slots });
  });

  app.post('/api/reservations', writeFormLimiter, (req, res) => {
    const parsed = createReservationSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid reservation details.' });
      return;
    }

    const data = parsed.data;
    const normalizedEmail = data.guestEmail.toLowerCase();
    const normalizedPhone = data.guestPhone.replace(/\D/g, '');

    try {
      db.exec('BEGIN IMMEDIATE');

      // Duplicate booking protection (same guest email or phone digits on same date & time slot)
      const existingDup = db
        .prepare(
          `SELECT id, confirmation_code FROM reservations
           WHERE reservation_date = ? AND time_slot = ?
           AND status IN ('pending', 'confirmed', 'seated')
           AND (LOWER(guest_email) = ? OR REPLACE(REPLACE(REPLACE(REPLACE(guest_phone, '-', ''), ' ', ''), '(', ''), ')', '') = ?)
           LIMIT 1`
        )
        .get(data.date, data.timeSlot, normalizedEmail, normalizedPhone) as
        | { id: number; confirmation_code: string }
        | undefined;

      if (existingDup) {
        db.exec('ROLLBACK');
        res.status(409).json({
          error: `A reservation for this contact at ${data.timeSlot} on ${data.date} already exists (${existingDup.confirmation_code}).`,
        });
        return;
      }

      // Capacity check (max 6 tables per seating slot)
      const countRow = db
        .prepare(
          "SELECT COUNT(*) as booked FROM reservations WHERE reservation_date = ? AND time_slot = ? AND status IN ('pending', 'confirmed', 'seated')"
        )
        .get(data.date, data.timeSlot) as { booked: number };

      if (Number(countRow.booked) >= 6) {
        db.exec('ROLLBACK');
        res.status(409).json({ error: 'Selected seating time is fully committed. Please choose another time.' });
        return;
      }

      const confirmationCode = `CS-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

      const insertRes = db
        .prepare(
          `INSERT INTO reservations (
            confirmation_code, reservation_date, time_slot, guests,
            guest_name, guest_email, guest_phone, seating_area, special_requests, status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`
        )
        .run(
          confirmationCode,
          data.date,
          data.timeSlot,
          data.guests,
          data.guestName,
          normalizedEmail,
          data.guestPhone,
          data.seatingArea,
          data.specialRequests
        );

      db.exec('COMMIT');

      res.status(201).json({
        reservation: {
          id: Number(insertRes.lastInsertRowid),
          confirmationCode,
          date: data.date,
          timeSlot: data.timeSlot,
          guests: data.guests,
          guestName: data.guestName,
          seatingArea: data.seatingArea,
          status: 'pending',
        },
      });
    } catch (err) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // ignore rollback failure
      }
      throw err;
    }
  });

  // Lookup reservation requires BOTH confirmation code and matching email (prevents IDOR)
  app.get('/api/reservations/lookup', (req, res) => {
    const rawCode = typeof req.query.code === 'string' ? normalizeConfirmationCode(req.query.code) : '';
    const email = typeof req.query.email === 'string' ? req.query.email.trim().toLowerCase() : '';
    if (!rawCode || !email) {
      res.status(400).json({ error: 'Both confirmation code and email are required to inspect a booking.' });
      return;
    }

    const row = db
      .prepare(
        'SELECT confirmation_code, reservation_date, time_slot, guests, guest_name, seating_area, status, created_at FROM reservations WHERE confirmation_code = ? AND LOWER(guest_email) = ?'
      )
      .get(rawCode, email) as Record<string, unknown> | undefined;

    if (!row) {
      res.status(404).json({ error: 'No matching reservation found for that code and email.' });
      return;
    }

    res.json({
      reservation: {
        confirmationCode: String(row.confirmation_code),
        date: String(row.reservation_date),
        timeSlot: String(row.time_slot),
        guests: Number(row.guests),
        guestName: String(row.guest_name),
        seatingArea: String(row.seating_area),
        status: String(row.status),
        createdAt: String(row.created_at),
      },
    });
  });

  // Contact Enquiries
  app.post('/api/enquiries', writeFormLimiter, (req, res) => {
    const parsed = createEnquirySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid enquiry submission.' });
      return;
    }
    const { name, email, phone, topic, message } = parsed.data;
    const result = db
      .prepare('INSERT INTO enquiries (name, email, phone, topic, message, status) VALUES (?, ?, ?, ?, ?, ?)')
      .run(name, email.toLowerCase(), phone, topic, message, 'new');

    res.status(201).json({
      id: Number(result.lastInsertRowid),
      message: 'Your enquiry has been logged for our hospitality team at 70 Pine Street.',
    });
  });

  // Admin Auth Routes
  app.get('/api/admin/status', (req, res) => {
    const status = getAdminAuthStatus();
    const authenticated = verifyBearerToken(extractBearerToken(req));
    res.json({ ...status, authenticated });
  });

  app.post('/api/admin/bootstrap', authLimiter, async (req, res) => {
    const parsed = adminAuthSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Password must be at least 8 characters.' });
      return;
    }
    const claim = await claimInitialAdminPassword(parsed.data.password);
    if (!claim.ok) {
      res.status(403).json({ error: claim.error || 'Admin account is already initialized.' });
      return;
    }
    const session = createAdminSession();
    res.status(201).json({ token: session.token, expiresAt: session.expiresAt });
  });

  app.post('/api/admin/login', authLimiter, async (req, res) => {
    const parsed = adminAuthSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid credentials format.' });
      return;
    }
    const status = getAdminAuthStatus();
    if (!status.initialized) {
      res.status(400).json({ error: 'Admin password has not been configured yet.' });
      return;
    }
    const valid = await verifyAdminPassword(parsed.data.password);
    if (!valid) {
      res.status(401).json({ error: 'Invalid administrator credentials.' });
      return;
    }
    const session = createAdminSession();
    res.json({ token: session.token, expiresAt: session.expiresAt });
  });

  app.post('/api/admin/logout', requireAdminAuth, (req, res) => {
    revokeBearerToken(extractBearerToken(req));
    res.json({ ok: true });
  });

  // Protected Admin Routes
  app.get('/api/admin/overview', requireAdminAuth, (_req, res) => {
    const totalReservations = (db.prepare('SELECT COUNT(*) as c FROM reservations').get() as { c: number }).c;
    const pendingReservations = (
      db.prepare("SELECT COUNT(*) as c FROM reservations WHERE status = 'pending'").get() as { c: number }
    ).c;
    const confirmedReservations = (
      db.prepare("SELECT COUNT(*) as c FROM reservations WHERE status = 'confirmed'").get() as { c: number }
    ).c;
    const menuCount = (db.prepare('SELECT COUNT(*) as c FROM menu_items').get() as { c: number }).c;
    const openEnquiries = (db.prepare("SELECT COUNT(*) as c FROM enquiries WHERE status = 'new'").get() as { c: number }).c;
    const pendingReviews = (
      db.prepare("SELECT COUNT(*) as c FROM reviews WHERE status = 'pending'").get() as { c: number }
    ).c;

    res.json({
      metrics: {
        totalReservations,
        pendingReservations,
        confirmedReservations,
        menuCount,
        openEnquiries,
        pendingReviews,
      },
    });
  });

  app.get('/api/admin/reservations', requireAdminAuth, (_req, res) => {
    const rows = db
      .prepare('SELECT * FROM reservations ORDER BY reservation_date ASC, time_slot ASC, id DESC')
      .all() as Array<Record<string, unknown>>;

    res.json({
      reservations: rows.map((r) => ({
        id: Number(r.id),
        confirmationCode: String(r.confirmation_code),
        date: String(r.reservation_date),
        timeSlot: String(r.time_slot),
        guests: Number(r.guests),
        guestName: String(r.guest_name),
        guestEmail: String(r.guest_email),
        guestPhone: String(r.guest_phone),
        seatingArea: String(r.seating_area),
        specialRequests: String(r.special_requests || ''),
        status: String(r.status),
        createdAt: String(r.created_at),
      })),
    });
  });

  app.patch('/api/admin/reservations/:id', requireAdminAuth, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid reservation ID.' });
      return;
    }
    const parsed = updateReservationStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid reservation status.' });
      return;
    }
    const result = db.prepare('UPDATE reservations SET status = ? WHERE id = ?').run(parsed.data.status, id);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Reservation not found.' });
      return;
    }
    res.json({ id, status: parsed.data.status });
  });

  app.post('/api/admin/menu', requireAdminAuth, (req, res) => {
    const parsed = menuItemSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid menu item payload.' });
      return;
    }
    const d = parsed.data;
    const baseSlug = slugify(d.name);
    const exists = db.prepare('SELECT id FROM menu_items WHERE slug = ?').get(baseSlug);
    const slug = exists ? `${baseSlug}-${crypto.randomBytes(2).toString('hex')}` : baseSlug;

    const result = db
      .prepare(
        `INSERT INTO menu_items (
          slug, name, category, service, price, price_label, description,
          ingredients, dietary_info, is_vegetarian, is_available, is_featured, image_url, model_type
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        slug,
        d.name,
        d.category,
        d.service,
        d.price,
        d.priceLabel,
        d.description,
        d.ingredients,
        d.dietaryInfo,
        d.isVegetarian ? 1 : 0,
        d.isAvailable ? 1 : 0,
        d.isFeatured ? 1 : 0,
        d.imageUrl,
        d.modelType
      );

    const created = db.prepare('SELECT * FROM menu_items WHERE id = ?').get(Number(result.lastInsertRowid)) as Record<
      string,
      unknown
    >;
    res.status(201).json({ item: mapMenuRow(created) });
  });

  app.patch('/api/admin/menu/:id', requireAdminAuth, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid menu item ID.' });
      return;
    }
    const parsed = menuItemPatchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid menu update payload.' });
      return;
    }

    const existing = db.prepare('SELECT * FROM menu_items WHERE id = ?').get(id) as Record<string, unknown> | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Menu item not found.' });
      return;
    }

    const d = parsed.data;
    db.prepare(
      `UPDATE menu_items SET
        name = ?, category = ?, service = ?, price = ?, price_label = ?,
        description = ?, ingredients = ?, dietary_info = ?, is_vegetarian = ?,
        is_available = ?, is_featured = ?, image_url = ?, model_type = ?
       WHERE id = ?`
    ).run(
      String(d.name ?? existing.name),
      String(d.category ?? existing.category),
      String(d.service ?? existing.service),
      Number(d.price ?? existing.price),
      String(d.priceLabel ?? existing.price_label ?? ''),
      String(d.description ?? existing.description),
      String(d.ingredients ?? existing.ingredients ?? ''),
      String(d.dietaryInfo ?? existing.dietary_info ?? ''),
      d.isVegetarian !== undefined ? (d.isVegetarian ? 1 : 0) : Number(existing.is_vegetarian),
      d.isAvailable !== undefined ? (d.isAvailable ? 1 : 0) : Number(existing.is_available),
      d.isFeatured !== undefined ? (d.isFeatured ? 1 : 0) : Number(existing.is_featured),
      String(d.imageUrl ?? existing.image_url ?? ''),
      String(d.modelType ?? existing.model_type ?? 'plate'),
      id
    );

    const updated = db.prepare('SELECT * FROM menu_items WHERE id = ?').get(id) as Record<string, unknown>;
    res.json({ item: mapMenuRow(updated) });
  });

  app.delete('/api/admin/menu/:id', requireAdminAuth, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid menu item ID.' });
      return;
    }
    const result = db.prepare('DELETE FROM menu_items WHERE id = ?').run(id);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Menu item not found.' });
      return;
    }
    res.json({ deleted: id });
  });

  app.post('/api/admin/gallery', requireAdminAuth, (req, res) => {
    const parsed = galleryItemSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid gallery payload.' });
      return;
    }
    const d = parsed.data;
    const result = db
      .prepare('INSERT INTO gallery_items (title, category, caption, image_url, aspect_ratio) VALUES (?, ?, ?, ?, ?)')
      .run(d.title, d.category, d.caption, d.imageUrl, d.aspectRatio);
    res.status(201).json({ id: Number(result.lastInsertRowid), ...d });
  });

  app.delete('/api/admin/gallery/:id', requireAdminAuth, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid gallery ID.' });
      return;
    }
    const result = db.prepare('DELETE FROM gallery_items WHERE id = ?').run(id);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Gallery item not found.' });
      return;
    }
    res.json({ deleted: id });
  });

  app.get('/api/admin/enquiries', requireAdminAuth, (_req, res) => {
    const rows = db.prepare('SELECT * FROM enquiries ORDER BY id DESC').all() as Array<Record<string, unknown>>;
    res.json({
      enquiries: rows.map((r) => ({
        id: Number(r.id),
        name: String(r.name),
        email: String(r.email),
        phone: String(r.phone || ''),
        topic: String(r.topic),
        message: String(r.message),
        status: String(r.status),
        createdAt: String(r.created_at),
      })),
    });
  });

  app.patch('/api/admin/enquiries/:id', requireAdminAuth, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid enquiry ID.' });
      return;
    }
    const parsed = updateEnquiryStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid enquiry status.' });
      return;
    }
    const result = db.prepare('UPDATE enquiries SET status = ? WHERE id = ?').run(parsed.data.status, id);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Enquiry not found.' });
      return;
    }
    res.json({ id, status: parsed.data.status });
  });

  app.get('/api/admin/reviews', requireAdminAuth, (_req, res) => {
    const rows = db.prepare('SELECT * FROM reviews ORDER BY id DESC').all() as Array<Record<string, unknown>>;
    res.json({
      reviews: rows.map((r) => ({
        id: Number(r.id),
        authorName: String(r.author_name),
        source: String(r.source),
        visitType: String(r.visit_type),
        rating: Number(r.rating),
        quote: String(r.quote),
        isVerified: Boolean(r.is_verified),
        status: String(r.status),
        createdAt: String(r.created_at),
      })),
    });
  });

  app.patch('/api/admin/reviews/:id', requireAdminAuth, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid review ID.' });
      return;
    }
    const parsed = updateReviewSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid review status.' });
      return;
    }
    const result = db.prepare('UPDATE reviews SET status = ? WHERE id = ?').run(parsed.data.status, id);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Review not found.' });
      return;
    }
    res.json({ id, status: parsed.data.status });
  });

  app.patch('/api/admin/restaurant', requireAdminAuth, (req, res) => {
    const parsed = restaurantInfoPatchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid restaurant details.' });
      return;
    }
    const existing = db.prepare('SELECT * FROM restaurant_info WHERE id = 1').get() as Record<string, unknown>;
    const d = parsed.data;
    db.prepare(
      `UPDATE restaurant_info SET tagline = ?, phone = ?, orders_email = ?, events_email = ?, hours_summary = ?, announcement = ? WHERE id = 1`
    ).run(
      String(d.tagline ?? existing.tagline ?? ''),
      String(d.phone ?? existing.phone ?? ''),
      String(d.ordersEmail ?? existing.orders_email ?? ''),
      String(d.eventsEmail ?? existing.events_email ?? ''),
      String(d.hoursSummary ?? existing.hours_summary ?? ''),
      String(d.announcement ?? existing.announcement ?? '')
    );
    res.json({ ok: true });
  });

  // Dynamic Sitemap & Robots.txt
  app.get('/sitemap.xml', (req, res) => {
    const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    const staticRoutes = ['/', '/about', '/menu', '/gallery', '/reservations', '/contact'];
    const slugs = (db.prepare('SELECT slug FROM menu_items WHERE is_available = 1').all() as Array<{ slug: string }>).map(
      (r) => `/menu/${r.slug}`
    );
    const urls = [...staticRoutes, ...slugs]
      .map((u) => `  <url><loc>${baseUrl.replace(/\/$/, '')}${u}</loc></url>`)
      .join('\n');

    res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`);
  });

  app.get('/robots.txt', (_req, res) => {
    res.type('text/plain').send('User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/admin\n');
  });

  // Return clean JSON 404 for unknown /api routes
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Safe error handler (never expose internal stack traces)
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[Crown Shy API Error]:', err.message);
    res.status(500).json({ error: 'An unexpected server error occurred.' });
  });

  return app;
}
