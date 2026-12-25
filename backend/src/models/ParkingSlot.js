import mongoose from "mongoose";

const parkingSlotSchema = new mongoose.Schema(
  {
    parkingLotId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ParkingLot",
      required: [true, "Parking lot reference is required."],
    },
    slotNumber: {
      type: String,
      required: [true, "Slot number is required."],
      trim: true,
      uppercase: true,
    },
    vehicleType: {
      type: String,
      required: [true, "Vehicle type is required."],
      enum: {
        values: ["car", "bike", "suv"],
        message: "Vehicle type must be car, bike, or suv.",
      },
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

parkingSlotSchema.index({ parkingLotId: 1, slotNumber: 1 }, { unique: true });

export default mongoose.model("ParkingSlot", parkingSlotSchema);
