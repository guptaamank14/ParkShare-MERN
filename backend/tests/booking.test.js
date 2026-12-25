import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../src/models/User.js", () => ({
  default: { findById: vi.fn() },
}));
vi.mock("../src/models/ParkingLot.js", () => ({
  default: { findOne: vi.fn(), findOneAndUpdate: vi.fn() },
}));
vi.mock("../src/models/ParkingSlot.js", () => ({
  default: {
    find: vi.fn(),
    findById: vi.fn(),
    findOne: vi.fn(),
    findOneAndUpdate: vi.fn(),
  },
}));
vi.mock("../src/models/Booking.js", () => ({
  default: {
    create: vi.fn(),
    countDocuments: vi.fn(),
    exists: vi.fn(),
    find: vi.fn(),
    findById: vi.fn(),
    findOne: vi.fn(),
    findOneAndUpdate: vi.fn(),
  },
}));

import app from "../src/app.js";
import Booking from "../src/models/Booking.js";
import ParkingLot from "../src/models/ParkingLot.js";
import ParkingSlot from "../src/models/ParkingSlot.js";
import User from "../src/models/User.js";
import {
  BookingInputError,
  calculateParkingCharge,
  hasOverlappingReservation,
  parseBookingRange,
} from "../src/services/bookingService.js";

const AUTH_SECRET = "booking-unit-test-secret";
const USER_ID = "65a000000000000000000010";
const OTHER_USER_ID = "65a000000000000000000011";
const LOT_ID = "65a000000000000000000001";
const SLOT_ID = "65a000000000000000000002";
const BOOKING_ID = "65a000000000000000000003";
const tokenFor = (userId = USER_ID) =>
  jwt.sign({ userId }, AUTH_SECRET, { algorithm: "HS256", expiresIn: "1h" });
const userToken = tokenFor();
const adminToken = tokenFor(OTHER_USER_ID);
const auth = (token = userToken) => ({ Authorization: `Bearer ${token}` });
const future = (offsetMs = 60 * 60 * 1000) => new Date(Date.now() + offsetMs);
const timeRange = (startOffset = 60 * 60 * 1000, durationMs = 60 * 60 * 1000) => {
  const start = future(startOffset);
  return {
    startTime: start.toISOString(),
    endTime: new Date(start.getTime() + durationMs).toISOString(),
  };
};
const chainQuery = (value) => ({
  select: vi.fn().mockReturnThis(),
  session: vi.fn().mockReturnThis(),
  sort: vi.fn().mockReturnThis(),
  skip: vi.fn().mockReturnThis(),
  limit: vi.fn().mockReturnThis(),
  populate: vi.fn().mockReturnThis(),
  lean: vi.fn().mockResolvedValue(value),
  then(resolve, reject) {
    return Promise.resolve(value).then(resolve, reject);
  },
});
const slot = {
  _id: SLOT_ID,
  parkingLotId: LOT_ID,
  slotNumber: "A1",
  vehicleType: "car",
  isActive: true,
};
const lot = { _id: LOT_ID, pricePerHour: 10, isActive: true };
const bookingBody = (range = timeRange(), extra = {}) => ({
  slotId: SLOT_ID,
  vehicleNumber: "pb08ab1234",
  ...range,
  ...extra,
});
const reservation = (overrides = {}) => ({
  _id: BOOKING_ID,
  userId: USER_ID,
  slotId: SLOT_ID,
  vehicleNumber: "PB08AB1234",
  startTime: future(),
  endTime: new Date(Date.now() + 2 * 60 * 60 * 1000),
  totalAmount: 10,
  status: "confirmed",
  createdAt: new Date(),
  ...overrides,
});
let transactionSession;

