import request from "supertest";
import app from "../../src/app";
import { prisma } from "../../src/config/prisma";
import { verifyToken } from "../../src/utils/jwt";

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

describe("Auth API - POST /api/auth/login", () => {
  const registeredUser = {
    name: "Bob Smith",
    email: "bob@example.com",
    password: "SecretPassword123!",
  };

  beforeEach(async () => {
    await request(app).post("/api/auth/register").send(registeredUser);
  });

  it("logs in an existing user with valid credentials and returns 200 with user and valid JWT", async () => {
    const res = await request(app).post("/api/auth/login").send({
      email: registeredUser.email,
      password: registeredUser.password,
    });

    expect(res.status).toBe(200);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user).toMatchObject({
      name: registeredUser.name,
      email: registeredUser.email,
      role: "USER",
    });
    expect(res.body.user.password).toBeUndefined();

    const decoded = verifyToken(res.body.token);
    expect(decoded).toMatchObject({
      userId: res.body.user.id,
      email: registeredUser.email,
      role: "USER",
    });
  });

  it("normalizes email casing during login", async () => {
    const res = await request(app).post("/api/auth/login").send({
      email: "BOB@EXAMPLE.COM",
      password: registeredUser.password,
    });

    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe(registeredUser.email);
  });

  it("returns 401 Unauthorized when password is incorrect", async () => {
    const res = await request(app).post("/api/auth/login").send({
      email: registeredUser.email,
      password: "WrongPassword!",
    });

    expect(res.status).toBe(401);
    expect(res.body.status).toBe("error");
    expect(res.body.message).toBe("Invalid email or password");
  });

  it("returns 401 Unauthorized when email does not exist", async () => {
    const res = await request(app).post("/api/auth/login").send({
      email: "nobody@example.com",
      password: registeredUser.password,
    });

    expect(res.status).toBe(401);
    expect(res.body.status).toBe("error");
    expect(res.body.message).toBe("Invalid email or password");
  });

  it("returns 400 Bad Request for invalid email or missing password", async () => {
    const res = await request(app).post("/api/auth/login").send({
      email: "invalid-email",
      password: "",
    });

    expect(res.status).toBe(400);
    expect(res.body.status).toBe("error");
    expect(res.body.message).toBe("Validation failed");
    expect(Array.isArray(res.body.errors)).toBe(true);
  });
});
