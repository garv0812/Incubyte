import bcrypt from "bcryptjs";
import request from "supertest";
import { Role } from "@prisma/client";
import app from "../../src/app";
import { prisma } from "../../src/config/prisma";
import { signToken } from "../../src/utils/jwt";

async function createUserWithAuth(role: Role, suffix: string) {
  const password = await bcrypt.hash("Password123!", 10);
  const user = await prisma.user.create({
    data: {
      name: `${role} ${suffix}`,
      email: `${role.toLowerCase()}-${suffix}@example.com`,
      password,
      role,
    },
  });

  const token = signToken({
    userId: user.id,
    email: user.email,
    role: user.role,
  });

  return { user, authHeader: `Bearer ${token}` };
}

describe("Bookings & Seat Management API", () => {
  const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const pastDate = new Date(Date.now() - 2 * 60 * 60 * 1000);

  async function createSampleEvent(overrides?: Partial<{
    eventCode: string;
    date: Date;
    price: number;
    capacity: number;
    availableSeats: number;
  }>) {
    const capacity = overrides?.capacity ?? 10;
    return prisma.event.create({
      data: {
        eventCode: overrides?.eventCode ?? "EVT-BKG-001",
        name: "Live Symphony",
        venue: "Grand Hall",
        category: "concert",
        date: overrides?.date ?? futureDate,
        price: overrides?.price ?? 45.5,
        capacity,
        availableSeats: overrides?.availableSeats ?? capacity,
      },
    });
  }

  describe("POST /api/events/:id/book", () => {
    it("returns 401 when unauthenticated", async () => {
      const event = await createSampleEvent();
      const res = await request(app)
        .post(`/api/events/${event.id}/book`)
        .send({ tickets: 2 });

      expect(res.status).toBe(401);
    });

    it("books tickets, calculates totalPrice, stores CONFIRMED booking, and decrements availableSeats", async () => {
      const { user, authHeader } = await createUserWithAuth(Role.USER, "book-1");
      const event = await createSampleEvent({ price: 45.5, capacity: 10 });

      const res = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set("Authorization", authHeader)
        .send({ tickets: 3 });

      expect(res.status).toBe(201);
      expect(res.body.booking).toMatchObject({
        userId: user.id,
        eventId: event.id,
        tickets: 3,
        totalPrice: 136.5,
        status: "CONFIRMED",
      });
      expect(res.body.booking.id).toEqual(expect.any(String));
      expect(res.body.booking.createdAt).toEqual(expect.any(String));

      const updatedEvent = await prisma.event.findUnique({
        where: { id: event.id },
      });
      expect(updatedEvent?.availableSeats).toBe(7);
    });

    it("rejects non-integer or zero/negative ticket counts without changing availableSeats", async () => {
      const { authHeader } = await createUserWithAuth(Role.USER, "book-invalid");
      const event = await createSampleEvent({ capacity: 10 });

      for (const invalidTickets of [0, -2, 1.5]) {
        const res = await request(app)
          .post(`/api/events/${event.id}/book`)
          .set("Authorization", authHeader)
          .send({ tickets: invalidTickets });

        expect(res.status).toBe(400);
        expect(res.body.status).toBe("error");
      }

      const unchanged = await prisma.event.findUnique({ where: { id: event.id } });
      expect(unchanged?.availableSeats).toBe(10);
    });

    it("rejects booking when requested tickets exceed availableSeats without changing seats", async () => {
      const { authHeader } = await createUserWithAuth(Role.USER, "book-over");
      const event = await createSampleEvent({ capacity: 5, availableSeats: 2 });

      const res = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set("Authorization", authHeader)
        .send({ tickets: 3 });

      expect(res.status).toBe(400);
      expect(res.body.status).toBe("error");

      const unchanged = await prisma.event.findUnique({ where: { id: event.id } });
      expect(unchanged?.availableSeats).toBe(2);
    });

    it("rejects booking for an event whose date has already passed", async () => {
      const { authHeader } = await createUserWithAuth(Role.USER, "book-past");
      const pastEvent = await createSampleEvent({ date: pastDate, capacity: 10 });

      const res = await request(app)
        .post(`/api/events/${pastEvent.id}/book`)
        .set("Authorization", authHeader)
        .send({ tickets: 1 });

      expect(res.status).toBe(400);
      expect(res.body.status).toBe("error");

      const unchanged = await prisma.event.findUnique({
        where: { id: pastEvent.id },
      });
      expect(unchanged?.availableSeats).toBe(10);
    });
  });

  describe("POST /api/events/:id/add-seats", () => {
    it("returns 403 when non-admin USER tries to add seats", async () => {
      const { authHeader } = await createUserWithAuth(Role.USER, "seats-user");
      const event = await createSampleEvent({ capacity: 10 });

      const res = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set("Authorization", authHeader)
        .send({ seats: 25 });

      expect(res.status).toBe(403);
    });

    it("adds seats to capacity and availableSeats as ADMIN", async () => {
      const { authHeader } = await createUserWithAuth(Role.ADMIN, "seats-admin");
      const event = await createSampleEvent({ capacity: 100, availableSeats: 40 });

      const res = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set("Authorization", authHeader)
        .send({ seats: 50 });

      expect(res.status).toBe(200);
      expect(res.body.event).toMatchObject({
        id: event.id,
        capacity: 150,
        availableSeats: 90,
      });
    });

    it("returns 400 when seats is not a positive whole number", async () => {
      const { authHeader } = await createUserWithAuth(Role.ADMIN, "seats-bad");
      const event = await createSampleEvent();

      const res = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set("Authorization", authHeader)
        .send({ seats: 0 });

      expect(res.status).toBe(400);
    });
  });

  describe("GET /api/bookings/me", () => {
    it("returns 401 when unauthenticated", async () => {
      const res = await request(app).get("/api/bookings/me");
      expect(res.status).toBe(401);
    });

    it("returns only the logged-in user's bookings with event details", async () => {
      const user1 = await createUserWithAuth(Role.USER, "me-1");
      const user2 = await createUserWithAuth(Role.USER, "me-2");
      const event = await createSampleEvent({ capacity: 20, price: 30 });

      await request(app)
        .post(`/api/events/${event.id}/book`)
        .set("Authorization", user1.authHeader)
        .send({ tickets: 2 });

      await request(app)
        .post(`/api/events/${event.id}/book`)
        .set("Authorization", user2.authHeader)
        .send({ tickets: 4 });

      const res = await request(app)
        .get("/api/bookings/me")
        .set("Authorization", user1.authHeader);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.bookings)).toBe(true);
      expect(res.body.bookings).toHaveLength(1);
      expect(res.body.bookings[0]).toMatchObject({
        userId: user1.user.id,
        eventId: event.id,
        tickets: 2,
        totalPrice: 60,
        status: "CONFIRMED",
      });
      expect(res.body.bookings[0].event).toMatchObject({
        id: event.id,
        eventCode: event.eventCode,
        name: event.name,
      });
    });
  });

  describe("POST /api/bookings/:id/cancel", () => {
    it("returns 403 when another user tries to cancel someone else's booking", async () => {
      const owner = await createUserWithAuth(Role.USER, "cancel-owner");
      const attacker = await createUserWithAuth(Role.USER, "cancel-other");
      const event = await createSampleEvent({ capacity: 10 });

      const bookingRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set("Authorization", owner.authHeader)
        .send({ tickets: 2 });

      const res = await request(app)
        .post(`/api/bookings/${bookingRes.body.booking.id}/cancel`)
        .set("Authorization", attacker.authHeader);

      expect(res.status).toBe(403);
    });

    it("cancels booking, returns tickets to availableSeats, and rejects cancelling twice", async () => {
      const owner = await createUserWithAuth(Role.USER, "cancel-ok");
      const event = await createSampleEvent({ capacity: 10 });

      const bookingRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set("Authorization", owner.authHeader)
        .send({ tickets: 3 });

      const bookingId = bookingRes.body.booking.id;

      const cancelRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set("Authorization", owner.authHeader);

      expect(cancelRes.status).toBe(200);
      expect(cancelRes.body.booking).toMatchObject({
        id: bookingId,
        status: "CANCELLED",
      });

      const afterCancelEvent = await prisma.event.findUnique({
        where: { id: event.id },
      });
      expect(afterCancelEvent?.availableSeats).toBe(10);

      const secondCancel = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set("Authorization", owner.authHeader);

      expect(secondCancel.status).toBe(409);

      const unchangedEvent = await prisma.event.findUnique({
        where: { id: event.id },
      });
      expect(unchangedEvent?.availableSeats).toBe(10);
    });

    it("rejects cancelling a booking after the event has already started", async () => {
      const owner = await createUserWithAuth(Role.USER, "cancel-past");
      const event = await createSampleEvent({ capacity: 10, date: futureDate });

      const bookingRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set("Authorization", owner.authHeader)
        .send({ tickets: 2 });

      await prisma.event.update({
        where: { id: event.id },
        data: { date: pastDate },
      });

      const cancelRes = await request(app)
        .post(`/api/bookings/${bookingRes.body.booking.id}/cancel`)
        .set("Authorization", owner.authHeader);

      expect(cancelRes.status).toBe(400);
    });
  });
});
