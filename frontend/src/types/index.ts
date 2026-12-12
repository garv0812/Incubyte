export type Role = "USER" | "ADMIN";

export type BookingStatus = "CONFIRMED" | "CANCELLED";

export const EVENT_CATEGORIES = [
  "concert",
  "conference",
  "sports",
  "theatre",
  "workshop",
  "festival",
  "comedy",
  "exhibition",
  "networking",
  "seminar",
  "dance",
  "other",
] as const;

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  createdAt?: string;
}

export interface AuthResponse {
  user: User;
  token: string;
}

export interface EventItem {
  id: string;
  eventCode: string;
  name: string;
  description?: string | null;
  venue: string;
  category: string;
  date: string;
  price: number;
  capacity: number;
  availableSeats: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface BookingItem {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  totalPrice: number;
  status: BookingStatus;
  createdAt: string;
  updatedAt?: string;
  event: EventItem;
}

export interface SearchEventsParams {
  name?: string;
  venue?: string;
  category?: string;
  startDate?: string;
  endDate?: string;
  minPrice?: string;
  maxPrice?: string;
}

export interface ApiErrorPayload {
  status?: string;
  message?: string;
  errors?: Array<{ field: string; message: string }>;
}
