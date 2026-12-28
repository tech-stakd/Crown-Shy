import test from 'node:test';
import assert from 'node:assert/strict';
import {
  filterMenuItems,
  formatMenuPrice,
  formatTime12h,
  getServiceSlotsForDate,
  isSafeHttpUrl,
  isValidBookingDate,
  normalizeConfirmationCode,
  type MenuItemDTO,
} from './rules';

test('getServiceSlotsForDate returns both lunch and dinner on Monday–Friday', () => {
  // 2026-12-07 is a Monday
  const mondaySlots = getServiceSlotsForDate('2026-12-07');
  assert.ok(mondaySlots.some((s) => s.service === 'Lunch' && s.time === '11:30'));
  assert.ok(mondaySlots.some((s) => s.service === 'Dinner' && s.time === '17:00'));
  assert.equal(mondaySlots.some((s) => s.time === '21:30'), false);

  // 2026-12-11 is a Friday (open until 10 PM -> 21:30 last seating)
  const fridaySlots = getServiceSlotsForDate('2026-12-11');
  assert.ok(fridaySlots.some((s) => s.service === 'Lunch' && s.time === '13:30'));
  assert.ok(fridaySlots.some((s) => s.service === 'Dinner' && s.time === '21:30'));
});

test('getServiceSlotsForDate returns dinner only on Saturday and Sunday and subtracts booked tables', () => {
  // 2026-12-12 is a Saturday
  const saturdaySlots = getServiceSlotsForDate('2026-12-12', { '19:00': 4 }, 6);
  assert.equal(saturdaySlots.some((s) => s.service === 'Lunch'), false);
  const slot1900 = saturdaySlots.find((s) => s.time === '19:00');
  assert.equal(slot1900?.availableTables, 2);
});

test('formatMenuPrice formats complimentary and paid items accurately', () => {
  assert.equal(formatMenuPrice(0, 'Complimentary'), 'Complimentary');
  assert.equal(formatMenuPrice(18), '$18');
  assert.equal(formatMenuPrice(138), '$138');
});

test('formatTime12h converts 24-hour times to clean hospitality format', () => {
  assert.equal(formatTime12h('11:30'), '11:30 AM');
  assert.equal(formatTime12h('17:00'), '5:00 PM');
  assert.equal(formatTime12h('21:30'), '9:30 PM');
});

test('filterMenuItems filters by category, vegetarian flag, and search query', () => {
  const sample: MenuItemDTO[] = [
    {
      id: 1,
      slug: 'gruyere-fritters',
      name: 'Gruyère Fritters',
      category: 'Starters',
      service: 'Dinner',
      price: 18,
      priceLabel: '$18',
      description: 'With chili and lime',
      ingredients: 'Gruyere, lime, chili',
      dietaryInfo: 'Vegetarian',
      isVegetarian: true,
      isAvailable: true,
      isFeatured: true,
      imageUrl: '',
      modelType: 'fritters',
    },
    {
      id: 2,
      slug: 'roasted-short-rib',
      name: 'Roasted Short Rib',
      category: 'Mains',
      service: 'Dinner',
      price: 138,
      priceLabel: '$138',
      description: 'Meat pie and condiments',
      ingredients: 'Short rib, pastry',
      dietaryInfo: 'Contains Wheat',
      isVegetarian: false,
      isAvailable: true,
      isFeatured: true,
      imageUrl: '',
      modelType: 'shortrib',
    },
  ];

  assert.equal(filterMenuItems(sample, { vegetarianOnly: true }).length, 1);
  assert.equal(filterMenuItems(sample, { query: 'lime' })[0]?.slug, 'gruyere-fritters');
  assert.equal(filterMenuItems(sample, { category: 'Mains' })[0]?.slug, 'roasted-short-rib');
});

test('isValidBookingDate enforces valid calendar dates and prevents past bookings', () => {
  assert.equal(isValidBookingDate('2026-12-15', '2026-12-03'), true);
  assert.equal(isValidBookingDate('2026-12-01', '2026-12-03'), false);
  assert.equal(isValidBookingDate('2026-02-31', '2026-12-03'), false);
});

test('isSafeHttpUrl rejects javascript: and data: URIs while permitting relative assets and https', () => {
  assert.equal(isSafeHttpUrl('/src/assets/images/test.jpg'), true);
  assert.equal(isSafeHttpUrl('https://www.crownshy.nyc/'), true);
  assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
  assert.equal(isSafeHttpUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isSafeHttpUrl('//evil.example/x.jpg'), false);
});

test('normalizeConfirmationCode sanitizes lookup input', () => {
  assert.equal(normalizeConfirmationCode(' cs-4821a! '), 'CS-4821A');
});
