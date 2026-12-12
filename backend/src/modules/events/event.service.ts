import { Prisma } from "@prisma/client";
import { prisma } from "../../config/prisma";
import { AppError } from "../../utils/AppError";
import {
  CreateEventInput,
  SearchEventsQuery,
  UpdateEventInput,
} from "./event.schema";

export async function createEvent(input: CreateEventInput) {
  return prisma.event.create({
    data: {
      eventCode: input.eventCode,
      name: input.name,
      description: input.description,
      venue: input.venue,
      category: input.category,
      date: input.date,
      price: input.price,
      capacity: input.capacity,
      availableSeats: input.capacity,
    },
  });
}

export async function listUpcomingEvents() {
  return prisma.event.findMany({
    where: {
      date: {
        gt: new Date(),
      },
    },
    orderBy: {
      date: "asc",
    },
  });
}

export async function searchEvents(query: SearchEventsQuery) {
  const where: Prisma.EventWhereInput = {};

  if (query.name) {
    where.name = { contains: query.name };
  }
  if (query.venue) {
    where.venue = { contains: query.venue };
  }
  if (query.category) {
    where.category = { contains: query.category };
  }
  if (query.startDate || query.endDate) {
    where.date = {
      ...(query.startDate ? { gte: query.startDate } : {}),
      ...(query.endDate ? { lte: query.endDate } : {}),
    };
  }
  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    where.price = {
      ...(query.minPrice !== undefined ? { gte: query.minPrice } : {}),
      ...(query.maxPrice !== undefined ? { lte: query.maxPrice } : {}),
    };
  }

  return prisma.event.findMany({
    where,
    orderBy: {
      date: "asc",
    },
  });
}

export async function updateEvent(id: string, input: UpdateEventInput) {
  const existing = await prisma.event.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError("Event not found", 404);
  }

  let availableSeats: number | undefined;
  if (input.capacity !== undefined) {
    const bookedSeats = existing.capacity - existing.availableSeats;
    if (input.capacity < bookedSeats) {
      throw new AppError(
        "Capacity cannot be less than already booked tickets",
        400
      );
    }
    availableSeats = input.capacity - bookedSeats;
  }

  return prisma.event.update({
    where: { id },
    data: {
      ...input,
      ...(availableSeats !== undefined ? { availableSeats } : {}),
    },
  });
}

export async function deleteEvent(id: string) {
  await prisma.event.delete({ where: { id } });
}
