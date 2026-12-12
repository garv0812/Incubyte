import { prisma } from "../../config/prisma";
import { CreateEventInput } from "./event.schema";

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
