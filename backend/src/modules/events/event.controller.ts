import { Request, Response } from "express";
import { createEvent, listUpcomingEvents } from "./event.service";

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
