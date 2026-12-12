import bcrypt from "bcryptjs";
import request from "supertest";
import { Role } from "@prisma/client";
import app from "../../src/app";
import { prisma } from "../../src/config/prisma";
import { signToken } from "../../src/utils/jwt";

async function createAuthHeader(role: Role, emailSuffix: string) {
  const password = await bcrypt.hash("Password123!", 10);
  const user = await prisma.user.create({
    data: {
      name: `${role} User`,
      email: `${role.toLowerCase()}-${emailSuffix}@example.com`,
      password,
      role,
    },
  });

  const token = signToken({
    userId: user.id,
    email: user.email,
    role: user.role,
  });

  return `Bearer ${token}`;
}

describe("Events API - POST /api/events & GET /api/events", () => {
  const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  const furtherFutureDate = new Date(
    Date.now() + 14 * 24 * 60 * 60 * 1000
  ).toISOString();
  const pastDate = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

  const validEventPayload = {
    eventCode: "EVT-TECH-101",
    name: "Cloud Architecture Conf",
    description: "Deep dive into scalable backends",
    venue: "Bengaluru Convention Center",
    category: "conference",
    date: futureDate,
    price: 99.5,
    capacity: 120,
  };

  describe("POST /api/events", () => {
    it("returns 401 when no token is provided", async () => {
      const res = await request(app).post("/api/events").send(validEventPayload);

      expect(res.status).toBe(401);
      expect(res.body.status).toBe("error");
    });

    it("returns 401 when token is invalid", async () => {
      const res = await request(app)
        .post("/api/events")
        .set("Authorization", "Bearer invalid.jwt.token")
        .send(validEventPayload);

      expect(res.status).toBe(401);
      expect(res.body.status).toBe("error");
    });

    it("returns 403 when authenticated as a non-admin USER", async () => {
      const userAuth = await createAuthHeader(Role.USER, "1");

      const res = await request(app)
        .post("/api/events")
        .set("Authorization", userAuth)
        .send(validEventPayload);

      expect(res.status).toBe(403);
      expect(res.body.status).toBe("error");
    });

    it("creates an event as ADMIN and initializes availableSeats equal to capacity", async () => {
      const adminAuth = await createAuthHeader(Role.ADMIN, "1");

      const res = await request(app)
        .post("/api/events")
        .set("Authorization", adminAuth)
        .send(validEventPayload);

      expect(res.status).toBe(201);
      expect(res.body.event).toMatchObject({
        eventCode: validEventPayload.eventCode,
        name: validEventPayload.name,
        venue: validEventPayload.venue,
        category: validEventPayload.category,
        price: validEventPayload.price,
        capacity: validEventPayload.capacity,
        availableSeats: validEventPayload.capacity,
      });
      expect(res.body.event.id).toEqual(expect.any(String));
    });

    it("returns 409 Conflict when eventCode already exists", async () => {
      const adminAuth = await createAuthHeader(Role.ADMIN, "2");

      await request(app)
        .post("/api/events")
        .set("Authorization", adminAuth)
        .send(validEventPayload);

      const res = await request(app)
        .post("/api/events")
        .set("Authorization", adminAuth)
        .send({ ...validEventPayload, name: "Duplicate Code Event" });

      expect(res.status).toBe(409);
      expect(res.body.status).toBe("error");
    });

    it("returns 400 Bad Request for invalid event fields", async () => {
      const adminAuth = await createAuthHeader(Role.ADMIN, "3");

      const res = await request(app)
        .post("/api/events")
        .set("Authorization", adminAuth)
        .send({
          eventCode: "",
          name: "",
          venue: "",
          category: "",
          date: "not-a-date",
          price: -10,
          capacity: 0,
        });

      expect(res.status).toBe(400);
      expect(res.body.status).toBe("error");
      expect(res.body.message).toBe("Validation failed");
      expect(Array.isArray(res.body.errors)).toBe(true);
    });
  });

  describe("GET /api/events", () => {
    it("returns 401 when unauthenticated", async () => {
      const res = await request(app).get("/api/events");

      expect(res.status).toBe(401);
      expect(res.body.status).toBe("error");
    });

    it("returns only upcoming events sorted ascending by date for an authenticated user", async () => {
      const userAuth = await createAuthHeader(Role.USER, "list");

      await prisma.event.createMany({
        data: [
          {
            eventCode: "EVT-PAST",
            name: "Past Event",
            venue: "Old Hall",
            category: "concert",
            date: new Date(pastDate),
            price: 30,
            capacity: 50,
            availableSeats: 50,
          },
          {
            eventCode: "EVT-LATER",
            name: "Later Upcoming Event",
            venue: "Main Arena",
            category: "sports",
            date: new Date(furtherFutureDate),
            price: 75,
            capacity: 100,
            availableSeats: 100,
          },
          {
            eventCode: "EVT-SOON",
            name: "Soon Upcoming Event",
            venue: "City Theatre",
            category: "theatre",
            date: new Date(futureDate),
            price: 45,
            capacity: 80,
            availableSeats: 80,
          },
        ],
      });

      const res = await request(app)
        .get("/api/events")
        .set("Authorization", userAuth);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.events)).toBe(true);
      expect(res.body.events).toHaveLength(2);
      expect(res.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        "EVT-SOON",
        "EVT-LATER",
      ]);
    });
  });

  describe("GET /api/events/search", () => {
    const day5 = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);
    const day10 = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000);
    const day20 = new Date(Date.now() + 20 * 24 * 60 * 60 * 1000);

    beforeEach(async () => {
      await prisma.event.createMany({
        data: [
          {
            eventCode: "EVT-ROCK",
            name: "Indie Rock Concert",
            venue: "Mumbai Arena",
            category: "concert",
            date: day5,
            price: 50,
            capacity: 200,
            availableSeats: 200,
          },
          {
            eventCode: "EVT-TECH",
            name: "TypeScript Summit",
            venue: "Bengaluru Tech Park",
            category: "conference",
            date: day10,
            price: 150,
            capacity: 100,
            availableSeats: 100,
          },
          {
            eventCode: "EVT-PLAY",
            name: "Hamlet Live",
            venue: "Delhi Theatre",
            category: "theatre",
            date: day20,
            price: 80,
            capacity: 60,
            availableSeats: 60,
          },
        ],
      });
    });

    it("returns 401 when unauthenticated", async () => {
      const res = await request(app).get("/api/events/search?category=concert");

      expect(res.status).toBe(401);
    });

    it("filters events by name and venue substrings", async () => {
      const userAuth = await createAuthHeader(Role.USER, "search-1");

      const byName = await request(app)
        .get("/api/events/search")
        .query({ name: "summit" })
        .set("Authorization", userAuth);

      expect(byName.status).toBe(200);
      expect(byName.body.events).toHaveLength(1);
      expect(byName.body.events[0].eventCode).toBe("EVT-TECH");

      const byVenue = await request(app)
        .get("/api/events/search")
        .query({ venue: "Mumbai" })
        .set("Authorization", userAuth);

      expect(byVenue.status).toBe(200);
      expect(byVenue.body.events).toHaveLength(1);
      expect(byVenue.body.events[0].eventCode).toBe("EVT-ROCK");
    });

    it("filters events by category, price range, and date range", async () => {
      const userAuth = await createAuthHeader(Role.USER, "search-2");

      const byCategory = await request(app)
        .get("/api/events/search")
        .query({ category: "theatre" })
        .set("Authorization", userAuth);

      expect(byCategory.status).toBe(200);
      expect(byCategory.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        "EVT-PLAY",
      ]);

      const byPrice = await request(app)
        .get("/api/events/search")
        .query({ minPrice: "40", maxPrice: "100" })
        .set("Authorization", userAuth);

      expect(byPrice.status).toBe(200);
      expect(byPrice.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        "EVT-ROCK",
        "EVT-PLAY",
      ]);

      const startDate = new Date(Date.now() + 8 * 24 * 60 * 60 * 1000).toISOString();
      const endDate = new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString();
      const byDate = await request(app)
        .get("/api/events/search")
        .query({ startDate, endDate })
        .set("Authorization", userAuth);

      expect(byDate.status).toBe(200);
      expect(byDate.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        "EVT-TECH",
      ]);
    });

    it("returns 400 Bad Request for invalid search range query parameters", async () => {
      const userAuth = await createAuthHeader(Role.USER, "search-3");

      const res = await request(app)
        .get("/api/events/search")
        .query({ minPrice: "200", maxPrice: "50" })
        .set("Authorization", userAuth);

      expect(res.status).toBe(400);
      expect(res.body.status).toBe("error");
    });
  });

  describe("PUT /api/events/:id", () => {
    it("returns 403 when non-admin USER tries to update an event", async () => {
      const userAuth = await createAuthHeader(Role.USER, "upd-user");
      const event = await prisma.event.create({
        data: {
          ...validEventPayload,
          date: new Date(futureDate),
          availableSeats: validEventPayload.capacity,
        },
      });

      const res = await request(app)
        .put(`/api/events/${event.id}`)
        .set("Authorization", userAuth)
        .send({ name: "Unauthorized Edit" });

      expect(res.status).toBe(403);
    });

    it("updates event details as ADMIN and returns 200", async () => {
      const adminAuth = await createAuthHeader(Role.ADMIN, "upd-admin");
      const event = await prisma.event.create({
        data: {
          ...validEventPayload,
          date: new Date(futureDate),
          availableSeats: validEventPayload.capacity,
        },
      });

      const res = await request(app)
        .put(`/api/events/${event.id}`)
        .set("Authorization", adminAuth)
        .send({
          name: "Cloud Architecture Conf v2",
          venue: "Hyderabad Expo",
          price: 120,
        });

      expect(res.status).toBe(200);
      expect(res.body.event).toMatchObject({
        id: event.id,
        name: "Cloud Architecture Conf v2",
        venue: "Hyderabad Expo",
        price: 120,
      });
    });

    it("returns 404 when updating a non-existent event", async () => {
      const adminAuth = await createAuthHeader(Role.ADMIN, "upd-404");

      const res = await request(app)
        .put("/api/events/00000000-0000-0000-0000-000000000000")
        .set("Authorization", adminAuth)
        .send({ name: "Ghost Event" });

      expect(res.status).toBe(404);
    });

    it("returns 409 Conflict when updating eventCode to an existing code", async () => {
      const adminAuth = await createAuthHeader(Role.ADMIN, "upd-409");
      const first = await prisma.event.create({
        data: {
          ...validEventPayload,
          eventCode: "EVT-FIRST",
          date: new Date(futureDate),
          availableSeats: validEventPayload.capacity,
        },
      });
      const second = await prisma.event.create({
        data: {
          ...validEventPayload,
          eventCode: "EVT-SECOND",
          date: new Date(futureDate),
          availableSeats: validEventPayload.capacity,
        },
      });

      const res = await request(app)
        .put(`/api/events/${second.id}`)
        .set("Authorization", adminAuth)
        .send({ eventCode: first.eventCode });

      expect(res.status).toBe(409);
      expect(res.body.status).toBe("error");
    });

    it("returns 400 Bad Request when update payload is invalid", async () => {
      const adminAuth = await createAuthHeader(Role.ADMIN, "upd-400");
      const event = await prisma.event.create({
        data: {
          ...validEventPayload,
          date: new Date(futureDate),
          availableSeats: validEventPayload.capacity,
        },
      });

      const res = await request(app)
        .put(`/api/events/${event.id}`)
        .set("Authorization", adminAuth)
        .send({ price: -5 });

      expect(res.status).toBe(400);
    });
  });

  describe("DELETE /api/events/:id", () => {
    it("returns 403 when non-admin USER tries to delete an event", async () => {
      const userAuth = await createAuthHeader(Role.USER, "del-user");
      const event = await prisma.event.create({
        data: {
          ...validEventPayload,
          date: new Date(futureDate),
          availableSeats: validEventPayload.capacity,
        },
      });

      const res = await request(app)
        .delete(`/api/events/${event.id}`)
        .set("Authorization", userAuth);

      expect(res.status).toBe(403);
    });

    it("deletes an event as ADMIN and returns 200", async () => {
      const adminAuth = await createAuthHeader(Role.ADMIN, "del-admin");
      const event = await prisma.event.create({
        data: {
          ...validEventPayload,
          date: new Date(futureDate),
          availableSeats: validEventPayload.capacity,
        },
      });

      const res = await request(app)
        .delete(`/api/events/${event.id}`)
        .set("Authorization", adminAuth);

      expect(res.status).toBe(200);
      expect(res.body.message).toEqual(expect.any(String));

      const deleted = await prisma.event.findUnique({ where: { id: event.id } });
      expect(deleted).toBeNull();
    });

    it("returns 404 when deleting a non-existent event", async () => {
      const adminAuth = await createAuthHeader(Role.ADMIN, "del-404");

      const res = await request(app)
        .delete("/api/events/00000000-0000-0000-0000-000000000000")
        .set("Authorization", adminAuth);

      expect(res.status).toBe(404);
    });
  });
});
