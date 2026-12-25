import mongoose from "mongoose";

const parkingLotSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Parking lot name is required."],
      trim: true,
    },
    address: {
      type: String,
      required: [true, "Parking lot address is required."],
      trim: true,
    },
    city: {
      type: String,
      required: [true, "City is required."],
      trim: true,
    },
    pricePerHour: {
      type: Number,
      required: [true, "Price per hour is required."],
      min: [0, "Price per hour cannot be negative."],
    },
    description: {
      type: String,
      trim: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    bookingVersion: {
      type: Number,
      default: 0,
      select: false,
    },
  },
  { timestamps: true },
);

export default mongoose.model("ParkingLot", parkingLotSchema);
