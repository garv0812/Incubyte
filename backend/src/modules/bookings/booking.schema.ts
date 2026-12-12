import { z } from "zod";

function positiveWholeNumber(fieldLabel: string) {
  return z
    .number({ message: `${fieldLabel} must be a number` })
    .int(`${fieldLabel} must be a whole number`)
    .min(1, `${fieldLabel} must be at least 1`);
}

export const bookTicketsSchema = z.object({
  tickets: positiveWholeNumber("Tickets"),
});

export const addSeatsSchema = z.object({
  seats: positiveWholeNumber("Seats"),
});

export const bookingIdParamSchema = z.object({
  id: z.string().trim().min(1, "Booking ID is required"),
});

export type BookTicketsInput = z.infer<typeof bookTicketsSchema>;
export type AddSeatsInput = z.infer<typeof addSeatsSchema>;
