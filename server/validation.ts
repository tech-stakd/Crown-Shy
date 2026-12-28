import { z } from 'zod';
import { getServiceSlotsForDate, isSafeHttpUrl, isValidBookingDate } from '../src/lib/rules.ts';

export const safeUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine((val) => isSafeHttpUrl(val), {
    message: 'Only relative paths or http/https URLs are permitted.',
  });

export const createReservationSchema = z
  .object({
    date: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Please choose a valid date (YYYY-MM-DD).')
      .refine((d) => isValidBookingDate(d), 'Reservation date must be today or within the next 90 days.'),
    timeSlot: z.string().trim().regex(/^\d{2}:\d{2}$/, 'Please select a valid seating time.'),
    guests: z.coerce.number().int().min(1, 'Minimum 1 guest').max(8, 'Parties larger than 8 require private dining inquiry.'),
    guestName: z.string().trim().min(2, 'Please provide your full name.').max(100),
    guestEmail: z.string().trim().email('Please provide a valid email address.').max(140),
    guestPhone: z
      .string()
      .trim()
      .min(7, 'Please provide a valid phone number.')
      .max(24)
      .regex(/^[+()0-9\s-]{7,24}$/, 'Phone number may only include digits, spaces, +, -, and parentheses.'),
    seatingArea: z.enum(['Main Dining Room', 'Bar Counter', 'Window Banquette']).default('Main Dining Room'),
    specialRequests: z.string().trim().max(400).optional().default(''),
  })
  .superRefine((data, ctx) => {
    const validSlots = getServiceSlotsForDate(data.date);
    if (!validSlots.some((s) => s.time === data.timeSlot)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['timeSlot'],
        message: 'Selected time is outside Crown Shy service hours for that day.',
      });
    }
  });

export const updateReservationStatusSchema = z.object({
  status: z.enum(['pending', 'confirmed', 'seated', 'rejected', 'cancelled']),
});

export const createEnquirySchema = z.object({
  name: z.string().trim().min(2, 'Please enter your name.').max(100),
  email: z.string().trim().email('Please enter a valid email address.').max(140),
  phone: z.string().trim().max(24).optional().default(''),
  topic: z
    .enum(['General Inquiry', 'Private Dining (Pearl / Cedar)', 'Dietary & Allergens', 'Press & Events'])
    .default('General Inquiry'),
  message: z.string().trim().min(10, 'Message must be at least 10 characters.').max(1500),
});

export const updateEnquiryStatusSchema = z.object({
  status: z.enum(['new', 'reviewed', 'archived']),
});

export const createReviewSchema = z.object({
  authorName: z.string().trim().min(2, 'Please enter your name.').max(80),
  visitType: z.enum(['Dinner', 'Lunch', 'Bar & Cocktails', 'Private Dining']).default('Dinner'),
  rating: z.coerce.number().int().min(1).max(5),
  quote: z.string().trim().min(12, 'Please share at least 12 characters about your visit.').max(600),
});

export const updateReviewSchema = z.object({
  status: z.enum(['pending', 'approved', 'hidden']),
});

export const menuItemSchema = z.object({
  name: z.string().trim().min(2).max(120),
  category: z.enum(['Starters', 'Mains', 'Desserts', 'Cocktails']),
  service: z.enum(['Lunch', 'Dinner', 'Lunch & Dinner', 'Bar & Dining']),
  price: z.coerce.number().min(0).max(2000),
  priceLabel: z.string().trim().max(40).optional().default(''),
  description: z.string().trim().min(5).max(500),
  ingredients: z.string().trim().max(300).optional().default(''),
  dietaryInfo: z.string().trim().max(200).optional().default(''),
  isVegetarian: z.boolean().default(false),
  isAvailable: z.boolean().default(true),
  isFeatured: z.boolean().default(false),
  imageUrl: safeUrlSchema.optional().default(''),
  modelType: z.enum(['bread', 'fritters', 'chicken', 'shortrib', 'cocktail', 'dessert', 'plate']).default('plate'),
});

export const menuItemPatchSchema = menuItemSchema.partial();

export const galleryItemSchema = z.object({
  title: z.string().trim().min(2).max(120),
  category: z.enum(['Architecture', 'Culinary', 'Cocktails', 'Dining Room']),
  caption: z.string().trim().min(5).max(300),
  imageUrl: safeUrlSchema.refine((u) => u.length > 0, 'Image path or URL is required.'),
  aspectRatio: z.enum(['landscape', 'portrait', 'square']).default('landscape'),
});

export const restaurantInfoPatchSchema = z.object({
  tagline: z.string().trim().min(2).max(160).optional(),
  phone: z.string().trim().min(7).max(30).optional(),
  ordersEmail: z.string().trim().email().max(120).optional(),
  eventsEmail: z.string().trim().email().max(120).optional(),
  hoursSummary: z.string().trim().min(5).max(500).optional(),
  announcement: z.string().trim().max(240).optional(),
});

export const adminAuthSchema = z.object({
  password: z.string().min(8, 'Password must be at least 8 characters.').max(128),
});
