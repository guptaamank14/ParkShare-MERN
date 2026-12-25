import Booking from "../models/Booking.js";
import mongoose from "mongoose";
import ParkingLot from "../models/ParkingLot.js";
import ParkingSlot from "../models/ParkingSlot.js";
import {
  acquireLotBookingLock,
  BookingConflictError,
  BookingNotFoundError,
} from "../services/bookingService.js";

const isValidationError = (error) =>
  error?.name === "ValidationError" || error?.name === "CastError";

export const createParkingLot = async (req, res) => {
  try {
    const lot = await ParkingLot.create({
      name: req.body.name,
      address: req.body.address,
      city: req.body.city,
      pricePerHour: req.body.pricePerHour,
      description: req.body.description,
    });
    return res.status(201).json({ parkingLot: lot });
  } catch (error) {
    return res
      .status(isValidationError(error) ? 400 : 500)
      .json({ message: isValidationError(error) ? "Invalid parking lot data." : "Unable to create parking lot." });
  }
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const listParkingLots = async (req, res) => {
  const page = Number(req.query.page ?? 1);
  const limit = Number(req.query.limit ?? 10);
  const minPrice = req.query.minPrice === undefined ? undefined : Number(req.query.minPrice);
  const maxPrice = req.query.maxPrice === undefined ? undefined : Number(req.query.maxPrice);

  if (
    !Number.isInteger(page) ||
    page < 1 ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    !Number.isFinite(minPrice ?? 0) ||
    !Number.isFinite(maxPrice ?? 0) ||
    (minPrice !== undefined && minPrice < 0) ||
    (maxPrice !== undefined && maxPrice < 0) ||
    (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice)
  ) {
    return res.status(400).json({ message: "Invalid filter or pagination values." });
  }

  const match = { isActive: true };
  if (req.query.city) {
    match.city = { $regex: `^${escapeRegex(req.query.city.trim())}$`, $options: "i" };
  }
  if (req.query.search) {
    match.name = { $regex: escapeRegex(req.query.search.trim()), $options: "i" };
  }
  if (minPrice !== undefined || maxPrice !== undefined) {
    match.pricePerHour = {};
    if (minPrice !== undefined) match.pricePerHour.$gte = minPrice;
    if (maxPrice !== undefined) match.pricePerHour.$lte = maxPrice;
  }

  const sortOrder = req.query.order === "desc" ? -1 : 1;
  const sort = req.query.sort === "price" ? { pricePerHour: sortOrder, _id: 1 } : { _id: 1 };
  const safeLimit = Math.min(limit, 50);

  try {
    const [result] = await ParkingLot.aggregate([
      { $match: match },
      {
        $facet: {
          lots: [
            { $sort: sort },
            { $skip: (page - 1) * safeLimit },
            { $limit: safeLimit },
            {
              $lookup: {
                from: "parkingslots",
                let: { lotId: "$_id" },
                pipeline: [
                  { $match: { $expr: { $and: [{ $eq: ["$parkingLotId", "$$lotId"] }, { $eq: ["$isActive", true] }] } } },
                  { $count: "count" },
                ],
                as: "activeSlotCounts",
              },
            },
            {
              $addFields: {
                activeSlotCount: {
                  $ifNull: [{ $arrayElemAt: ["$activeSlotCounts.count", 0] }, 0],
                },
              },
            },
            { $project: { activeSlotCounts: 0 } },
          ],
          total: [{ $count: "count" }],
        },
      },
    ]);
    const total = result?.total?.[0]?.count ?? 0;
    return res.status(200).json({
      parkingLots: result?.lots ?? [],
      pagination: {
        page,
        limit: safeLimit,
        total,
        pages: Math.ceil(total / safeLimit),
      },
    });
  } catch {
    return res.status(500).json({ message: "Unable to retrieve parking lots." });
  }
};

export const getParkingLot = async (req, res) => {
  try {
    const lot = await ParkingLot.findOne({ _id: req.params.id, isActive: true });
    if (!lot) return res.status(404).json({ message: "Parking lot not found." });

    return res.status(200).json({ parkingLot: lot });
  } catch {
    return res.status(500).json({ message: "Unable to retrieve parking lot." });
  }
};

export const updateParkingLot = async (req, res) => {
  const updates = {};
  for (const field of ["name", "address", "city", "pricePerHour", "description"]) {
    if (req.body[field] !== undefined) updates[field] = req.body[field];
  }

  try {
    const lot = await ParkingLot.findOneAndUpdate(
      { _id: req.params.id, isActive: true },
      { $set: updates },
      { new: true, runValidators: true },
    );
    if (!lot) return res.status(404).json({ message: "Parking lot not found." });
    return res.status(200).json({ parkingLot: lot });
  } catch (error) {
    if (isValidationError(error)) {
      return res.status(400).json({ message: "Invalid parking lot data." });
    }
    return res.status(500).json({ message: "Unable to update parking lot." });
  }
};

export const deleteParkingLot = async (req, res) => {
  const session = await mongoose.startSession();
  try {
    let updatedLot;
    await session.withTransaction(async () => {
      const lot = await acquireLotBookingLock(req.params.id, session);

      const slots = await ParkingSlot.find({ parkingLotId: lot._id })
        .select("_id")
        .session(session);
      const slotIds = slots.map((slot) => slot._id);
      if (
        slotIds.length &&
        (await Booking.exists({
        slotId: { $in: slotIds },
        status: "confirmed",
        endTime: { $gt: new Date() },
        }).session(session))
      ) {
        throw new BookingConflictError(
          "Parking lot has current or future confirmed bookings.",
        );
      }

      lot.isActive = false;
      await lot.save({ session });
      updatedLot = lot;
    });
    return res
      .status(200)
      .json({ message: "Parking lot deactivated.", parkingLot: updatedLot });
  } catch (error) {
    if (error instanceof BookingNotFoundError) {
      return res.status(404).json({ message: error.message });
    }
    if (error instanceof BookingConflictError) {
      return res.status(409).json({ message: error.message });
    }
    return res.status(500).json({ message: "Unable to deactivate parking lot." });
  } finally {
    await session.endSession();
  }
};
