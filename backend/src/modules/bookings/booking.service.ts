import { BookingStatus } from "@prisma/client";
import { prisma } from "../../config/prisma";
import { AppError } from "../../utils/AppError";

export async function bookTickets(
  userId: string,
  eventId: string,
  tickets: number
) {
  return prisma.$transaction(async (tx) => {
    const event = await tx.event.findUnique({ where: { id: eventId } });
    if (!event) {
      throw new AppError("Event not found", 404);
    }

    if (event.date <= new Date()) {
      throw new AppError("Cannot book tickets for a past event", 400);
    }

    // Atomic conditional decrement prevents overselling under concurrent requests
    const updated = await tx.event.updateMany({
      where: {
        id: eventId,
        availableSeats: { gte: tickets },
      },
      data: {
        availableSeats: { decrement: tickets },
      },
    });

    if (updated.count === 0) {
      throw new AppError("Not enough seats available", 400);
    }

    const totalPrice = Number((event.price * tickets).toFixed(2));

    return tx.booking.create({
      data: {
        userId,
        eventId,
        tickets,
        totalPrice,
        status: BookingStatus.CONFIRMED,
      },
      include: {
        event: true,
      },
    });
  });
}

export async function addSeatsToEvent(eventId: string, seats: number) {
  const existing = await prisma.event.findUnique({ where: { id: eventId } });
  if (!existing) {
    throw new AppError("Event not found", 404);
  }

  return prisma.event.update({
    where: { id: eventId },
    data: {
      capacity: { increment: seats },
      availableSeats: { increment: seats },
    },
  });
}

export async function getUserBookings(userId: string) {
  return prisma.booking.findMany({
    where: { userId },
    include: {
      event: true,
    },
    orderBy: {
      createdAt: "desc",
    },
  });
}

export async function cancelBooking(userId: string, bookingId: string) {
  return prisma.$transaction(async (tx) => {
    const booking = await tx.booking.findUnique({
      where: { id: bookingId },
      include: { event: true },
    });

    if (!booking) {
      throw new AppError("Booking not found", 404);
    }

    if (booking.userId !== userId) {
      throw new AppError("You can only cancel your own bookings", 403);
    }

    if (booking.status === BookingStatus.CANCELLED) {
      throw new AppError("Booking is already cancelled", 409);
    }

    if (booking.event.date <= new Date()) {
      throw new AppError(
        "Cannot cancel a booking after the event has started",
        400
      );
    }

    const updatedBooking = await tx.booking.update({
      where: { id: bookingId },
      data: { status: BookingStatus.CANCELLED },
      include: { event: true },
    });

    await tx.event.update({
      where: { id: booking.eventId },
      data: { availableSeats: { increment: booking.tickets } },
    });

    return updatedBooking;
  });
}
