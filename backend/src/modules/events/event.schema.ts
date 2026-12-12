import { z } from "zod";

export const createEventSchema = z.object({
  eventCode: z.string().trim().min(1, "Event code is required"),
  name: z.string().trim().min(1, "Event name is required"),
  description: z.string().trim().optional(),
  venue: z.string().trim().min(1, "Venue is required"),
  category: z.string().trim().min(1, "Category is required"),
  date: z.coerce.date({ message: "Valid event date is required" }),
  price: z.coerce.number().min(0, "Price cannot be negative"),
  capacity: z.coerce
    .number()
    .int("Capacity must be a whole number")
    .min(1, "Capacity must be at least 1"),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
