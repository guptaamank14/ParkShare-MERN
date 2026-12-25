import mongoose from "mongoose";
import Booking from "../models/Booking.js";
import ParkingLot from "../models/ParkingLot.js";
import ParkingSlot from "../models/ParkingSlot.js";
import {
  acquireLotBookingLock,
  acquireSlotBookingLock,
  BookingConflictError,
  BookingNotFoundError,
} from "../services/bookingService.js";

const isDuplicateKeyError = (error) => error?.code === 11000;
const isValidationError = (error) =>
  error?.name === "ValidationError" || error?.name === "CastError";

const hasCurrentOrFutureConfirmedBooking = (slotId) =>
  Booking.exists({
    slotId,
    status: "confirmed",
    endTime: { $gt: new Date() },
  });

export const createParkingSlot = async (req, res) => {
  try {
    const lot = await ParkingLot.findOne({ _id: req.params.id, isActive: true });
    if (!lot) return res.status(404).json({ message: "Active parking lot not found." });

    const slot = await ParkingSlot.create({
      parkingLotId: lot._id,
      slotNumber: req.body.slotNumber.trim().toUpperCase(),
      vehicleType: req.body.vehicleType,
    });
    return res.status(201).json({ parkingSlot: slot });
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      return res.status(409).json({ message: "Slot number already exists in this parking lot." });
    }
    if (isValidationError(error)) {
      return res.status(400).json({ message: "Invalid parking slot data." });
    }
    return res.status(500).json({ message: "Unable to create parking slot." });
  }
};

export const listParkingSlots = async (req, res) => {
  try {
    const lot = await ParkingLot.findOne({ _id: req.params.id, isActive: true });
    if (!lot) return res.status(404).json({ message: "Active parking lot not found." });

    const filter = { parkingLotId: lot._id, isActive: true };
    if (req.query.vehicleType) filter.vehicleType = req.query.vehicleType;
    const parkingSlots = await ParkingSlot.find(filter);
    return res.status(200).json({ parkingSlots });
  } catch {
    return res.status(500).json({ message: "Unable to retrieve parking slots." });
  }
};

export const updateParkingSlot = async (req, res) => {
  const updates = {};
  if (req.body.slotNumber !== undefined) {
    updates.slotNumber = req.body.slotNumber.trim().toUpperCase();
  }
  if (req.body.vehicleType !== undefined) updates.vehicleType = req.body.vehicleType;

  const session = await mongoose.startSession();
  try {
    let updatedSlot;
    await session.withTransaction(async () => {
      const currentSlot = await ParkingSlot.findOne({
        _id: req.params.id,
        isActive: true,
      }).select("parkingLotId");
      if (!currentSlot) throw new BookingNotFoundError("Parking slot not found.");

      const lot = await acquireLotBookingLock(currentSlot.parkingLotId, session);
      const slot = await acquireSlotBookingLock(req.params.id, lot._id, session);
      if (
        updates.vehicleType !== undefined &&
        updates.vehicleType !== slot.vehicleType &&
        (await hasCurrentOrFutureConfirmedBooking(slot._id).session(session))
      ) {
        throw new BookingConflictError(
          "Parking slot has current or future confirmed bookings.",
        );
      }

      Object.assign(slot, updates);
      await slot.save({ session });
      updatedSlot = slot;
    });
    return res.status(200).json({ parkingSlot: updatedSlot });
  } catch (error) {
    if (error instanceof BookingNotFoundError) {
      return res.status(404).json({ message: error.message });
    }
    if (error instanceof BookingConflictError) {
      return res.status(409).json({ message: error.message });
    }
    if (isDuplicateKeyError(error)) {
      return res.status(409).json({ message: "Slot number already exists in this parking lot." });
    }
    if (isValidationError(error)) {
      return res.status(400).json({ message: "Invalid parking slot data." });
    }
    return res.status(500).json({ message: "Unable to update parking slot." });
  } finally {
    await session.endSession();
  }
};

export const deleteParkingSlot = async (req, res) => {
  const session = await mongoose.startSession();
  try {
    let updatedSlot;
    await session.withTransaction(async () => {
      const currentSlot = await ParkingSlot.findOne({
        _id: req.params.id,
        isActive: true,
      }).select("parkingLotId");
      if (!currentSlot) throw new BookingNotFoundError("Parking slot not found.");

      const lot = await acquireLotBookingLock(currentSlot.parkingLotId, session);
      const slot = await acquireSlotBookingLock(req.params.id, lot._id, session);

      if (await hasCurrentOrFutureConfirmedBooking(slot._id).session(session)) {
        throw new BookingConflictError(
          "Parking slot has current or future confirmed bookings.",
        );
      }

      slot.isActive = false;
      await slot.save({ session });
      updatedSlot = slot;
    });
    return res
      .status(200)
      .json({ message: "Parking slot deactivated.", parkingSlot: updatedSlot });
  } catch (error) {
    if (error instanceof BookingNotFoundError) {
      return res.status(404).json({ message: error.message });
    }
    if (error instanceof BookingConflictError) {
      return res.status(409).json({ message: error.message });
    }
    return res.status(500).json({ message: "Unable to deactivate parking slot." });
  } finally {
    await session.endSession();
  }
};
