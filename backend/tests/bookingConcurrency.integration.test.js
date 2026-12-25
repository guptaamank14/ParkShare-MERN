import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import app from "../src/app.js";
import Booking from "../src/models/Booking.js";
import ParkingLot from "../src/models/ParkingLot.js";
import ParkingSlot from "../src/models/ParkingSlot.js";
import User from "../src/models/User.js";

const enabled = process.env.RUN_BOOKING_CONCURRENCY_INTEGRATION === "1";
const testUri = process.env.PARKSHARE_BOOKING_TEST_MONGO_URI;
const describeIntegration = enabled ? describe : describe.skip;

describeIntegration("Booking concurrency integration (dedicated test database only)", () => {
  let user;
  let lot;
  let slot;
  let token;
  const originalSecret = process.env.JWT_SECRET;
  const createdBookingIds = [];

  beforeAll(async () => {
    if (!testUri) {
      throw new Error("PARKSHARE_BOOKING_TEST_MONGO_URI is required when integration is enabled.");
    }
    const parsedUri = new URL(testUri);
    if (!parsedUri.pathname.toLowerCase().includes("test")) {
      throw new Error("Refusing to run: the integration database name must include 'test'.");
    }

    await mongoose.connect(testUri);
    const suffix = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    user = await User.create({
      name: "Booking Integration",
      email: `booking-integration-${suffix}@example.invalid`,
      passwordHash: "integration-only-hash",
      role: "user",
    });
    lot = await ParkingLot.create({
      name: `Integration lot ${suffix}`,
      address: "Dedicated test database",
      city: "Test",
      pricePerHour: 10,
    });
    slot = await ParkingSlot.create({
      parkingLotId: lot._id,
      slotNumber: `T${suffix}`.slice(0, 20),
      vehicleType: "car",
    });
    process.env.JWT_SECRET = `integration-secret-${suffix}`;
    token = jwt.sign({ userId: String(user._id) }, process.env.JWT_SECRET, {
      algorithm: "HS256",
      expiresIn: "10m",
    });
  });

  afterAll(async () => {
    if (createdBookingIds.length) {
      await Booking.deleteMany({ _id: { $in: createdBookingIds } });
    }
    if (slot) await ParkingSlot.deleteOne({ _id: slot._id });
    if (lot) await ParkingLot.deleteOne({ _id: lot._id });
    if (user) await User.deleteOne({ _id: user._id });
    await mongoose.disconnect();
    if (originalSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalSecret;
  });

  it("allows exactly one of two simultaneous overlapping reservations", async () => {
    const start = new Date(Date.now() + 5 * 60_000);
    const body = {
      slotId: String(slot._id),
      vehicleNumber: "PB08AB1234",
      startTime: start.toISOString(),
      endTime: new Date(start.getTime() + 60 * 60_000).toISOString(),
    };

    const responses = await Promise.all([
      request(app).post("/api/bookings").set("Authorization", `Bearer ${token}`).send(body),
      request(app).post("/api/bookings").set("Authorization", `Bearer ${token}`).send(body),
    ]);

    expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
    createdBookingIds.push(
      ...responses
        .filter((response) => response.status === 201)
        .map((response) => response.body.booking._id),
    );
  });
});
