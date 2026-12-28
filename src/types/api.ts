export interface RestaurantInfo {
  name: string;
  tagline: string;
  address: string;
  neighborhood: string;
  phone: string;
  ordersEmail: string;
  eventsEmail: string;
  website: string;
  instagram: string;
  mapsUrl: string;
  latitude: number;
  longitude: number;
  award: string;
  founders: string;
  hoursSummary: string;
  announcement: string;
}

export interface MenuItem {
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

export interface GalleryItem {
  id: number;
  title: string;
  category: string;
  caption: string;
  imageUrl: string;
  aspectRatio: string;
}

export interface ReviewItem {
  id: number;
  authorName: string;
  source: string;
  visitType: string;
  rating: number;
  quote: string;
  isVerified: boolean;
  status?: string;
  createdAt: string;
}

export interface ReservationItem {
  id?: number;
  confirmationCode: string;
  date: string;
  timeSlot: string;
  guests: number;
  guestName: string;
  guestEmail?: string;
  guestPhone?: string;
  seatingArea: string;
  specialRequests?: string;
  status: string;
  createdAt?: string;
}

export interface EnquiryItem {
  id: number;
  name: string;
  email: string;
  phone: string;
  topic: string;
  message: string;
  status: string;
  createdAt: string;
}
