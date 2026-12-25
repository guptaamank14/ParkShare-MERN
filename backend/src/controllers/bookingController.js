import mongoose from "mongoose";
import Booking from "../models/Booking.js";
import ParkingLot from "../models/ParkingLot.js";
import ParkingSlot from "../models/ParkingSlot.js";
import {
  BookingConflictError,
  BookingInputError,
  BookingNotFoundError,
  calculateParkingCharge,
  cancelReservation,
  createReservation,
  parseBookingRange,
} from "../services/bookingService.js";

const pageParams = (query) => {
  const page = Number(query.page ?? 1);
  const limit = Number(query.limit ?? 10);
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1) {
    throw new BookingInputError("Page and limit must be positive integers.");
  }
  return { page, limit: Math.min(limit, 50) };
};

const statusFilter = (status, now) => {
  if (!status || status === "all") return {};
  if (status === "completed") {
    return {
      $or: [
        { status: "completed" },
        { status: "confirmed", endTime: { $lte: now } },
      ],
    };
  }
  if (status === "confirmed") {
    return { status: "confirmed", endTime: { $gt: now } };
  }
  return { status };
};

const responseStatus = (booking, now) =>
  booking.status === "confirmed" && booking.endTime <= now
    ? "completed"
    : booking.status;

const withEffectiveStatus = (booking, now) => {
  const json = booking.toObject ? booking.toObject() : { ...booking };
  return { ...json, status: responseStatus(booking, now) };
};

const respondError = (res, error, genericMessage) => {
  if (error instanceof BookingInputError) {
    return res.status(400).json({ message: error.message });
  }
  if (error instanceof BookingNotFoundError) {
    return res.status(404).json({ message: error.message });
  }
  if (error instanceof BookingConflictError) {
    return res.status(409).json({ message: error.message });
  }
  if (error?.statusCode === 403) {
    return res.status(403).json({ message: error.message });
  }
  return res.status(500).json({ message: genericMessage });
};

export const createBooking = async (req, res) => {
  try {
    const booking = await createReservation({
      slotId: req.body.slotId,
      vehicleNumber: req.body.vehicleNumber,
      startTime: req.body.startTime,
      endTime: req.body.endTime,
      userId: req.user._id,
    });
    return res.status(201).json({ booking });
  } catch (error) {
    return respondError(res, error, "Unable to create booking.");
  }
};

export const getMyBookings = async (req, res) => {
  const now = new Date();
  try {
    const { page, limit } = pageParams(req.query);
    const filter = {
      userId: req.user._id,
      ...statusFilter(req.query.status, now),
    };
    const [bookings, total] = await Promise.all([
      Booking.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate({
          path: "slotId",
          select: "slotNumber vehicleType parkingLotId",
          populate: { path: "parkingLotId", select: "name address city pricePerHour" },
        })
        .lean(),
      Booking.countDocuments(filter),
    ]);
    return res.status(200).json({
      bookings: bookings.map((booking) => withEffectiveStatus(booking, now)),
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error) {
    return respondError(res, error, "Unable to retrieve bookings.");
  }
};

export const getBooking = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "A valid booking ID is required." });
  }
  try {
    const booking = await Booking.findById(req.params.id)
      .populate({
        path: "slotId",
        select: "slotNumber vehicleType parkingLotId",
        populate: { path: "parkingLotId", select: "name address city pricePerHour" },
      })
      .lean();
    if (!booking) return res.status(404).json({ message: "Booking not found." });
    if (
      req.user.role !== "admin" &&
      String(booking.userId) !== String(req.user._id)
    ) {
      return res.status(403).json({ message: "You do not have permission to view this booking." });
    }
    return res.status(200).json({ booking: withEffectiveStatus(booking, new Date()) });
  } catch {
    return res.status(500).json({ message: "Unable to retrieve booking." });
  }
};

export const cancelBooking = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "A valid booking ID is required." });
  }
  try {
    const booking = await cancelReservation({
      bookingId: req.params.id,
      userId: req.user._id,
      isAdmin: req.user.role === "admin",
    });
    return res.status(200).json({ booking });
  } catch (error) {
    return respondError(res, error, "Unable to cancel booking.");
  }
};

export const getAllBookings = async (req, res) => {
  const now = new Date();
  try {
    const { page, limit } = pageParams(req.query);
    const filter = statusFilter(req.query.status, now);
    const [bookings, total] = await Promise.all([
      Booking.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate({ path: "userId", select: "name email" })
        .populate({
          path: "slotId",
          select: "slotNumber vehicleType parkingLotId",
          populate: { path: "parkingLotId", select: "name address city pricePerHour" },
        })
        .lean(),
      Booking.countDocuments(filter),
    ]);
    return res.status(200).json({
      bookings: bookings.map((booking) => withEffectiveStatus(booking, now)),
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error) {
    return respondError(res, error, "Unable to retrieve bookings.");
  }
};

export const getParkingLotAvailability = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "A valid parking lot ID is required." });
  }
  let range;
  try {
    range = parseBookingRange(req.query.startTime, req.query.endTime);
  } catch (error) {
    return respondError(res, error, "Invalid availability request.");
  }

  try {
    const lot = await ParkingLot.findOne({ _id: req.params.id, isActive: true })
      .select("pricePerHour");
    if (!lot) return res.status(404).json({ message: "Active parking lot not found." });

    const slotFilter = { parkingLotId: lot._id, isActive: true };
    if (req.query.vehicleType) slotFilter.vehicleType = req.query.vehicleType;
    const slots = await ParkingSlot.find(slotFilter)
      .select("slotNumber vehicleType");
    const slotIds = slots.map((slot) => slot._id);
    const overlapping = slotIds.length
      ? await Booking.find({
          slotId: { $in: slotIds },
          status: "confirmed",
          startTime: { $lt: range.endTime },
          endTime: { $gt: range.startTime },
        }).select("slotId")
      : [];
    const occupiedIds = new Set(overlapping.map((booking) => String(booking.slotId)));
    const parkingSlots = slots.map((slot) => ({
      id: String(slot._id),
      slotNumber: slot.slotNumber,
      vehicleType: slot.vehicleType,
      isAvailable: !occupiedIds.has(String(slot._id)),
    }));
    const availableSlotCount = parkingSlots.filter((slot) => slot.isAvailable).length;

    return res.status(200).json({
      parkingLotId: String(lot._id),
      pricePerHour: lot.pricePerHour,
      estimatedTotalAmount: calculateParkingCharge(
        lot.pricePerHour,
        range.durationMs,
      ),
      totalMatchingSlots: parkingSlots.length,
      availableSlotCount,
      parkingSlots,
    });
  } catch {
    return res.status(500).json({ message: "Unable to retrieve availability." });
  }
};
