import { describe, it, expect } from "vitest";
import mongoose from "mongoose";

import User from "../src/models/User.js";
import ParkingLot from "../src/models/ParkingLot.js";
import ParkingSlot from "../src/models/ParkingSlot.js";
import Booking from "../src/models/Booking.js";

const objectId = () => new mongoose.Types.ObjectId();

// User Model Tests
describe("User Model", () => {

    const validUser = {
        name: "Aman Gupta",
        email: "aman@example.com",
        passwordHash: "hashedPassword123"
    };

    it("1. Accepts valid user data", async () => {
        const user = new User(validUser);
        await expect(user.validate()).resolves.toBeUndefined();
    });

    it("2. Rejects invalid email", async () => {
        const user = new User({
            ...validUser,
            email: "invalid-email"
        });

        await expect(user.validate()).rejects.toHaveProperty(
            "errors.email"
        );
    });

    it("3. Rejects short names", async () => {
        const user = new User({
            ...validUser,
            name: "A"
        });

        await expect(user.validate()).rejects.toHaveProperty(
            "errors.name"
        );
    });

    it("4. Normalizes email", () => {
        const user = new User({
            ...validUser,
            email: "AMAN@EXAMPLE.COM"
        });

        expect(user.email).toBe("aman@example.com");
    });

    it("5. Sets default role as user", () => {
        const user = new User(validUser);
        expect(user.role).toBe("user");
    });

    it("6. Rejects invalid roles", async () => {
        const user = new User({
            ...validUser,
            role: "manager"
        });

        await expect(user.validate()).rejects.toHaveProperty(
            "errors.role"
        );
    });
});

// Parking Lot Model Tests
describe("ParkingLot Model", () => {

    const validLot = {
        name: "LPU Parking",
        address: "Main Gate",
        city: "Phagwara",
        pricePerHour: 40
    };

    it("7. Accepts valid parking lot", async () => {
        const lot = new ParkingLot(validLot);

        await expect(lot.validate()).resolves.toBeUndefined();
    });

    it("8. Rejects negative hourly price", async () => {
        const lot = new ParkingLot({
            ...validLot,
            pricePerHour: -10
        });

        await expect(lot.validate()).rejects.toHaveProperty(
            "errors.pricePerHour"
        );
    });

    it("9. Sets active status by default", () => {
        const lot = new ParkingLot(validLot);
        expect(lot.isActive).toBe(true);
    });
});

// Parking Slot Model Tests
describe("ParkingSlot Model", () => {

    const validSlot = {
        parkingLotId: objectId(),
        slotNumber: "A1",
        vehicleType: "car"
    };

    it("10. Accepts valid parking slot", async () => {
        const slot = new ParkingSlot(validSlot);

        await expect(slot.validate()).resolves.toBeUndefined();
    });

    it("11. Rejects invalid vehicle type", async () => {
        const slot = new ParkingSlot({
            ...validSlot,
            vehicleType: "truck"
        });

        await expect(slot.validate()).rejects.toHaveProperty(
            "errors.vehicleType"
        );
    });

    it("12. Converts slot number to uppercase", () => {
        const slot = new ParkingSlot({
            ...validSlot,
            slotNumber: "a1"
        });

        expect(slot.slotNumber).toBe("A1");
    });

    it("13. Has compound unique index", () => {
        const indexes = ParkingSlot.schema.indexes();

        const found = indexes.some(([fields, options]) =>
            fields.parkingLotId === 1 &&
            fields.slotNumber === 1 &&
            options.unique === true
        );

        expect(found).toBe(true);
    });
});

// Booking Model Tests
describe("Booking Model", () => {

    const validBooking = {
        userId: objectId(),
        slotId: objectId(),
        vehicleNumber: "PB08AB1234",
        startTime: new Date("2027-01-01T10:00:00Z"),
        endTime: new Date("2027-01-01T12:00:00Z"),
        totalAmount: 80
    };

    it("14. Accepts valid booking", async () => {
        const booking = new Booking(validBooking);

        await expect(booking.validate()).resolves.toBeUndefined();
    });

    it("15. Rejects end time before start time", async () => {
        const booking = new Booking({
            ...validBooking,
            endTime: new Date("2027-01-01T09:00:00Z")
        });

        await expect(booking.validate()).rejects.toHaveProperty(
            "errors.endTime"
        );
    });

    it("16. Rejects equal start and end times", async () => {
        const booking = new Booking({
            ...validBooking,
            endTime: validBooking.startTime
        });

        await expect(booking.validate()).rejects.toHaveProperty(
            "errors.endTime"
        );
    });

    it("17. Rejects negative booking amount", async () => {
        const booking = new Booking({
            ...validBooking,
            totalAmount: -50
        });

        await expect(booking.validate()).rejects.toHaveProperty(
            "errors.totalAmount"
        );
    });

    it("18. Sets confirmed status by default", () => {
        const booking = new Booking(validBooking);
        expect(booking.status).toBe("confirmed");
    });

    it("19. Rejects invalid booking status", async () => {
        const booking = new Booking({
            ...validBooking,
            status: "unknown"
        });

        await expect(booking.validate()).rejects.toHaveProperty(
            "errors.status"
        );
    });

    it("20. Converts vehicle number to uppercase", () => {
        const booking = new Booking({
            ...validBooking,
            vehicleNumber: "pb08ab1234"
        });

        expect(booking.vehicleNumber).toBe("PB08AB1234");
    });
});