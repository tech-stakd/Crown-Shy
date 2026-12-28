export interface MenuItemDTO {
  id: number;
  slug: string;
  name: string;
  category: string;
  service: string;
  price: number;
  priceLabel: string;
  description: string;
  ingredients: string;
  dietaryInfo: string;
  isVegetarian: boolean;
  isAvailable: boolean;
  isFeatured: boolean;
  imageUrl: string;
  modelType: string;
}

export interface ReservationSlot {
  time: string;
  service: 'Lunch' | 'Dinner';
  availableTables: number;
}

const WEEKDAY_LUNCH_SLOTS = ['11:30', '12:00', '12:30', '13:00', '13:30'];
const EARLY_DINNER_SLOTS = ['17:00', '17:30', '18:00', '18:30', '19:00', '19:30', '20:00', '20:30', '21:00'];
const LATE_DINNER_SLOTS = [...EARLY_DINNER_SLOTS, '21:30'];

/**
 * Generates Crown Shy's verified service slots for a given ISO date (YYYY-MM-DD).
 * Lunch: Monday–Friday 11:30 AM – 2:00 PM (last seating 13:30)
 * Dinner: Sun–Wed 5:00 PM – 9:30 PM (last seating 21:00); Thu–Sat 5:00 PM – 10:00 PM (last seating 21:30)
 */
export function getServiceSlotsForDate(
  dateStr: string,
  bookedCountsByTime: Record<string, number> = {},
  tablesPerSlot = 6
): ReservationSlot[] {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return [];
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  const utcDay = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0=Sun..6=Sat

  const slots: ReservationSlot[] = [];

  // Monday (1) to Friday (5) have Lunch service
  if (utcDay >= 1 && utcDay <= 5) {
    for (const time of WEEKDAY_LUNCH_SLOTS) {
      const booked = bookedCountsByTime[time] || 0;
      slots.push({
        time,
        service: 'Lunch',
        availableTables: Math.max(0, tablesPerSlot - booked),
      });
    }
  }

  // Thursday (4), Friday (5), Saturday (6) stay open until 10:00 PM
  const dinnerTimes = utcDay >= 4 && utcDay <= 6 ? LATE_DINNER_SLOTS : EARLY_DINNER_SLOTS;
  for (const time of dinnerTimes) {
    const booked = bookedCountsByTime[time] || 0;
    slots.push({
      time,
      service: 'Dinner',
      availableTables: Math.max(0, tablesPerSlot - booked),
    });
  }

  return slots;
}

export function formatMenuPrice(price: number, priceLabel?: string): string {
  if (priceLabel && priceLabel.trim().length > 0) {
    return priceLabel;
  }
  if (price <= 0) {
    return 'Complimentary';
  }
  return `$${price.toFixed(0)}`;
}

export function formatTime12h(time24: string): string {
  const [hhStr, mmStr] = time24.split(':');
  const hh = Number(hhStr);
  if (Number.isNaN(hh)) return time24;
  const period = hh >= 12 ? 'PM' : 'AM';
  const hour12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${hour12}:${mmStr} ${period}`;
}

export function filterMenuItems(
  items: MenuItemDTO[],
  options: {
    category?: string;
    service?: string;
    vegetarianOnly?: boolean;
    query?: string;
  }
): MenuItemDTO[] {
  const normalizedQuery = (options.query || '').trim().toLowerCase();
  const category = options.category && options.category !== 'All' ? options.category : null;
  const service = options.service && options.service !== 'All' ? options.service : null;

  return items.filter((item) => {
    if (category && item.category !== category) return false;
    if (service && !item.service.toLowerCase().includes(service.toLowerCase())) return false;
    if (options.vegetarianOnly && !item.isVegetarian) return false;
    if (normalizedQuery) {
      const haystack = `${item.name} ${item.description} ${item.ingredients} ${item.category} ${item.dietaryInfo}`.toLowerCase();
      if (!haystack.includes(normalizedQuery)) return false;
    }
    return true;
  });
}

export function normalizeConfirmationCode(code: string): string {
  return code.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
}

export function isValidBookingDate(dateStr: string, todayIso?: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const parsed = new Date(`${dateStr}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  // Ensure date components round-trip (prevents 2026-02-31)
  if (parsed.toISOString().slice(0, 10) !== dateStr) return false;

  const today = todayIso || new Date().toISOString().slice(0, 10);
  if (dateStr < today) return false;

  // Crown Shy opens reservations up to 28-60 days ahead
  const maxDate = new Date(`${today}T00:00:00Z`);
  maxDate.setUTCDate(maxDate.getUTCDate() + 90);
  return parsed.getTime() <= maxDate.getTime();
}

export function isSafeHttpUrl(url: string): boolean {
  if (!url || !url.trim()) return true;
  const trimmed = url.trim();
  if (trimmed.startsWith('/')) {
    return !trimmed.startsWith('//');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}
