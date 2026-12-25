import mongoose from "mongoose";
import Booking from "../models/Booking.js";
import ParkingLot from "../models/ParkingLot.js";
import ParkingSlot from "../models/ParkingSlot.js";

export class BookingConflictError extends Error {
  constructor(message = "The parking slot is no longer available.") {
    super(message);
    this.name = "BookingConflictError";
    this.statusCode = 409;
  }
}

export class BookingInputError extends Error {
  constructor(message) {
    super(message);
    this.name = "BookingInputError";
    this.statusCode = 400;
  }
}

export class BookingNotFoundError extends Error {
  constructor(message) {
    super(message);
    this.name = "BookingNotFoundError";
    this.statusCode = 404;
  }
}

const timezoneIsoPattern =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/i;

export const parseBookingRange = (startTime, endTime, now = new Date()) => {
  if (
    typeof startTime !== "string" ||
    typeof endTime !== "string" ||
    !timezoneIsoPattern.test(startTime) ||
    !timezoneIsoPattern.test(endTime)
  ) {
    throw new BookingInputError("Start and end times must be ISO 8601 timestamps with a timezone.");
  }

  const start = new Date(startTime);
  const end = new Date(endTime);
  const durationMs = end.getTime() - start.getTime();
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime())) {
    throw new BookingInputError("Start and end times must be valid timestamps.");
  }
  if (start <= now) {
    throw new BookingInputError("Booking start time must be in the future.");
  }
  if (end <= start) {
    throw new BookingInputError("End time must be later than start time.");
  }
  if (durationMs < 30 * 60 * 1000) {
    throw new BookingInputError("Minimum booking duration is 30 minutes.");
  }
  if (durationMs > 24 * 60 * 60 * 1000) {
    throw new BookingInputError("Maximum booking duration is 24 hours.");
  }
  return { startTime: start, endTime: end, durationMs };
};

export const calculateParkingCharge = (pricePerHour, durationMs) =>
  Math.round(((pricePerHour * durationMs) / 3_600_000 + Number.EPSILON) * 100) /
  100;

export const hasOverlappingReservation = (bookings, startTime, endTime) =>
  bookings.some(
    (booking) =>
      booking.status === "confirmed" &&
      booking.startTime < endTime &&
      booking.endTime > startTime,
  );

export const isSlotAvailable = async (
  slotId,
  startTime,
  endTime,
  { session } = {},
) =>
  !(await Booking.exists({
    slotId,
    status: "confirmed",
    startTime: { $lt: endTime },
    endTime: { $gt: startTime },
  }).session(session ?? null));

export const acquireLotBookingLock = async (lotId, session) => {
  const lot = await ParkingLot.findOneAndUpdate(
    { _id: lotId, isActive: true },
    { $inc: { bookingVersion: 1 } },
    { new: true, session, select: "+bookingVersion" },
  );
  if (!lot) throw new BookingNotFoundError("Active parking lot not found.");
  return lot;
};

export const acquireSlotBookingLock = async (slotId, lotId, session) => {
  const slot = await ParkingSlot.findOneAndUpdate(
    { _id: slotId, parkingLotId: lotId, isActive: true },
    { $inc: { bookingVersion: 1 } },
    { new: true, session, select: "+bookingVersion" },
  );
  if (!slot) throw new BookingNotFoundError("Active parking slot not found.");
  return slot;
};

export const createReservation = async ({
  slotId,
  vehicleNumber,
  startTime,
  endTime,
  userId,
  now = new Date(),
}) => {
  const range = parseBookingRange(startTime, endTime, now);
  if (!mongoose.isValidObjectId(slotId)) {
    throw new BookingInputError("A valid parking slot ID is required.");
  }

  const initialSlot = await ParkingSlot.findById(slotId).select("parkingLotId");
  if (!initialSlot) throw new BookingNotFoundError("Parking slot not found.");

  const session = await mongoose.startSession();
  let createdBooking;
  try {
    await session.withTransaction(async () => {
      const lot = await acquireLotBookingLock(initialSlot.parkingLotId, session);
      const slot = await acquireSlotBookingLock(slotId, lot._id, session);
      const overlappingBooking = await Booking.findOne({
        slotId: slot._id,
        status: "confirmed",
        startTime: { $lt: range.endTime },
        endTime: { $gt: range.startTime },
      }).session(session);
      if (overlappingBooking) throw new BookingConflictError();

      const totalAmount = calculateParkingCharge(
        lot.pricePerHour,
        range.durationMs,
      );
      const [booking] = await Booking.create(
        [
          {
            userId,
            slotId: slot._id,
            vehicleNumber: vehicleNumber.trim().toUpperCase(),
            startTime: range.startTime,
            endTime: range.endTime,
            totalAmount,
            status: "confirmed",
          },
        ],
        { session },
      );
      createdBooking = booking;
    });
    return createdBooking;
  } finally {
    await session.endSession();
  }
};

export const cancelReservation = async ({ bookingId, userId, isAdmin = false, now = new Date() }) => {
  const ownerFilter = isAdmin ? {} : { userId };
  const booking = await Booking.findOneAndUpdate(
    {
      _id: bookingId,
      ...ownerFilter,
      status: "confirmed",
      startTime: { $gt: now },
    },
    { $set: { status: "cancelled" } },
    { new: true },
  );
  if (booking) return booking;

  const existing = await Booking.findById(bookingId).select("userId status startTime endTime");
  if (!existing) throw new BookingNotFoundError("Booking not found.");
  if (!isAdmin && String(existing.userId) !== String(userId)) {
    const error = new Error("You do not have permission to cancel this booking.");
    error.statusCode = 403;
    throw error;
  }
  const error = new BookingConflictError(
    existing.status === "cancelled"
      ? "Booking has already been cancelled."
      : "Only future confirmed bookings can be cancelled.",
  );
  throw error;
};
