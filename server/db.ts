import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const DB_PATH = (() => {
  if (process.env.CROWN_SHY_DB_PATH) {
    return process.env.CROWN_SHY_DB_PATH;
  }
  const dataDir = path.resolve(process.cwd(), 'data');
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  return path.join(dataDir, 'crown_shy.db');
})();
export const db = new DatabaseSync(DB_PATH);

// Enable WAL and foreign keys
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
`);

export function runMigrationsAndSeed() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const applied = db
    .prepare('SELECT version FROM schema_migrations WHERE version = 1')
    .get() as { version: number } | undefined;

  if (!applied) {
    db.exec(`
      CREATE TABLE IF NOT EXISTS restaurant_info (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        name TEXT NOT NULL,
        tagline TEXT NOT NULL,
        address TEXT NOT NULL,
        neighborhood TEXT NOT NULL,
        phone TEXT NOT NULL,
        orders_email TEXT NOT NULL,
        events_email TEXT NOT NULL,
        website TEXT NOT NULL,
        instagram TEXT NOT NULL,
        maps_url TEXT NOT NULL,
        latitude REAL NOT NULL,
        longitude REAL NOT NULL,
        award TEXT NOT NULL,
        founders TEXT NOT NULL,
        hours_summary TEXT NOT NULL,
        announcement TEXT NOT NULL DEFAULT ''
      );

      CREATE TABLE IF NOT EXISTS menu_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        slug TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        category TEXT NOT NULL,
        service TEXT NOT NULL,
        price REAL NOT NULL,
        price_label TEXT NOT NULL DEFAULT '',
        description TEXT NOT NULL,
        ingredients TEXT NOT NULL DEFAULT '',
        dietary_info TEXT NOT NULL DEFAULT '',
        is_vegetarian INTEGER NOT NULL DEFAULT 0,
        is_available INTEGER NOT NULL DEFAULT 1,
        is_featured INTEGER NOT NULL DEFAULT 0,
        image_url TEXT NOT NULL DEFAULT '',
        model_type TEXT NOT NULL DEFAULT 'plate',
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS gallery_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        category TEXT NOT NULL,
        caption TEXT NOT NULL,
        image_url TEXT NOT NULL,
        aspect_ratio TEXT NOT NULL DEFAULT 'landscape',
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS reservations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        confirmation_code TEXT NOT NULL UNIQUE,
        reservation_date TEXT NOT NULL,
        time_slot TEXT NOT NULL,
        guests INTEGER NOT NULL,
        guest_name TEXT NOT NULL,
        guest_email TEXT NOT NULL,
        guest_phone TEXT NOT NULL,
        seating_area TEXT NOT NULL DEFAULT 'Main Dining Room',
        special_requests TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'pending',
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE INDEX IF NOT EXISTS idx_reservations_date_slot
        ON reservations (reservation_date, time_slot, status);

      CREATE TABLE IF NOT EXISTS enquiries (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT NOT NULL,
        phone TEXT NOT NULL DEFAULT '',
        topic TEXT NOT NULL,
        message TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'new',
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS reviews (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        author_name TEXT NOT NULL,
        source TEXT NOT NULL,
        visit_type TEXT NOT NULL,
        rating INTEGER NOT NULL DEFAULT 5,
        quote TEXT NOT NULL,
        is_verified INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'pending',
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS admin_credentials (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        password_hash TEXT NOT NULL,
        claimed_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS admin_sessions (
        token_hash TEXT PRIMARY KEY,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        expires_at INTEGER NOT NULL
      );

      INSERT INTO schema_migrations (version) VALUES (1);
    `);
  }

  seedVerifiedCrownShyData();
}

function seedVerifiedCrownShyData() {
  const existingInfo = db.prepare('SELECT id FROM restaurant_info WHERE id = 1').get();
  if (!existingInfo) {
    db.prepare(`
      INSERT INTO restaurant_info (
        id, name, tagline, address, neighborhood, phone, orders_email, events_email,
        website, instagram, maps_url, latitude, longitude, award, founders, hours_summary, announcement
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      1,
      'Crown Shy',
      'Contemporary American · Ground Floor of 70 Pine Street',
      '70 Pine St, New York, NY 10005, United States',
      'Financial District, Lower Manhattan',
      '(212) 517-1932',
      'orders@crownshy.nyc',
      'events@crownshy.nyc',
      'https://www.crownshy.nyc/',
      '@crownshynyc',
      'https://maps.app.goo.gl/ovJ6mrczHQTEwJT7A',
      40.7064,
      -74.0076,
      'One Michelin Star · Awarded 2019 & Maintained',
      'Chef James Kent & Restaurateur Jeff Katz',
      'Lunch: Mon–Fri 11:30 AM – 2:00 PM | Dinner: Sun–Wed 5:00 PM – 9:30 PM, Thu–Sat 5:00 PM – 10:00 PM',
      'Reservations release 28 days in advance at 10:00 AM EST. Private dining available in the Pearl & Cedar rooms.'
    );
  }

  const menuCount = (db.prepare('SELECT COUNT(*) as c FROM menu_items').get() as { c: number }).c;
  if (menuCount === 0) {
    const insertMenu = db.prepare(`
      INSERT INTO menu_items (
        slug, name, category, service, price, price_label, description,
        ingredients, dietary_info, is_vegetarian, is_available, is_featured, image_url, model_type
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const items: Array<[string, string, string, string, number, string, string, string, string, number, number, number, string, string]> = [
      [
        'pull-apart-bread',
        'Pull-Apart Bread',
        'Starters',
        'Dinner',
        0,
        'Complimentary',
        'Signature warm glazed brioche pull-apart loaf served with seasonal spread.',
        'Brioche dough, seasonal herb & pistachio glaze, cultured butter',
        'Vegetarian · Contains Wheat, Dairy, Tree Nuts',
        1,
        1,
        1,
        '/src/assets/images/crown_shy_pull_apart_bread_1796306541958.jpg',
        'bread',
      ],
      [
        'gruyere-fritters',
        'Gruyère Fritters',
        'Starters',
        'Dinner',
        18,
        '$18',
        'Crisp golden Gruyère cheese fritters dusted with bright lime zest and chili.',
        'Aged Gruyère, pâte à choux, lime zest, chili',
        'Vegetarian · Contains Dairy, Eggs, Wheat',
        1,
        1,
        1,
        '/src/assets/images/crown_shy_gruyere_fritters_1796306542811.jpg',
        'fritters',
      ],
      [
        'white-bean-hummus',
        'White Bean Hummus',
        'Starters',
        'Dinner',
        17,
        '$17',
        "Silky white bean hummus layered with spicy 'nduja, pine nuts, and puffy pooris.",
        "White beans, 'nduja, toasted pine nuts, puffed poori bread",
        'Contains Pork, Wheat, Tree Nuts (Pine Nuts)',
        0,
        1,
        0,
        '',
        'plate',
      ],
      [
        'oysters-sherry-consomme',
        'Oysters',
        'Starters',
        'Dinner',
        21,
        '$21',
        'Chilled oysters served in crisp sherry consommé.',
        'Coastal oysters, sherry consommé',
        'Shellfish · Gluten-Free',
        0,
        1,
        0,
        '',
        'plate',
      ],
      [
        'spiced-shrimp-cocktail',
        'Spiced Shrimp Cocktail',
        'Starters',
        'Lunch',
        20,
        '$20',
        'Chilled poached shrimp paired with house-spiced cocktail sauce.',
        'Poached shrimp, horseradish, citrus, house cocktail spice',
        'Shellfish · Gluten-Free',
        0,
        1,
        0,
        '',
        'plate',
      ],
      [
        'romaine-green-goddess',
        'Romaine, Green Goddess, Breadcrumbs',
        'Starters',
        'Lunch',
        19,
        '$19',
        'Crisp romaine dressed with herbaceous Green Goddess and toasted breadcrumbs.',
        'Romaine hearts, tarragon, herbs, toasted breadcrumbs',
        'Vegetarian · Contains Wheat',
        1,
        1,
        0,
        '',
        'plate',
      ],
      [
        'beet-salad',
        'Beet Salad',
        'Starters',
        'Lunch',
        25,
        '$25',
        'Seasonal composed beet salad with bright herbaceous accents.',
        'Heirloom beets, citrus, garden herbs',
        'Vegetarian · Gluten-Free',
        1,
        1,
        0,
        '',
        'plate',
      ],
      [
        'eggplant-lasagna',
        'Eggplant Lasagna',
        'Mains',
        'Lunch',
        32,
        '$32',
        'Roasted eggplant layered with delicate pasta sheets and blistered tomato sauce.',
        'Roasted eggplant, pasta, aged cheese, tomato ragù',
        'Vegetarian · Contains Wheat, Dairy',
        1,
        1,
        0,
        '',
        'plate',
      ],
      [
        'pork-katsu-sandwich',
        'Pork Katsu Sandwich',
        'Mains',
        'Lunch',
        29,
        '$29',
        'Crisp panko-crusted pork cutlet served on toasted bread.',
        'Heritage pork loin, panko crust, toasted bread, house sauce',
        'Contains Pork, Wheat',
        0,
        1,
        0,
        '',
        'plate',
      ],
      [
        'ora-king-salmon',
        'Ora King Salmon',
        'Mains',
        'Lunch',
        29,
        '$29',
        'Pan-roasted Ora King salmon finished with seasonal aromatics.',
        'Ora King salmon, seasonal herbs, citrus',
        'Pescatarian · Gluten-Free',
        0,
        1,
        0,
        '',
        'plate',
      ],
      [
        'seared-scallops',
        'Seared Scallops',
        'Mains',
        'Dinner',
        36,
        '$36',
        'Caramelized sea scallops seared crisp on cast iron.',
        'Dayboat sea scallops, browned butter, seasonal garnish',
        'Shellfish · Contains Dairy',
        0,
        1,
        0,
        '',
        'plate',
      ],
      [
        'squash-agnolotti',
        'Squash Agnolotti',
        'Mains',
        'Dinner',
        42,
        '$42',
        'Handmade squash agnolotti finished with English Shropshire cheese and black truffle.',
        'Winter squash, handmade pasta, English Shropshire cheese, black truffle',
        'Vegetarian · Contains Wheat, Dairy, Eggs',
        1,
        1,
        0,
        '',
        'plate',
      ],
      [
        'monkfish-littleneck-clams',
        'Monkfish, Littleneck Clams',
        'Mains',
        'Dinner',
        48,
        '$48',
        'Roasted monkfish paired with steamed littleneck clams in savory broth.',
        'Monkfish, littleneck clams, shellfish reduction',
        'Pescatarian · Shellfish',
        0,
        1,
        0,
        '',
        'plate',
      ],
      [
        'grilled-citrus-chicken',
        'Grilled Citrus-Marinated Chicken',
        'Mains',
        'Lunch & Dinner',
        49,
        '$49',
        'Charred citrus-marinated chicken served with signature Crown Shy hot sauce.',
        'Pasture-raised chicken, citrus marinade, Crown Shy hot sauce, charred lemon',
        'Gluten-Free',
        0,
        1,
        1,
        '/src/assets/images/crown_shy_roasted_chicken_1796306543673.jpg',
        'chicken',
      ],
      [
        'roasted-short-rib',
        'Roasted Short Rib',
        'Mains',
        'Dinner',
        138,
        '$138',
        'Whole roasted short rib for sharing, accompanied by golden meat pie and condiments.',
        'Beef short rib, puff-pastry meat pie, house condiments',
        'Contains Wheat, Dairy',
        0,
        1,
        1,
        '/src/assets/images/crown_shy_short_rib_1796306544003.jpg',
        'shortrib',
      ],
      [
        'sticky-toffee-pudding',
        'Sticky Toffee Pudding (For Two)',
        'Desserts',
        'Dinner',
        28,
        '$28',
        'Warm sticky toffee pudding for two with toasted pecans and crisp apple sorbet.',
        'Dates, butterscotch toffee, pecans, apple sorbet',
        'Vegetarian · Contains Wheat, Dairy, Tree Nuts (Pecans)',
        1,
        1,
        1,
        '',
        'dessert',
      ],
      [
        'jardin-cocktail',
        'Jardin',
        'Cocktails',
        'Bar & Dining',
        21,
        '$21',
        'Clarified milk punch with vodka, Earl Grey, peach, lavender, and soda.',
        'Vodka, Earl Grey, Peach, Lavender, Clarified Milk, Soda',
        'Contains Clarified Milk',
        1,
        1,
        1,
        '/src/assets/images/crown_shy_jardin_cocktail_1796306546392.jpg',
        'cocktail',
      ],
      [
        'pinoli-cocktail',
        'Pinoli',
        'Cocktails',
        'Bar & Dining',
        22,
        '$22',
        'Bright gin cocktail layered with strawberry, basil, pine nut, and soda.',
        'Gin, Strawberry, Basil, Pinenut, Soda',
        'Contains Tree Nuts (Pine Nut)',
        1,
        1,
        0,
        '',
        'cocktail',
      ],
      [
        'calabash-cocktail',
        'Calabash',
        'Cocktails',
        'Bar & Dining',
        23,
        '$23',
        'Tequila blended with coconut, almond, passion fruit, caramelized sherry, and soda.',
        'Tequila, Coconut, Almond, Passion Fruit, Caramelized Sherry, Soda',
        'Contains Tree Nuts (Almond)',
        1,
        1,
        0,
        '',
        'cocktail',
      ],
    ];

    for (const row of items) {
      insertMenu.run(...row);
    }
  }

  const galleryCount = (db.prepare('SELECT COUNT(*) as c FROM gallery_items').get() as { c: number }).c;
  if (galleryCount === 0) {
    const insertGallery = db.prepare(`
      INSERT INTO gallery_items (title, category, caption, image_url, aspect_ratio)
      VALUES (?, ?, ?, ?, ?)
    `);

    const gallerySeed: Array<[string, string, string, string, string]> = [
      [
        'The 70 Pine Street Dining Room',
        'Architecture',
        'Editorial visualization of the 16-foot Art Deco dining room, terrazzo flooring, and long granite bar.',
        '/src/assets/images/crown_shy_dining_room_1796306543561.jpg',
        'landscape',
      ],
      [
        'Roasted Short Rib & Meat Pie',
        'Culinary',
        'Editorial visualization of the tableside roasted short rib, flaky meat pie, and house condiments ($138).',
        '/src/assets/images/crown_shy_short_rib_1796306544003.jpg',
        'landscape',
      ],
      [
        'Jardin Clarified Milk Punch',
        'Cocktails',
        'Editorial visualization of the Jardin cocktail — vodka, Earl Grey, peach, lavender, clarified milk ($21).',
        '/src/assets/images/crown_shy_jardin_cocktail_1796306546392.jpg',
        'square',
      ],
      [
        'Gruyère Fritters, Lime & Chili',
        'Culinary',
        'Editorial visualization of crisp Gruyère fritters finished with bright lime zest and chili ($18).',
        '/src/assets/images/crown_shy_gruyere_fritters_1796306542811.jpg',
        'landscape',
      ],
      [
        'Grilled Citrus-Marinated Chicken',
        'Culinary',
        'Editorial visualization of the signature charred citrus-marinated chicken with Crown Shy hot sauce ($49).',
        '/src/assets/images/crown_shy_roasted_chicken_1796306543673.jpg',
        'landscape',
      ],
      [
        'Warm Pull-Apart Bread',
        'Dining Room',
        'Editorial visualization of the complimentary warm pull-apart starter bread served to every table.',
        '/src/assets/images/crown_shy_pull_apart_bread_1796306541958.jpg',
        'landscape',
      ],
    ];

    for (const g of gallerySeed) {
      insertGallery.run(...g);
    }
  }

  const reviewCount = (db.prepare('SELECT COUNT(*) as c FROM reviews').get() as { c: number }).c;
  if (reviewCount === 0) {
    const insertReview = db.prepare(`
      INSERT INTO reviews (author_name, source, visit_type, rating, quote, is_verified, status)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    insertReview.run(
      'MICHELIN Guide',
      'One Michelin Star · Official Inspection',
      'Dinner',
      5,
      "Crown Shy occupies a stunning setting in the landmark Art Deco tower, 70 Pine Street. The striking lobby leads to a modern dining room with soaring ceilings, marble floors, and expansive windows. It's an undeniable feast for the senses; the energy made all the more palpable thanks to a long bar and an upbeat playlist.",
      1,
      'approved'
    );
    insertReview.run(
      'MICHELIN Guide Inspectors',
      'Inspector Notes · New York Selection',
      'Dinner',
      5,
      'The kitchen moves like clockwork, in sync and calm in its delivery of such otherworldly delights as Gruyère fritters dusted with lime and chili, or white bean hummus with puffy pooris.',
      1,
      'approved'
    );
  }
}
