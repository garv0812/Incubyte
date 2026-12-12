import { apiRequest } from "./client";
import type { BookingItem, EventItem } from "../types";

export function bookTicketsApi(
  eventId: string,
  tickets: number
): Promise<{ booking: BookingItem }> {
  return apiRequest<{ booking: BookingItem }>(`/events/${eventId}/book`, {
    method: "POST",
    body: JSON.stringify({ tickets }),
  });
}

export function addSeatsApi(
  eventId: string,
  seats: number
): Promise<{ event: EventItem }> {
  return apiRequest<{ event: EventItem }>(`/events/${eventId}/add-seats`, {
    method: "POST",
    body: JSON.stringify({ seats }),
  });
}

export function getMyBookingsApi(): Promise<{ bookings: BookingItem[] }> {
  return apiRequest<{ bookings: BookingItem[] }>("/bookings/me");
}

export function cancelBookingApi(
  bookingId: string
): Promise<{ booking: BookingItem }> {
  return apiRequest<{ booking: BookingItem }>(`/bookings/${bookingId}/cancel`, {
    method: "POST",
  });
}
