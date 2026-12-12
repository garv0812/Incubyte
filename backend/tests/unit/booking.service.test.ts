import { BookingStatus } from "@prisma/client";
import { prisma } from "../../src/config/prisma";
import { AppError } from "../../src/utils/AppError";
import {
  bookTickets,
  cancelBooking,
} from "../../src/modules/bookings/booking.service";

jest.mock("../../src/config/prisma", () => ({
  prisma: {
    $transaction: jest.fn(),
  },
}));

describe("Booking Service (Unit)", () => {
  const futureDate = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const pastDate = new Date(Date.now() - 24 * 60 * 60 * 1000);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("bookTickets", () => {
    it("throws 404 when event does not exist", async () => {
      const tx = {
        event: {
          findUnique: jest.fn().mockResolvedValue(null),
          updateMany: jest.fn(),
        },
        booking: { create: jest.fn() },
      };
      (prisma.$transaction as jest.Mock).mockImplementation(async (cb) => cb(tx));

      await expect(
        bookTickets("user-1", "missing-event", 2)
      ).rejects.toMatchObject({
        statusCode: 404,
      });
    });

    it("throws 400 when trying to book a past event", async () => {
      const tx = {
        event: {
          findUnique: jest.fn().mockResolvedValue({
            id: "evt-1",
            date: pastDate,
            price: 50,
            availableSeats: 10,
          }),
          updateMany: jest.fn(),
        },
        booking: { create: jest.fn() },
      };
      (prisma.$transaction as jest.Mock).mockImplementation(async (cb) => cb(tx));

      await expect(bookTickets("user-1", "evt-1", 2)).rejects.toMatchObject({
        statusCode: 400,
      });
      expect(tx.event.updateMany).not.toHaveBeenCalled();
    });

    it("throws 400 when requested tickets exceed available seats", async () => {
      const tx = {
        event: {
          findUnique: jest.fn().mockResolvedValue({
            id: "evt-1",
            date: futureDate,
            price: 50,
            availableSeats: 2,
          }),
          updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        },
        booking: { create: jest.fn() },
      };
      (prisma.$transaction as jest.Mock).mockImplementation(async (cb) => cb(tx));

      await expect(bookTickets("user-1", "evt-1", 3)).rejects.toBeInstanceOf(
        AppError
      );
      expect(tx.booking.create).not.toHaveBeenCalled();
    });

    it("decrements seats atomically and calculates rounded totalPrice", async () => {
      const createdBooking = {
        id: "bkg-1",
        userId: "user-1",
        eventId: "evt-1",
        tickets: 3,
        totalPrice: 59.97,
        status: BookingStatus.CONFIRMED,
      };
      const tx = {
        event: {
          findUnique: jest.fn().mockResolvedValue({
            id: "evt-1",
            date: futureDate,
            price: 19.99,
            availableSeats: 10,
          }),
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
        booking: {
          create: jest.fn().mockResolvedValue(createdBooking),
        },
      };
      (prisma.$transaction as jest.Mock).mockImplementation(async (cb) => cb(tx));

      const result = await bookTickets("user-1", "evt-1", 3);

      expect(tx.event.updateMany).toHaveBeenCalledWith({
        where: { id: "evt-1", availableSeats: { gte: 3 } },
        data: { availableSeats: { decrement: 3 } },
      });
      expect(tx.booking.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: {
            userId: "user-1",
            eventId: "evt-1",
            tickets: 3,
            totalPrice: 59.97,
            status: BookingStatus.CONFIRMED,
          },
        })
      );
      expect(result).toEqual(createdBooking);
    });
  });

  describe("cancelBooking", () => {
    it("throws 403 when a different user attempts to cancel", async () => {
      const tx = {
        booking: {
          findUnique: jest.fn().mockResolvedValue({
            id: "bkg-1",
            userId: "owner-1",
            eventId: "evt-1",
            tickets: 2,
            status: BookingStatus.CONFIRMED,
            event: { id: "evt-1", date: futureDate },
          }),
          update: jest.fn(),
        },
        event: { update: jest.fn() },
      };
      (prisma.$transaction as jest.Mock).mockImplementation(async (cb) => cb(tx));

      await expect(cancelBooking("other-user", "bkg-1")).rejects.toMatchObject({
        statusCode: 403,
      });
      expect(tx.booking.update).not.toHaveBeenCalled();
    });

    it("throws 409 when booking is already cancelled", async () => {
      const tx = {
        booking: {
          findUnique: jest.fn().mockResolvedValue({
            id: "bkg-1",
            userId: "owner-1",
            eventId: "evt-1",
            tickets: 2,
            status: BookingStatus.CANCELLED,
            event: { id: "evt-1", date: futureDate },
          }),
          update: jest.fn(),
        },
        event: { update: jest.fn() },
      };
      (prisma.$transaction as jest.Mock).mockImplementation(async (cb) => cb(tx));

      await expect(cancelBooking("owner-1", "bkg-1")).rejects.toMatchObject({
        statusCode: 409,
      });
      expect(tx.event.update).not.toHaveBeenCalled();
    });

    it("throws 400 when cancelling after the event has started", async () => {
      const tx = {
        booking: {
          findUnique: jest.fn().mockResolvedValue({
            id: "bkg-1",
            userId: "owner-1",
            eventId: "evt-1",
            tickets: 2,
            status: BookingStatus.CONFIRMED,
            event: { id: "evt-1", date: pastDate },
          }),
          update: jest.fn(),
        },
        event: { update: jest.fn() },
      };
      (prisma.$transaction as jest.Mock).mockImplementation(async (cb) => cb(tx));

      await expect(cancelBooking("owner-1", "bkg-1")).rejects.toMatchObject({
        statusCode: 400,
      });
      expect(tx.booking.update).not.toHaveBeenCalled();
    });

    it("marks booking CANCELLED and restores tickets to event.availableSeats", async () => {
      const updated = {
        id: "bkg-1",
        userId: "owner-1",
        eventId: "evt-1",
        tickets: 2,
        status: BookingStatus.CANCELLED,
      };
      const tx = {
        booking: {
          findUnique: jest.fn().mockResolvedValue({
            id: "bkg-1",
            userId: "owner-1",
            eventId: "evt-1",
            tickets: 2,
            status: BookingStatus.CONFIRMED,
            event: { id: "evt-1", date: futureDate },
          }),
          update: jest.fn().mockResolvedValue(updated),
        },
        event: { update: jest.fn().mockResolvedValue({}) },
      };
      (prisma.$transaction as jest.Mock).mockImplementation(async (cb) => cb(tx));

      const result = await cancelBooking("owner-1", "bkg-1");

      expect(tx.booking.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "bkg-1" },
          data: { status: BookingStatus.CANCELLED },
        })
      );
      expect(tx.event.update).toHaveBeenCalledWith({
        where: { id: "evt-1" },
        data: { availableSeats: { increment: 2 } },
      });
      expect(result).toEqual(updated);
    });
  });
});
