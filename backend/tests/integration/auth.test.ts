import request from "supertest";
import app from "../../src/app";
import { prisma } from "../../src/config/prisma";

describe("Auth API - POST /api/auth/register", () => {
  const validPayload = {
    name: "Alice Johnson",
    email: "alice@example.com",
    password: "Password123!",
  };

  it("registers a new user with hashed password, defaults role to USER, and returns 201 with user and token", async () => {
    const res = await request(app).post("/api/auth/register").send(validPayload);

    expect(res.status).toBe(201);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user).toMatchObject({
      name: validPayload.name,
      email: validPayload.email,
      role: "USER",
    });
    expect(res.body.user.id).toEqual(expect.any(String));
    expect(res.body.user.password).toBeUndefined();

    const savedUser = await prisma.user.findUnique({
      where: { email: validPayload.email },
    });
    expect(savedUser).not.toBeNull();
    expect(savedUser?.password).not.toBe(validPayload.password);
    expect(savedUser?.role).toBe("USER");
  });

  it("ignores role in request body and always creates a USER account", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ ...validPayload, role: "ADMIN" });

    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe("USER");
  });

  it("returns 409 Conflict when email is already registered", async () => {
    await request(app).post("/api/auth/register").send(validPayload);

    const res = await request(app).post("/api/auth/register").send({
      name: "Alice Duplicate",
      email: validPayload.email,
      password: "AnotherPassword123!",
    });

    expect(res.status).toBe(409);
    expect(res.body.status).toBe("error");
  });

  it("returns 400 Bad Request for invalid email, missing name, or short password", async () => {
    const res = await request(app).post("/api/auth/register").send({
      name: "",
      email: "not-an-email",
      password: "123",
    });

    expect(res.status).toBe(400);
    expect(res.body.status).toBe("error");
    expect(res.body.message).toBe("Validation failed");
    expect(Array.isArray(res.body.errors)).toBe(true);
    expect(res.body.errors.length).toBeGreaterThanOrEqual(1);
  });
});
