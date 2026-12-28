import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tempDbPath = path.join(os.tmpdir(), `crown_shy_sec_${process.pid}_${Date.now()}.db`);
process.env.CROWN_SHY_DB_PATH = tempDbPath;

const { createApiApp } = await import('./app.ts');

let server: http.Server;
let baseUrl = '';

function futureWeekdayIso(daysAhead = 5): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + daysAhead);
  // Ensure Monday-Friday so 12:00 Lunch and 19:00 Dinner both exist
  while (d.getUTCDay() === 0 || d.getUTCDay() === 6) {
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return d.toISOString().slice(0, 10);
}

test.before(async () => {
  const app = createApiApp();
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (addr && typeof addr === 'object') {
        baseUrl = `http://127.0.0.1:${addr.port}`;
      }
      resolve();
    });
  });
});

test.after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  for (const suffix of ['', '-wal', '-shm']) {
    const file = `${tempDbPath}${suffix}`;
    if (fs.existsSync(file)) {
      fs.unlinkSync(file);
    }
  }
});

test('Security headers & CORS origin enforcement', async () => {
  const healthRes = await fetch(`${baseUrl}/api/health`);
  assert.equal(healthRes.status, 200);
  assert.equal(healthRes.headers.get('x-powered-by'), null);
  assert.ok(healthRes.headers.get('content-security-policy')?.includes("default-src 'self'"));
  assert.equal(healthRes.headers.get('x-content-type-options'), 'nosniff');

  // Untrusted external Origin must be rejected (403)
  const evilOriginRes = await fetch(`${baseUrl}/api/restaurant`, {
    headers: { Origin: 'https://evil-attacker.example' },
  });
  assert.equal(evilOriginRes.status, 403);
});

test('SQL injection attempts on public menu and lookup endpoints return safely without error', async () => {
  const sqliMenu = await fetch(`${baseUrl}/api/menu?q=${encodeURIComponent("' OR 1=1; DROP TABLE menu_items;--")}`);
  assert.equal(sqliMenu.status, 200);
  const menuBody = (await sqliMenu.json()) as { items: unknown[] };
  assert.equal(menuBody.items.length, 0);

  // Confirm menu_items table still intact
  const verifyIntact = await fetch(`${baseUrl}/api/menu`);
  const intactBody = (await verifyIntact.json()) as { items: unknown[] };
  assert.ok(intactBody.items.length >= 19);
});

test('Unauthenticated and forged-token requests to admin routes are rejected (401)', async () => {
  const adminEndpoints = [
    ['GET', '/api/admin/overview'],
    ['GET', '/api/admin/reservations'],
    ['GET', '/api/admin/enquiries'],
    ['GET', '/api/admin/reviews'],
    ['POST', '/api/admin/menu'],
    ['PATCH', '/api/admin/restaurant'],
  ] as const;

  for (const [method, endpoint] of adminEndpoints) {
    const unauth = await fetch(`${baseUrl}${endpoint}`, { method });
    assert.equal(unauth.status, 401, `${method} ${endpoint} should reject unauthenticated access`);

    const forged = await fetch(`${baseUrl}${endpoint}`, {
      method,
      headers: { Authorization: 'Bearer forged_token_1234567890abcdef' },
    });
    assert.equal(forged.status, 401, `${method} ${endpoint} should reject forged bearer tokens`);
  }
});

