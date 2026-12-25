import request from "supertest";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../src/models/User.js", () => ({
  default: { findById: vi.fn() },
}));
vi.mock("../src/models/ParkingLot.js", () => ({
  default: {
    create: vi.fn(),
    aggregate: vi.fn(),
    findOne: vi.fn(),
    findOneAndUpdate: vi.fn(),
  },
}));
vi.mock("../src/models/ParkingSlot.js", () => ({
  default: { find: vi.fn() },
}));
vi.mock("../src/models/Booking.js", () => ({
  default: { exists: vi.fn() },
}));

import app from "../src/app.js";
import User from "../src/models/User.js";
import ParkingLot from "../src/models/ParkingLot.js";
import ParkingSlot from "../src/models/ParkingSlot.js";
import Booking from "../src/models/Booking.js";

const lotId = "65a000000000000000000001";
const adminToken = jwt.sign({ userId: "admin-1" }, "parking-tests-secret", {
  algorithm: "HS256",
  expiresIn: "1h",
});
const userToken = jwt.sign({ userId: "user-1" }, "parking-tests-secret", {
  algorithm: "HS256",
  expiresIn: "1h",
});
const lotData = {
  name: "Central Parking",
  address: "10 Main Street",
  city: "Delhi",
  pricePerHour: 20,
  description: "Covered",
};
const authenticate = (token = adminToken) => ({
  Authorization: `Bearer ${token}`,
});
const queryResult = (result) => ({
  select: vi.fn().mockReturnThis(),
  session: vi.fn().mockReturnThis(),
  then(resolve, reject) {
    return Promise.resolve(result).then(resolve, reject);
  },
});
let transactionSession;

