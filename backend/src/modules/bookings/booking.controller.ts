import { Request, Response } from "express";
import {
  addSeatsToEvent,
  bookTickets,
  cancelBooking,
  getUserBookings,
} from "./booking.service";

export async function bookTicketsController(
  req: Request,
  res: Response
): Promise<void> {
  const booking = await bookTickets(
    req.user!.userId,
    String(req.params.id),
    req.body.tickets
  );
  res.status(201).json({ booking });
}

export async function addSeatsController(
  req: Request,
  res: Response
): Promise<void> {
  const event = await addSeatsToEvent(String(req.params.id), req.body.seats);
  res.status(200).json({ event });
}

export async function getMyBookingsController(
  req: Request,
  res: Response
): Promise<void> {
  const bookings = await getUserBookings(req.user!.userId);
  res.status(200).json({ bookings });
}

export async function cancelBookingController(
  req: Request,
  res: Response
): Promise<void> {
  const booking = await cancelBooking(
    req.user!.userId,
    String(req.params.id)
  );
  res.status(200).json({ booking });
}
