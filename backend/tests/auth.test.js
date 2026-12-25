import express from "express";
import request from "supertest";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createAuthRouter } from "../src/routes/authRoutes.js";
import { createAuthRateLimiters } from "../src/middleware/rateLimiter.js";

vi.mock("../src/models/User.js", () => ({
  default: {
    create: vi.fn(),
    findOne: vi.fn(),
    findById: vi.fn(),
  },
}));

import app from "../src/app.js";
import User from "../src/models/User.js";
import { authorizeRoles, protect } from "../src/middleware/authMiddleware.js";

const testUser = (overrides = {}) => ({
  _id: "user-123",
  name: "Aman Gupta",
  email: "aman@example.com",
  role: "user",
  passwordHash: "$2b$12$hash",
  ...overrides,
});

const adminApp = express();
adminApp.get("/admin", protect, authorizeRoles("admin"), (req, res) =>
  res.json({ message: "admin access" }),
);

const createRateLimitedApp = () => {
  const rateLimitedApp = express();
  rateLimitedApp.use(express.json());
  rateLimitedApp.use(
    "/api/auth",
    createAuthRouter(createAuthRateLimiters()),
  );
  return rateLimitedApp;
};

describe("Authentication API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.JWT_SECRET = "test-secret-for-auth-suite";
    process.env.JWT_EXPIRES_IN = "1h";
  });

  it("registers a user, normalizes email, and never accepts an injected admin role", async () => {
    User.findOne.mockResolvedValue(null);
    User.create.mockImplementation(async (values) => testUser(values));

    const response = await request(app).post("/api/auth/register").send({
      name: " Aman Gupta ",
      email: " AMAN@EXAMPLE.COM ",
      password: "correct-horse",
      role: "admin",
    });

    expect(response.status).toBe(201);
    expect(User.create).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Aman Gupta",
        email: "aman@example.com",
        role: "user",
      }),
    );
    expect(User.create.mock.calls[0][0].passwordHash).not.toBe("correct-horse");
    expect(response.body.user.role).toBe("user");
    expect(response.body.user).not.toHaveProperty("passwordHash");
  });

  it("returns conflict for duplicate email and duplicate-key races", async () => {
    User.findOne.mockResolvedValue(testUser());
    const existing = await request(app)
      .post("/api/auth/register")
      .send({ name: "Aman Gupta", email: "aman@example.com", password: "password1" });
    expect(existing.status).toBe(409);

    User.findOne.mockResolvedValue(null);
    User.create.mockRejectedValue({ code: 11000 });
    const race = await request(app)
      .post("/api/auth/register")
      .send({ name: "Aman Gupta", email: "aman@example.com", password: "password1" });
    expect(race.status).toBe(409);
  });

  it.each([
    ["invalid email", { name: "Aman Gupta", email: "bad-email", password: "password1" }],
    ["weak password", { name: "Aman Gupta", email: "aman@example.com", password: "short" }],
    ["missing required fields", {}],
    [
      "password exceeding bcrypt byte limit",
      { name: "Aman Gupta", email: "aman@example.com", password: "é".repeat(37) },
    ],
  ])("rejects %s", async (_case, body) => {
    const response = await request(app).post("/api/auth/register").send(body);

    expect(response.status).toBe(400);
    if (body.password) {
      expect(JSON.stringify(response.body)).not.toContain(body.password);
    }
    expect(User.create).not.toHaveBeenCalled();
  });

  it("returns structured validation errors without echoing passwords", async () => {
    const secretPassword = "secret123";
    const response = await request(app)
      .post("/api/auth/register")
      .send({ name: "", email: "invalid", password: secretPassword });

    expect(response.body).toHaveProperty("errors");
    expect(JSON.stringify(response.body)).not.toContain(secretPassword);
  });

  it("logs in with a selected password hash and returns a JWT and safe user", async () => {
    const user = testUser();
    User.findOne.mockReturnValue({ select: vi.fn().mockResolvedValue(user) });
    vi.spyOn(bcrypt, "compare").mockResolvedValue(true);

    const response = await request(app)
      .post("/api/auth/login")
      .send({ email: user.email, password: "correct-horse" });

    expect(User.findOne).toHaveBeenCalledWith({ email: user.email });
    expect(User.findOne.mock.results[0].value.select).toHaveBeenCalledWith("+passwordHash");
    expect(response.status).toBe(200);
    expect(response.body.token).toBeTruthy();
    expect(response.body.user).not.toHaveProperty("passwordHash");
  });

  it.each([
    ["incorrect password", testUser(), false],
    ["unknown email", null, false],
  ])("rejects login for %s with generic credentials message", async (_case, user, compares) => {
    User.findOne.mockReturnValue({
      select: vi.fn().mockResolvedValue(user),
    });
    vi.spyOn(bcrypt, "compare").mockResolvedValue(compares);

    const response = await request(app)
      .post("/api/auth/login")
      .send({ email: "aman@example.com", password: "wrong-pass" });

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Invalid email or password.");
  });

  it("rejects missing, invalid, and expired Bearer tokens", async () => {
    const missing = await request(app).get("/api/auth/me");
    const invalid = await request(app)
      .get("/api/auth/me")
      .set("Authorization", "Bearer invalid.token.value");
    const expiredToken = jwt.sign(
      { userId: "user-123", exp: Math.floor(Date.now() / 1000) - 60 },
      process.env.JWT_SECRET,
      { algorithm: "HS256" },
    );
    const expired = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${expiredToken}`);

    expect([missing.status, invalid.status, expired.status]).toEqual([401, 401, 401]);
  });

  it("returns the current authenticated profile without its password hash", async () => {
    const user = testUser();
    const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET, {
      algorithm: "HS256",
      expiresIn: "1h",
    });
    User.findById.mockResolvedValue(user);

    const response = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.user).toMatchObject({
      id: user._id,
      email: user.email,
      role: user.role,
    });
    expect(response.body.user).not.toHaveProperty("passwordHash");
  });

  it("uses the current database role rather than role claims for admin access", async () => {
    const token = jwt.sign(
      { userId: "user-123", role: "admin" },
      process.env.JWT_SECRET,
      { algorithm: "HS256", expiresIn: "1h" },
    );
    User.findById.mockResolvedValue(testUser({ role: "user" }));

    const response = await request(adminApp)
      .get("/admin")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(403);
  });

  it("limits failed login attempts to five and does not count successful logins", async () => {
    const user = testUser();
    User.findOne.mockReturnValue({
      select: vi.fn().mockResolvedValue(user),
    });
    vi.spyOn(bcrypt, "compare").mockImplementation(async (password) => password === "success");
    const rateLimitedApp = createRateLimitedApp();

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const response = await request(rateLimitedApp)
        .post("/api/auth/login")
        .send({ email: user.email, password: "success" });
      expect(response.status).toBe(200);
    }

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const response = await request(rateLimitedApp)
        .post("/api/auth/login")
        .send({ email: user.email, password: "incorrect" });
      expect(response.status).toBe(401);
    }

    const limited = await request(rateLimitedApp)
      .post("/api/auth/login")
      .send({ email: user.email, password: "incorrect" });

    expect(limited.status).toBe(429);
    expect(limited.body.message).toMatch(/too many failed login attempts/i);
    expect(limited.headers).toHaveProperty("ratelimit-limit", "5");
    expect(limited.headers).toHaveProperty("ratelimit-policy");
  });

  it("limits registration to ten requests per IP and returns standard headers", async () => {
    User.findOne.mockResolvedValue(null);
    User.create.mockImplementation(async (values) => testUser(values));
    const rateLimitedApp = createRateLimitedApp();

    for (let attempt = 0; attempt < 10; attempt += 1) {
      const response = await request(rateLimitedApp)
        .post("/api/auth/register")
        .send({
          name: "Aman Gupta",
          email: `aman${attempt}@example.com`,
          password: "password1",
        });
      expect(response.status).toBe(201);
    }

    const limited = await request(rateLimitedApp)
      .post("/api/auth/register")
      .send({
        name: "Aman Gupta",
        email: "last@example.com",
        password: "password1",
      });

    expect(limited.status).toBe(429);
    expect(limited.body.message).toMatch(/too many registration attempts/i);
    expect(limited.headers).toHaveProperty("ratelimit-limit", "10");
    expect(limited.headers).toHaveProperty("ratelimit-policy");
  });
});
