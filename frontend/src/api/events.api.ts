import { apiRequest } from "./client";
import type { EventItem, SearchEventsParams } from "../types";

export interface EventPayload {
  eventCode: string;
  name: string;
  description?: string;
  venue: string;
  category: string;
  date: string;
  price: number;
  capacity: number;
}

export function getUpcomingEventsApi(): Promise<{ events: EventItem[] }> {
  return apiRequest<{ events: EventItem[] }>("/events");
}

export function searchEventsApi(
  params: SearchEventsParams
): Promise<{ events: EventItem[] }> {
  const searchParams = new URLSearchParams();

  if (params.name?.trim()) searchParams.set("name", params.name.trim());
  if (params.venue?.trim()) searchParams.set("venue", params.venue.trim());
  if (params.category?.trim()) searchParams.set("category", params.category.trim());
  if (params.startDate) {
    searchParams.set("startDate", new Date(`${params.startDate}T00:00:00.000Z`).toISOString());
  }
  if (params.endDate) {
    searchParams.set("endDate", new Date(`${params.endDate}T23:59:59.999Z`).toISOString());
  }
  if (params.minPrice !== undefined && params.minPrice !== "") {
    searchParams.set("minPrice", params.minPrice);
  }
  if (params.maxPrice !== undefined && params.maxPrice !== "") {
    searchParams.set("maxPrice", params.maxPrice);
  }

  const query = searchParams.toString();
  return apiRequest<{ events: EventItem[] }>(
    `/events/search${query ? `?${query}` : ""}`
  );
}

export function createEventApi(
  payload: EventPayload
): Promise<{ event: EventItem }> {
  return apiRequest<{ event: EventItem }>("/events", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateEventApi(
  eventId: string,
  payload: Partial<EventPayload>
): Promise<{ event: EventItem }> {
  return apiRequest<{ event: EventItem }>(`/events/${eventId}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export function deleteEventApi(eventId: string): Promise<{ message: string }> {
  return apiRequest<{ message: string }>(`/events/${eventId}`, {
    method: "DELETE",
  });
}
