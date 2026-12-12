import { Request, Response } from "express";
import { SearchEventsQuery } from "./event.schema";
import {
  createEvent,
  deleteEvent,
  listUpcomingEvents,
  searchEvents,
  updateEvent,
} from "./event.service";

export async function createEventController(
  req: Request,
  res: Response
): Promise<void> {
  const event = await createEvent(req.body);
  res.status(201).json({ event });
}

export async function listEventsController(
  _req: Request,
  res: Response
): Promise<void> {
  const events = await listUpcomingEvents();
  res.status(200).json({ events });
}

export async function searchEventsController(
  req: Request,
  res: Response
): Promise<void> {
  const events = await searchEvents(
    req.query as unknown as SearchEventsQuery
  );
  res.status(200).json({ events });
}

export async function updateEventController(
  req: Request,
  res: Response
): Promise<void> {
  const event = await updateEvent(String(req.params.id), req.body);
  res.status(200).json({ event });
}

export async function deleteEventController(
  req: Request,
  res: Response
): Promise<void> {
  await deleteEvent(String(req.params.id));
  res.status(200).json({ message: "Event deleted successfully" });
}