describe("Booking API and business rules", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.JWT_SECRET = AUTH_SECRET;
    User.findById.mockImplementation(async (id) => ({
      _id: id,
      role: id === OTHER_USER_ID ? "admin" : "user",
    }));
    ParkingSlot.findById.mockReturnValue(chainQuery(slot));
    ParkingLot.findOneAndUpdate.mockResolvedValue(lot);
    ParkingSlot.findOneAndUpdate.mockResolvedValue(slot);
    Booking.findOne.mockReturnValue(chainQuery(null));
    Booking.create.mockImplementation(async ([data]) => [
      reservation({ ...data, _id: BOOKING_ID }),
    ]);
    transactionSession = {
      withTransaction: vi.fn(async (callback) => callback()),
      endSession: vi.fn().mockResolvedValue(undefined),
    };
    vi.spyOn(mongoose, "startSession").mockResolvedValue(transactionSession);
  });

  it("creates a booking with server-calculated pricing and authenticated user", async () => {
    const response = await request(app)
      .post("/api/bookings")
      .set(auth())
      .send(bookingBody());

    expect(response.status).toBe(201);
    expect(response.body.booking.userId).toBe(USER_ID);
    expect(response.body.booking.totalAmount).toBe(10);
    expect(response.body.booking.status).toBe("confirmed");
    expect(Booking.create).toHaveBeenCalledWith(
      [expect.objectContaining({ userId: USER_ID, totalAmount: 10, status: "confirmed" })],
      expect.objectContaining({ session: expect.any(Object) }),
    );
  });

  it("requires authentication to create a booking", async () => {
    const response = await request(app)
      .post("/api/bookings")
      .send(bookingBody());
    expect(response.status).toBe(401);
  });

  it("rejects malformed or missing slot IDs", async () => {
    const response = await request(app)
      .post("/api/bookings")
      .set(auth())
      .send(bookingBody(undefined, { slotId: "invalid" }));
    expect(response.status).toBe(400);
  });

  it("rejects missing booking fields", async () => {
    const response = await request(app)
      .post("/api/bookings")
      .set(auth())
      .send({});
    expect(response.status).toBe(400);
  });

  it("normalizes the vehicle registration number", async () => {
    await request(app).post("/api/bookings").set(auth()).send(bookingBody());
    expect(Booking.create.mock.calls[0][0][0].vehicleNumber).toBe("PB08AB1234");
  });

  it("rejects an invalid vehicle registration number", async () => {
    const response = await request(app)
      .post("/api/bookings")
      .set(auth())
      .send(bookingBody(undefined, { vehicleNumber: "not-a-number" }));
    expect(response.status).toBe(400);
  });

  it("rejects timestamps without an explicit timezone", async () => {
    const response = await request(app)
      .post("/api/bookings")
      .set(auth())
      .send(bookingBody({ startTime: "2030-01-01T10:00:00", endTime: "2030-01-01T11:00:00" }));
    expect(response.status).toBe(400);
  });

  it("rejects past start times", async () => {
    const response = await request(app)
      .post("/api/bookings")
      .set(auth())
      .send(bookingBody({
        startTime: new Date(Date.now() - 60_000).toISOString(),
        endTime: new Date(Date.now() + 60 * 60_000).toISOString(),
      }));
    expect(response.status).toBe(400);
  });

  it("rejects end time equal to start time", async () => {
    const startTime = future().toISOString();
    const response = await request(app)
      .post("/api/bookings")
      .set(auth())
      .send(bookingBody({ startTime, endTime: startTime }));
    expect(response.status).toBe(400);
  });

  it("rejects end times earlier than start times", async () => {
    const start = future();
    const response = await request(app)
      .post("/api/bookings")
      .set(auth())
      .send(bookingBody({
        startTime: start.toISOString(),
        endTime: new Date(start.getTime() - 1).toISOString(),
      }));
    expect(response.status).toBe(400);
  });

  it("rejects durations shorter than 30 minutes", async () => {
    const response = await request(app)
      .post("/api/bookings")
      .set(auth())
      .send(bookingBody(timeRange(60 * 60_000, 29 * 60_000)));
    expect(response.status).toBe(400);
  });

  it("accepts exactly the 30-minute minimum", async () => {
    const response = await request(app)
      .post("/api/bookings")
      .set(auth())
      .send(bookingBody(timeRange(60 * 60_000, 30 * 60_000)));
    expect(response.status).toBe(201);
  });

  it("rejects durations longer than 24 hours", async () => {
    const response = await request(app)
      .post("/api/bookings")
      .set(auth())
      .send(bookingBody(timeRange(60 * 60_000, 24 * 60 * 60_000 + 1)));
    expect(response.status).toBe(400);
  });

  it("accepts exactly the 24-hour maximum", async () => {
    const response = await request(app)
      .post("/api/bookings")
      .set(auth())
      .send(bookingBody(timeRange(60 * 60_000, 24 * 60 * 60_000)));
    expect(response.status).toBe(201);
  });

  it("rejects an inactive parking lot", async () => {
    ParkingLot.findOneAndUpdate.mockResolvedValue(null);
    const response = await request(app)
      .post("/api/bookings")
      .set(auth())
      .send(bookingBody());
    expect(response.status).toBe(404);
    expect(Booking.create).not.toHaveBeenCalled();
  });

  it("rejects an inactive parking slot", async () => {
    ParkingSlot.findOneAndUpdate.mockResolvedValue(null);
    const response = await request(app)
      .post("/api/bookings")
      .set(auth())
      .send(bookingBody());
    expect(response.status).toBe(404);
  });

  it("rejects overlapping confirmed reservations", async () => {
    Booking.findOne.mockReturnValue(chainQuery(reservation()));
    const response = await request(app)
      .post("/api/bookings")
      .set(auth())
      .send(bookingBody());
    expect(response.status).toBe(409);
    expect(Booking.create).not.toHaveBeenCalled();
  });

  it("allows adjacent reservations", async () => {
    const response = await request(app)
      .post("/api/bookings")
      .set(auth())
      .send(bookingBody());
    expect(response.status).toBe(201);
    expect(Booking.findOne.mock.calls[0][0]).toMatchObject({
      startTime: { $lt: expect.any(Date) },
      endTime: { $gt: expect.any(Date) },
      status: "confirmed",
    });
  });

  it("excludes cancelled reservations from overlap queries", async () => {
    await request(app).post("/api/bookings").set(auth()).send(bookingBody());
    expect(Booking.findOne.mock.calls[0][0].status).toBe("confirmed");
  });

  it("does not accept user ID or total amount supplied by the client", async () => {
    await request(app)
      .post("/api/bookings")
      .set(auth())
      .send(bookingBody(undefined, { userId: OTHER_USER_ID, totalAmount: 0.01 }));
    expect(Booking.create.mock.calls[0][0][0]).toMatchObject({
      userId: USER_ID,
      totalAmount: 10,
    });
  });

  it("rounds proportional charges to two decimals", () => {
    expect(calculateParkingCharge(17, 45 * 60_000)).toBe(12.75);
  });

  it("requires a transaction and ends its session", async () => {
    await request(app).post("/api/bookings").set(auth()).send(bookingBody());
    expect(transactionSession.withTransaction).toHaveBeenCalledTimes(1);
    expect(transactionSession.endSession).toHaveBeenCalledTimes(1);
    expect(ParkingLot.findOneAndUpdate.mock.calls[0][2].session).toBe(
      transactionSession,
    );
    expect(ParkingSlot.findOneAndUpdate.mock.calls[0][2].session).toBe(
      transactionSession,
    );
    expect(Booking.findOne.mock.results[0].value.session).toHaveBeenCalledWith(
      transactionSession,
    );
    expect(Booking.create.mock.calls[0][1].session).toBe(transactionSession);
  });

  it("returns a safe server error when the transaction fails", async () => {
    mongoose.startSession.mockResolvedValue({
      withTransaction: vi.fn().mockRejectedValue(new Error("private db details")),
      endSession: vi.fn(),
    });
    const response = await request(app)
      .post("/api/bookings")
      .set(auth())
      .send(bookingBody());
    expect(response.status).toBe(500);
    expect(JSON.stringify(response.body)).not.toContain("private db details");
  });

  it("lists only the authenticated user's bookings with pagination", async () => {
    const nowBooking = reservation({ endTime: future(2 * 60 * 60_000) });
    Booking.find.mockReturnValue(chainQuery([nowBooking]));
    Booking.countDocuments.mockResolvedValue(1);
    const response = await request(app)
      .get("/api/bookings/me?page=2&limit=5")
      .set(auth());
    expect(response.status).toBe(200);
    expect(Booking.find.mock.calls[0][0].userId).toBe(USER_ID);
    expect(response.body.pagination).toMatchObject({ page: 2, limit: 5, total: 1 });
  });

  it("supports booking status filtering in user history", async () => {
    Booking.find.mockReturnValue(chainQuery([]));
    Booking.countDocuments.mockResolvedValue(0);
    await request(app).get("/api/bookings/me?status=cancelled").set(auth());
    expect(Booking.find.mock.calls[0][0]).toMatchObject({
      userId: USER_ID,
      status: "cancelled",
    });
  });

  it("presents ended confirmed reservations as completed", async () => {
    const ended = reservation({
      endTime: new Date(Date.now() - 60_000),
      status: "confirmed",
    });
    Booking.find.mockReturnValue(chainQuery([ended]));
    Booking.countDocuments.mockResolvedValue(1);
    const response = await request(app).get("/api/bookings/me").set(auth());
    expect(response.body.bookings[0].status).toBe("completed");
  });

  it("filters completed history to stored completed and ended confirmed bookings", async () => {
    Booking.find.mockReturnValue(chainQuery([]));
    Booking.countDocuments.mockResolvedValue(0);
    await request(app).get("/api/bookings/me?status=completed").set(auth());
    expect(Booking.find.mock.calls[0][0].$or).toHaveLength(2);
  });

  it("returns a booking to its owner", async () => {
    Booking.findById.mockReturnValue(chainQuery(reservation()));
    const response = await request(app)
      .get(`/api/bookings/${BOOKING_ID}`)
      .set(auth());
    expect(response.status).toBe(200);
  });

  it("denies access to another user's booking", async () => {
    Booking.findById.mockReturnValue(chainQuery(reservation({ userId: OTHER_USER_ID })));
    const response = await request(app)
      .get(`/api/bookings/${BOOKING_ID}`)
      .set(auth());
    expect(response.status).toBe(403);
  });

  it("returns 404 for a missing booking", async () => {
    Booking.findById.mockReturnValue(chainQuery(null));
    const response = await request(app)
      .get(`/api/bookings/${BOOKING_ID}`)
      .set(auth());
    expect(response.status).toBe(404);
  });

  it("rejects invalid booking ObjectIds", async () => {
    const response = await request(app).get("/api/bookings/invalid").set(auth());
    expect(response.status).toBe(400);
  });

  it("cancels a future booking using an atomic conditional update", async () => {
    Booking.findOneAndUpdate.mockResolvedValue(reservation({ status: "cancelled" }));
    const response = await request(app)
      .patch(`/api/bookings/${BOOKING_ID}/cancel`)
      .set(auth());
    expect(response.status).toBe(200);
    expect(Booking.findOneAndUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        _id: BOOKING_ID,
        userId: USER_ID,
        status: "confirmed",
        startTime: { $gt: expect.any(Date) },
      }),
      { $set: { status: "cancelled" } },
      { new: true },
    );
  });

  it("rejects duplicate cancellation", async () => {
    Booking.findOneAndUpdate.mockResolvedValue(null);
    Booking.findById.mockReturnValue(chainQuery(reservation({ status: "cancelled" })));
    const response = await request(app)
      .patch(`/api/bookings/${BOOKING_ID}/cancel`)
      .set(auth());
    expect(response.status).toBe(409);
  });

  it("rejects cancellation of completed bookings", async () => {
    Booking.findOneAndUpdate.mockResolvedValue(null);
    Booking.findById.mockReturnValue(chainQuery(reservation({
      status: "confirmed",
      startTime: new Date(Date.now() - 2 * 60 * 60_000),
      endTime: new Date(Date.now() - 60_000),
    })));
    const response = await request(app)
      .patch(`/api/bookings/${BOOKING_ID}/cancel`)
      .set(auth());
    expect(response.status).toBe(409);
  });

  it("rejects cancellation of ongoing bookings", async () => {
    Booking.findOneAndUpdate.mockResolvedValue(null);
    Booking.findById.mockReturnValue(chainQuery(reservation({
      startTime: new Date(Date.now() - 60_000),
      endTime: future(),
    })));
    const response = await request(app)
      .patch(`/api/bookings/${BOOKING_ID}/cancel`)
      .set(auth());
    expect(response.status).toBe(409);
  });

  it("denies cancellation by a non-owner", async () => {
    Booking.findOneAndUpdate.mockResolvedValue(null);
    Booking.findById.mockReturnValue(chainQuery(reservation({ userId: OTHER_USER_ID })));
    const response = await request(app)
      .patch(`/api/bookings/${BOOKING_ID}/cancel`)
      .set(auth());
    expect(response.status).toBe(403);
  });

  it("allows admin access to all booking records with safe user projection", async () => {
    Booking.find.mockReturnValue(chainQuery([]));
    Booking.countDocuments.mockResolvedValue(0);
    const response = await request(app)
      .get("/api/bookings?page=1&limit=20")
      .set(auth(adminToken));
    expect(response.status).toBe(200);
    expect(Booking.find.mock.results[0].value.populate).toHaveBeenCalledWith({
      path: "userId",
      select: "name email",
    });
  });

  it("rejects non-admin access to all bookings", async () => {
    const response = await request(app).get("/api/bookings").set(auth());
    expect(response.status).toBe(403);
  });

  it("rejects invalid booking-list pagination", async () => {
    const response = await request(app)
      .get("/api/bookings/me?page=0")
      .set(auth());
    expect(response.status).toBe(400);
  });

  it("returns availability filtered by vehicle type and hides reservation details", async () => {
    ParkingLot.findOne.mockReturnValue(chainQuery(lot));
    const slots = [{ _id: SLOT_ID, slotNumber: "A1", vehicleType: "car" }];
    ParkingSlot.find.mockReturnValue(chainQuery(slots));
    Booking.find.mockReturnValue(chainQuery([{ slotId: SLOT_ID, userId: OTHER_USER_ID }]));
    const range = timeRange();
    const response = await request(app)
      .get(`/api/parking-lots/${LOT_ID}/availability`)
      .query({ ...range, vehicleType: "car" });
    expect(response.status).toBe(200);
    expect(ParkingSlot.find).toHaveBeenCalledWith({
      parkingLotId: LOT_ID,
      isActive: true,
      vehicleType: "car",
    });
    expect(response.body.parkingSlots[0]).toMatchObject({
      id: SLOT_ID,
      isAvailable: false,
    });
    expect(JSON.stringify(response.body)).not.toContain(OTHER_USER_ID);
  });

  it("calculates availability counts and estimated total amount", async () => {
    ParkingLot.findOne.mockReturnValue(chainQuery(lot));
    ParkingSlot.find.mockReturnValue(chainQuery([
      { _id: SLOT_ID, slotNumber: "A1", vehicleType: "car" },
      { _id: OTHER_USER_ID, slotNumber: "A2", vehicleType: "car" },
    ]));
    Booking.find.mockReturnValue(chainQuery([{ slotId: SLOT_ID }]));
    const response = await request(app)
      .get(`/api/parking-lots/${LOT_ID}/availability`)
      .query(timeRange(60 * 60_000, 90 * 60_000));
    expect(response.body).toMatchObject({
      pricePerHour: 10,
      estimatedTotalAmount: 15,
      totalMatchingSlots: 2,
      availableSlotCount: 1,
    });
  });

  it("rejects invalid availability IDs and time ranges", async () => {
    const invalidId = await request(app)
      .get("/api/parking-lots/invalid/availability")
      .query(timeRange());
    const invalidTime = await request(app)
      .get(`/api/parking-lots/${LOT_ID}/availability`)
      .query({ startTime: "not-a-date", endTime: "also-not-a-date" });
    expect(invalidId.status).toBe(400);
    expect(invalidTime.status).toBe(400);
  });

  it("returns not found for availability on an inactive lot", async () => {
    ParkingLot.findOne.mockReturnValue(chainQuery(null));
    const response = await request(app)
      .get(`/api/parking-lots/${LOT_ID}/availability`)
      .query(timeRange());
    expect(response.status).toBe(404);
  });

  it("validates the future and duration rules in the reusable service", () => {
    const now = new Date("2030-01-01T00:00:00.000Z");
    expect(() =>
      parseBookingRange(
        "2029-12-31T23:00:00Z",
        "2030-01-01T00:00:00Z",
        now,
      ),
    ).toThrow(BookingInputError);
  });

  it("identifies overlaps while allowing adjacent reservations", () => {
    const start = new Date("2030-01-01T10:00:00Z");
    const end = new Date("2030-01-01T12:00:00Z");
    expect(
      hasOverlappingReservation(
        [{ startTime: new Date("2030-01-01T09:00:00Z"), endTime: new Date("2030-01-01T11:00:00Z"), status: "confirmed" }],
        start,
        end,
      ),
    ).toBe(true);
    expect(
      hasOverlappingReservation(
        [{ startTime: new Date("2030-01-01T08:00:00Z"), endTime: start, status: "confirmed" }],
        start,
        end,
      ),
    ).toBe(false);
  });
});
