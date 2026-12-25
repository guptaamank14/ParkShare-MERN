import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import mongoose from "mongoose";
import authRoutes from "./routes/authRoutes.js";
import parkingLotRoutes from "./routes/parkingLotRoutes.js";
import parkingSlotRoutes from "./routes/parkingSlotRoutes.js";
import bookingRoutes from "./routes/bookingRoutes.js";

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: process.env.CLIENT_URL,
  }),
);
app.use(express.json());
app.use("/api/auth", authRoutes);
app.use("/api/parking-lots", parkingLotRoutes);
app.use("/api/parking-slots", parkingSlotRoutes);
app.use("/api/bookings", bookingRoutes);

if (process.env.NODE_ENV === "development") {
  app.use(morgan("dev"));
}

app.get("/", (req, res) => {
  res.json({ message: "Welcome to the ParkShare API" });
});

app.get("/api/health", (req, res) => {
  const databaseConnected = mongoose.connection.readyState === 1;

  res.status(databaseConnected ? 200 : 503).json({
    status: databaseConnected ? "ok" : "error",
    server: "running",
    database: databaseConnected ? "connected" : "disconnected",
  });
});

export default app;