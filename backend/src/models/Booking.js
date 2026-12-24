import mongoose from "mongoose";

const bookingSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "User reference is required."],
    },
    slotId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ParkingSlot",
      required: [true, "Parking slot reference is required."],
    },
    vehicleNumber: {
      type: String,
      required: [true, "Vehicle number is required."],
      trim: true,
      uppercase: true,
    },
    startTime: {
      type: Date,
      required: [true, "Booking start time is required."],
    },
    endTime: {
      type: Date,
      required: [true, "Booking end time is required."],
      validate: {
        validator(value) {
          return !this.startTime || value > this.startTime;
        },
        message: "Booking end time must be later than start time.",
      },
    },
    totalAmount: {
      type: Number,
      required: [true, "Total amount is required."],
      min: [0, "Total amount cannot be negative."],
    },
    status: {
      type: String,
      enum: {
        values: ["confirmed", "cancelled", "completed"],
        message: "Status must be confirmed, cancelled, or completed.",
      },
      default: "confirmed",
    },
  },
  { timestamps: true },
);

bookingSchema.index({ userId:  1, startTime: -1 });
bookingSchema.index({ slotId: 1, startTime: 1, endTime: 1 });
bookingSchema.index({ status: 1, startTime: 1 });

export default mongoose.model("Booking", bookingSchema);
