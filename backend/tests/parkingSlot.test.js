import request from "supertest";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../src/models/User.js", () => ({
  default: { findById: vi.fn() },
}));
vi.mock("../src/models/ParkingLot.js", () => ({
  default: { findOne: vi.fn(), findOneAndUpdate: vi.fn() },
}));
vi.mock("../src/models/ParkingSlot.js", () => ({
  default: {
    create: vi.fn(),
    find: vi.fn(),
    findOne: vi.fn(),
    findOneAndUpdate: vi.fn(),
  },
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
const slotId = "65a000000000000000000002";
const adminToken = jwt.sign({ userId: "admin-1" }, "parking-tests-secret", {
  algorithm: "HS256",
  expiresIn: "1h",
});
const userToken = jwt.sign({ userId: "user-1" }, "parking-tests-secret", {
  algorithm: "HS256",
  expiresIn: "1h",
});
const authenticate = (token = adminToken) => ({
  Authorization: `Bearer ${token}`,
});
const newSlot = () => ({
  _id: slotId,
  parkingLotId: lotId,
  slotNumber: "A1",
  vehicleType: "car",
  isActive: true,
  save: vi.fn().mockResolvedValue(undefined),
});
const queryResult = (result) => ({
  select: vi.fn().mockReturnThis(),
  session: vi.fn().mockReturnThis(),
  then(resolve, reject) {
    return Promise.resolve(result).then(resolve, reject);
  },
});
let transactionSession;

describe("Parking slot API", () => {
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
    ParkingLot.findOneAndUpdate.mockResolvedValue({ _id: lotId, isActive: true });
    ParkingSlot.findOne.mockReturnValue(queryResult(newSlot()));
    ParkingSlot.findOneAndUpdate.mockResolvedValue(newSlot());
    Booking.exists.mockReturnValue(queryResult(false));
  });

  it("creates a slot for an active lot and normalizes its slot number", async () => {
    ParkingLot.findOne.mockResolvedValue({ _id: lotId, isActive: true });
    ParkingSlot.create.mockResolvedValue({ _id: slotId, slotNumber: "A1" });

    const response = await request(app)
      .post(`/api/parking-lots/${lotId}/slots`)
      .set(authenticate())
      .send({ slotNumber: " a1 ", vehicleType: "car" });

    expect(response.status).toBe(201);
    expect(ParkingSlot.create).toHaveBeenCalledWith({
      parkingLotId: lotId,
      slotNumber: "A1",
      vehicleType: "car",
    });
  });

  it("requires authentication for slot creation", async () => {
    const response = await request(app)
      .post(`/api/parking-lots/${lotId}/slots`)
      .send({ slotNumber: "A1", vehicleType: "car" });
    expect(response.status).toBe(401);
  });

  it("rejects non-admin slot creation", async () => {
    const response = await request(app)
      .post(`/api/parking-lots/${lotId}/slots`)
      .set(authenticate(userToken))
      .send({ slotNumber: "A1", vehicleType: "car" });
    expect(response.status).toBe(403);
  });

  it("returns 404 when creating a slot in a missing or inactive lot", async () => {
    ParkingLot.findOne.mockResolvedValue(null);

    const response = await request(app)
      .post(`/api/parking-lots/${lotId}/slots`)
      .set(authenticate())
      .send({ slotNumber: "A1", vehicleType: "car" });

    expect(response.status).toBe(404);
    expect(ParkingSlot.create).not.toHaveBeenCalled();
  });

  it("rejects invalid vehicle type", async () => {
    const response = await request(app)
      .post(`/api/parking-lots/${lotId}/slots`)
      .set(authenticate())
      .send({ slotNumber: "A1", vehicleType: "truck" });
    expect(response.status).toBe(400);
    expect(ParkingSlot.create).not.toHaveBeenCalled();
  });

  it("rejects missing slot fields", async () => {
    const response = await request(app)
      .post(`/api/parking-lots/${lotId}/slots`)
      .set(authenticate())
      .send({});
    expect(response.status).toBe(400);
  });

  it("returns conflict for duplicate slot numbers", async () => {
    ParkingLot.findOne.mockResolvedValue({ _id: lotId });
    ParkingSlot.create.mockRejectedValue({ code: 11000 });

    const response = await request(app)
      .post(`/api/parking-lots/${lotId}/slots`)
      .set(authenticate())
      .send({ slotNumber: "A1", vehicleType: "car" });

    expect(response.status).toBe(409);
  });

  it("validates the lot ID before slot creation", async () => {
    const response = await request(app)
      .post("/api/parking-lots/not-an-id/slots")
      .set(authenticate())
      .send({ slotNumber: "A1", vehicleType: "car" });
    expect(response.status).toBe(400);
  });

  it("lists active slots publicly with vehicle type filtering", async () => {
    ParkingLot.findOne.mockResolvedValue({ _id: lotId, isActive: true });
    ParkingSlot.find.mockResolvedValue([{ _id: slotId, vehicleType: "bike" }]);

    const response = await request(app)
      .get(`/api/parking-lots/${lotId}/slots?vehicleType=bike`);

    expect(response.status).toBe(200);
    expect(ParkingSlot.find).toHaveBeenCalledWith({
      parkingLotId: lotId,
      isActive: true,
      vehicleType: "bike",
    });
  });

  it("returns 404 when listing slots for an inactive lot", async () => {
    ParkingLot.findOne.mockResolvedValue(null);

    const response = await request(app).get(`/api/parking-lots/${lotId}/slots`);
    expect(response.status).toBe(404);
    expect(ParkingSlot.find).not.toHaveBeenCalled();
  });

  it("rejects invalid vehicle type filters", async () => {
    const response = await request(app)
      .get(`/api/parking-lots/${lotId}/slots?vehicleType=truck`);
    expect(response.status).toBe(400);
  });

  it("updates permitted slot fields", async () => {
    const slot = newSlot();
    ParkingSlot.findOne.mockReturnValue(queryResult(slot));
    ParkingSlot.findOneAndUpdate.mockResolvedValue(slot);

    const response = await request(app)
      .patch(`/api/parking-slots/${slotId}`)
      .set(authenticate())
      .send({ slotNumber: " b2 ", parkingLotId: "attacker", isActive: false });

    expect(response.status).toBe(200);
    expect(slot.slotNumber).toBe("B2");
    expect(slot.parkingLotId).toBe(lotId);
    expect(slot.isActive).toBe(true);
    expect(slot.save).toHaveBeenCalled();
    expect(slot.save).toHaveBeenCalledWith({ session: transactionSession });
    expect(transactionSession.endSession).toHaveBeenCalledOnce();
  });

  it("returns 404 when updating a missing slot", async () => {
    ParkingSlot.findOne.mockReturnValue(queryResult(null));

    const response = await request(app)
      .patch(`/api/parking-slots/${slotId}`)
      .set(authenticate())
      .send({ slotNumber: "B2" });
    expect(response.status).toBe(404);
  });

  it("validates slot IDs before updates", async () => {
    const response = await request(app)
      .patch("/api/parking-slots/invalid")
      .set(authenticate())
      .send({ slotNumber: "B2" });
    expect(response.status).toBe(400);
  });

  it("rejects invalid vehicle types on update", async () => {
    const response = await request(app)
      .patch(`/api/parking-slots/${slotId}`)
      .set(authenticate())
      .send({ vehicleType: "truck" });
    expect(response.status).toBe(400);
  });

  it("returns conflict when a slot number collides during update", async () => {
    const slot = newSlot();
    slot.save.mockRejectedValue({ code: 11000 });
    ParkingSlot.findOne.mockReturnValue(queryResult(slot));
    ParkingSlot.findOneAndUpdate.mockResolvedValue(slot);

    const response = await request(app)
      .patch(`/api/parking-slots/${slotId}`)
      .set(authenticate())
      .send({ slotNumber: "B2" });

    expect(response.status).toBe(409);
  });

  it("prevents changing vehicle type during a confirmed current or future booking", async () => {
    ParkingSlot.findOne.mockReturnValue(queryResult(newSlot()));
    Booking.exists.mockReturnValue(queryResult(true));

    const response = await request(app)
      .patch(`/api/parking-slots/${slotId}`)
      .set(authenticate())
      .send({ vehicleType: "bike" });

    expect(response.status).toBe(409);
  });

  it("soft deletes a slot without confirmed current or future bookings", async () => {
    const slot = newSlot();
    ParkingSlot.findOne.mockReturnValue(queryResult(slot));
    ParkingSlot.findOneAndUpdate.mockResolvedValue(slot);
    Booking.exists.mockReturnValue(queryResult(false));

    const response = await request(app)
      .delete(`/api/parking-slots/${slotId}`)
      .set(authenticate());

    expect(response.status).toBe(200);
    expect(slot.isActive).toBe(false);
    expect(slot.save).toHaveBeenCalled();
    expect(slot.save).toHaveBeenCalledWith({ session: transactionSession });
    expect(transactionSession.endSession).toHaveBeenCalledOnce();
  });

  it("rejects soft deletion when a confirmed booking is current or future", async () => {
    ParkingSlot.findOne.mockReturnValue(queryResult(newSlot()));
    Booking.exists.mockReturnValue(queryResult(true));

    const response = await request(app)
      .delete(`/api/parking-slots/${slotId}`)
      .set(authenticate());

    expect(response.status).toBe(409);
  });

  it("returns 404 when deleting a missing slot", async () => {
    ParkingSlot.findOne.mockReturnValue(queryResult(null));

    const response = await request(app)
      .delete(`/api/parking-slots/${slotId}`)
      .set(authenticate());
    expect(response.status).toBe(404);
  });

  it("rejects non-admin slot updates", async () => {
    const response = await request(app)
      .patch(`/api/parking-slots/${slotId}`)
      .set(authenticate(userToken))
      .send({ slotNumber: "B2" });
    expect(response.status).toBe(403);
  });

  it("rejects unauthenticated slot deletion", async () => {
    const response = await request(app).delete(`/api/parking-slots/${slotId}`);
    expect(response.status).toBe(401);
  });
});