test('Admin atomic bootstrap once-only claim, login, menu XSS/URL guard, and logout revocation', async () => {
  const statusBefore = (await (await fetch(`${baseUrl}/api/admin/status`)).json()) as {
    initialized: boolean;
    authenticated: boolean;
  };
  assert.equal(statusBefore.initialized, false);
  assert.equal(statusBefore.authenticated, false);

  // Short passcode rejected
  const weakClaim = await fetch(`${baseUrl}/api/admin/bootstrap`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: '123' }),
  });
  assert.equal(weakClaim.status, 400);

  // First valid bootstrap claim succeeds
  const claimRes = await fetch(`${baseUrl}/api/admin/bootstrap`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: 'CrownShy70Pine#2026' }),
  });
  assert.equal(claimRes.status, 201);
  const { token } = (await claimRes.json()) as { token: string };
  assert.ok(token.length > 20);

  // Second bootstrap attempt MUST fail (prevents admin takeover)
  const secondClaim = await fetch(`${baseUrl}/api/admin/bootstrap`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: 'AttackerPassword123' }),
  });
  assert.equal(secondClaim.status, 403);

  // Wrong password login rejected
  const badLogin = await fetch(`${baseUrl}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: 'WrongPassword123' }),
  });
  assert.equal(badLogin.status, 401);

  // Reject unsafe javascript: URL in menu item creation
  const xssUrlAttempt = await fetch(`${baseUrl}/api/admin/menu`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      name: 'Malicious Dish',
      category: 'Mains',
      service: 'Dinner',
      price: 25,
      description: 'Valid length dish description for security validation',
      imageUrl: 'javascript:alert(1)',
    }),
  });
  assert.equal(xssUrlAttempt.status, 400);

  // Valid admin menu create + delete
  const createDishRes = await fetch(`${baseUrl}/api/admin/menu`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      name: 'Seasonal Test Tart',
      category: 'Desserts',
      service: 'Dinner',
      price: 24,
      description: 'Poached pear tart with buckwheat pastry.',
      imageUrl: '/src/assets/images/crown_shy_dining_room_1796306543561.jpg',
    }),
  });
  assert.equal(createDishRes.status, 201);
  const created = (await createDishRes.json()) as { item: { id: number } };

  const delRes = await fetch(`${baseUrl}/api/admin/menu/${created.item.id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(delRes.status, 200);

  // Logout revokes token immediately
  const logoutRes = await fetch(`${baseUrl}/api/admin/logout`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(logoutRes.status, 200);

  const postLogoutAccess = await fetch(`${baseUrl}/api/admin/overview`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(postLogoutAccess.status, 401);
});

test('Reservation validation, duplicate booking 409 conflict, and IDOR-safe lookup', async () => {
  const validDate = futureWeekdayIso(5);

  // Past date rejected
  const pastRes = await fetch(`${baseUrl}/api/reservations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      date: '2020-01-15',
      timeSlot: '19:00',
      guests: 2,
      guestName: 'Past Guest',
      guestEmail: 'past@example.com',
      guestPhone: '212-555-0100',
    }),
  });
  assert.equal(pastRes.status, 400);

  // Party > 8 rejected
  const largePartyRes = await fetch(`${baseUrl}/api/reservations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      date: validDate,
      timeSlot: '19:00',
      guests: 12,
      guestName: 'Large Party',
      guestEmail: 'party@example.com',
      guestPhone: '212-555-0101',
    }),
  });
  assert.equal(largePartyRes.status, 400);

  // Valid reservation succeeds
  const bookingRes = await fetch(`${baseUrl}/api/reservations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      date: validDate,
      timeSlot: '19:00',
      guests: 2,
      guestName: 'Jordan Lee',
      guestEmail: 'jordan.lee@example.com',
      guestPhone: '(212) 555-0199',
      seatingArea: 'Window Banquette',
    }),
  });
  assert.equal(bookingRes.status, 201);
  const { reservation } = (await bookingRes.json()) as {
    reservation: { confirmationCode: string; status: string };
  };
  assert.ok(reservation.confirmationCode.startsWith('CS-'));
  assert.equal(reservation.status, 'pending');

  // Duplicate booking with same slot and email/phone rejected (409)
  const dupRes = await fetch(`${baseUrl}/api/reservations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      date: validDate,
      timeSlot: '19:00',
      guests: 2,
      guestName: 'Jordan Lee',
      guestEmail: 'JORDAN.LEE@example.com',
      guestPhone: '2125550199',
      seatingArea: 'Main Dining Room',
    }),
  });
  assert.equal(dupRes.status, 409);

  // IDOR test: confirmation code with wrong email returns 404
  const wrongEmailLookup = await fetch(
    `${baseUrl}/api/reservations/lookup?code=${reservation.confirmationCode}&email=attacker@example.com`
  );
  assert.equal(wrongEmailLookup.status, 404);

  // Missing email returns 400
  const noEmailLookup = await fetch(
    `${baseUrl}/api/reservations/lookup?code=${reservation.confirmationCode}`
  );
  assert.equal(noEmailLookup.status, 400);

  // Matching confirmation code + email returns 200 without leaking phone/email
  const okLookup = await fetch(
    `${baseUrl}/api/reservations/lookup?code=${reservation.confirmationCode}&email=jordan.lee@example.com`
  );
  assert.equal(okLookup.status, 200);
  const lookupBody = (await okLookup.json()) as { reservation: Record<string, unknown> };
  assert.equal(lookupBody.reservation.confirmationCode, reservation.confirmationCode);
  assert.equal(lookupBody.reservation.guestPhone, undefined);
});

test('Guest review moderation blocks unapproved reviews from public feed', async () => {
  const submitRev = await fetch(`${baseUrl}/api/reviews`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      authorName: 'Test Diner',
      visitType: 'Dinner',
      rating: 5,
      quote: 'Unmoderated review should stay pending until approved.',
    }),
  });
  assert.equal(submitRev.status, 201);

  const publicReviews = (await (await fetch(`${baseUrl}/api/reviews`)).json()) as {
    reviews: Array<{ authorName: string }>;
  };
  assert.equal(
    publicReviews.reviews.some((r) => r.authorName === 'Test Diner'),
    false
  );
});