describe("Parking lot API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.JWT_SECRET = "parking-tests-secret";
    transactionSession = {
      withTransaction: vi.fn(async (callback) => callback(transactionSession)),
      endSession: vi.fn().mockResolvedValue(undefined),
    };
    vi.spyOn(mongoose, "startSession").mockResolvedValue(transactionSession);
    User.findById.mockImplementation(async (id) => ({
      _id: id,
      role: id === "admin-1" ? "admin" : "user",
    }));
    ParkingLot.aggregate.mockResolvedValue([{ lots: [], total: [] }]);
    ParkingLot.findOneAndUpdate.mockImplementation(async (filter, update) => ({
      _id: filter._id,
      isActive: true,
      bookingVersion: update.$inc.bookingVersion,
      save: vi.fn().mockResolvedValue(undefined),
    }));
    ParkingSlot.find.mockReturnValue(queryResult([]));
    Booking.exists.mockReturnValue(queryResult(false));
  });

  it("creates a lot as admin", async () => {
    ParkingLot.create.mockResolvedValue({ _id: lotId, ...lotData, isActive: true });

    const response = await request(app)
      .post("/api/parking-lots")
      .set(authenticate())
      .send(lotData);

    expect(response.status).toBe(201);
    expect(ParkingLot.create).toHaveBeenCalledWith(lotData);
  });

  it("requires authentication to create a lot", async () => {
    const response = await request(app).post("/api/parking-lots").send(lotData);
    expect(response.status).toBe(401);
  });

  it("rejects non-admin lot creation", async () => {
    const response = await request(app)
      .post("/api/parking-lots")
      .set(authenticate(userToken))
      .send(lotData);
    expect(response.status).toBe(403);
  });

  it("rejects missing required lot fields", async () => {
    const response = await request(app)
      .post("/api/parking-lots")
      .set(authenticate())
      .send({ name: "Central Parking" });
    expect(response.status).toBe(400);
    expect(ParkingLot.create).not.toHaveBeenCalled();
  });

  it("rejects negative hourly prices", async () => {
    const response = await request(app)
      .post("/api/parking-lots")
      .set(authenticate())
      .send({ ...lotData, pricePerHour: -1 });
    expect(response.status).toBe(400);
    expect(ParkingLot.create).not.toHaveBeenCalled();
  });

  it("lists lots publicly and returns pagination metadata", async () => {
    const parkingLots = [{ _id: lotId, activeSlotCount: 3 }];
    ParkingLot.aggregate.mockResolvedValue([{ lots: parkingLots, total: [{ count: 21 }] }]);

    const response = await request(app).get("/api/parking-lots");

    expect(response.status).toBe(200);
    expect(response.body.parkingLots).toEqual(parkingLots);
    expect(response.body.pagination).toEqual({ page: 1, limit: 10, total: 21, pages: 3 });
  });

  it("uses a case-insensitive escaped city filter", async () => {
    await request(app).get("/api/parking-lots?city=New+Delhi%2B");

    const pipeline = ParkingLot.aggregate.mock.calls[0][0];
    expect(pipeline[0].$match.city).toEqual({
      $regex: "^New Delhi\\+$",
      $options: "i",
    });
  });

  it("filters by minimum and maximum hourly price", async () => {
    await request(app).get("/api/parking-lots?minPrice=5&maxPrice=50");

    expect(ParkingLot.aggregate.mock.calls[0][0][0].$match.pricePerHour).toEqual({
      $gte: 5,
      $lte: 50,
    });
  });

  it("escapes user-supplied regex characters in name searches", async () => {
    await request(app).get("/api/parking-lots?search=Lot.*");

    expect(ParkingLot.aggregate.mock.calls[0][0][0].$match.name).toEqual({
      $regex: "Lot\\.\\*",
      $options: "i",
    });
  });

  it("rejects invalid pagination values", async () => {
    const response = await request(app).get("/api/parking-lots?page=0");
    expect(response.status).toBe(400);
    expect(ParkingLot.aggregate).not.toHaveBeenCalled();
  });

  it("caps requested page size at 50", async () => {
    const response = await request(app).get("/api/parking-lots?limit=100");

    expect(response.status).toBe(200);
    expect(response.body.pagination.limit).toBe(50);
    expect(ParkingLot.aggregate.mock.calls[0][0][1].$facet.lots[2]).toEqual({
      $limit: 50,
    });
  });

  it("supports descending price sorting", async () => {
    await request(app).get("/api/parking-lots?sort=price&order=desc");
    expect(ParkingLot.aggregate.mock.calls[0][0][1].$facet.lots[0].$sort).toEqual({
      pricePerHour: -1,
      _id: 1,
    });
  });

  it("returns an error response when listing fails", async () => {
    ParkingLot.aggregate.mockRejectedValue(new Error("internal database details"));

    const response = await request(app).get("/api/parking-lots");

    expect(response.status).toBe(500);
    expect(JSON.stringify(response.body)).not.toContain("internal database details");
  });

  it("validates lot IDs before querying", async () => {
    const response = await request(app).get("/api/parking-lots/not-an-id");
    expect(response.status).toBe(400);
    expect(ParkingLot.findOne).not.toHaveBeenCalled();
  });

  it("returns active lot details", async () => {
    ParkingLot.findOne.mockResolvedValue({ _id: lotId, ...lotData, isActive: true });

    const response = await request(app).get(`/api/parking-lots/${lotId}`);

    expect(response.status).toBe(200);
    expect(ParkingLot.findOne).toHaveBeenCalledWith({ _id: lotId, isActive: true });
  });

  it("returns 404 for missing or inactive lot details", async () => {
    ParkingLot.findOne.mockResolvedValue(null);

    const response = await request(app).get(`/api/parking-lots/${lotId}`);
    expect(response.status).toBe(404);
  });

  it("updates only permitted lot fields", async () => {
    ParkingLot.findOneAndUpdate.mockResolvedValue({ _id: lotId, pricePerHour: 30 });

    const response = await request(app)
      .patch(`/api/parking-lots/${lotId}`)
      .set(authenticate())
      .send({ pricePerHour: 30, isActive: false, owner: "attacker" });

    expect(response.status).toBe(200);
    expect(ParkingLot.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: lotId, isActive: true },
      { $set: { pricePerHour: 30 } },
      { new: true, runValidators: true },
    );
  });

  it("rejects negative price updates", async () => {
    const response = await request(app)
      .patch(`/api/parking-lots/${lotId}`)
      .set(authenticate())
      .send({ pricePerHour: -2 });
    expect(response.status).toBe(400);
    expect(ParkingLot.findOneAndUpdate).not.toHaveBeenCalled();
  });

  it("prevents lot deactivation while confirmed bookings are current or future", async () => {
    ParkingSlot.find.mockReturnValue(queryResult([{ _id: "slot-1" }]));
    Booking.exists.mockReturnValue(queryResult(true));

    const response = await request(app)
      .delete(`/api/parking-lots/${lotId}`)
      .set(authenticate());

    expect(response.status).toBe(409);
    expect(Booking.exists).toHaveBeenCalledWith(
      expect.objectContaining({
        slotId: { $in: ["slot-1"] },
        status: "confirmed",
      }),
    );
    expect(Booking.exists.mock.results[0].value.session).toHaveBeenCalledWith(
      transactionSession,
    );
    expect(transactionSession.endSession).toHaveBeenCalledOnce();
  });

  it("soft deletes a lot when it has no current or future confirmed booking", async () => {
    const lot = {
      _id: lotId,
      isActive: true,
      save: vi.fn().mockResolvedValue(undefined),
    };
    ParkingLot.findOneAndUpdate.mockResolvedValue(lot);
    ParkingSlot.find.mockReturnValue(queryResult([]));

    const response = await request(app)
      .delete(`/api/parking-lots/${lotId}`)
      .set(authenticate());

    expect(response.status).toBe(200);
    expect(lot.isActive).toBe(false);
    expect(lot.save).toHaveBeenCalled();
    expect(lot.save).toHaveBeenCalledWith({ session: transactionSession });
    expect(transactionSession.withTransaction).toHaveBeenCalledOnce();
    expect(transactionSession.endSession).toHaveBeenCalledOnce();
  });
});
