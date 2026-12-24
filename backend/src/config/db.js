import mongoose from "mongoose";

export const connectDB = async () => {
  const mongoUri = process.env.MONGO_URI;

  if (!mongoUri) {
    throw new Error("MONGO_URI is not configured");
  }

  try {
    await mongoose.connect(mongoUri);
    console.log("MongoDB connected");
    return mongoose.connection;
  } catch {
    console.error("MongoDB connection failed");
    throw new Error("MongoDB connection failed");
  }
};

export default connectDB;