import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import ParkingLot from "../models/ParkingLot.js";
import ParkingSlot from "../models/ParkingSlot.js";

const lots = [
  {
    name: "LPU Block 34 Parking",
    address: "Block 34, Lovely Professional University, Grand Trunk Road",
    city: "Phagwara",
    pricePerHour: 30,
    description: "Convenient visitor parking near Block 34 and the central campus walkway.",
    slotCount: 12,
  },
  {
    name: "UniMall Parking",
    address: "UniMall, Lovely Professional University, Grand Trunk Road",
    city: "Phagwara",
    pricePerHour: 35,
    description: "Dedicated parking for shoppers and visitors to the university mall.",
    slotCount: 16,
  },
  {
    name: "Model Town Parking",
    address: "Model Town Market Road, near Guru Amar Das Chowk",
    city: "Jalandhar",
    pricePerHour: 50,
    description: "Convenient off-street parking close to Model Town shops and restaurants.",
    slotCount: 20,
  },
  {
    name: "PPR Mall Parking",
    address: "PPR Mall Road, Urban Estate Phase II",
    city: "Jalandhar",
    pricePerHour: 60,
    description: "Visitor parking serving PPR Mall and nearby businesses.",
    slotCount: 24,
  },
  {
    name: "City Centre Parking",
    address: "Feroze Gandhi Market Road, near City Centre",
    city: "Ludhiana",
    pricePerHour: 45,
    description: "Central parking for visitors to nearby offices, shops, and restaurants.",
    slotCount: 16,
  },
  {
    name: "Railway Station Parking",
    address: "Station Road, near Jalandhar City Railway Station",
    city: "Jalandhar",
    pricePerHour: 25,
    description: "Convenient short-stay parking for railway station passengers and visitors.",
    slotCount: 20,
  },
];

const isDryRun = process.argv.includes("--dry-run");
const distributionFor = (slotCount) => ({
  car: Math.floor(slotCount * 0.5),
  bike: Math.floor(slotCount * 0.25),
  suv: Math.floor(slotCount * 0.25),
});

const createSlotDefinitions = (slotCount) => {
  const distribution = distributionFor(slotCount);
  return [
    ...Array.from({ length: distribution.car }, (_, index) => ({
      slotNumber: `A${index + 1}`,
      vehicleType: "car",
    })),
    ...Array.from({ length: distribution.bike }, (_, index) => ({
      slotNumber: `B${index + 1}`,
      vehicleType: "bike",
    })),
    ...Array.from({ length: distribution.suv }, (_, index) => ({
      slotNumber: `C${index + 1}`,
      vehicleType: "suv",
    })),
  ];
};

const report = { lotsCreated: 0, lotsSkipped: 0, slotsCreated: 0, slotsSkipped: 0, plannedCreates: 0 };

const seed = async () => {
  for (const lotData of lots) {
    const existingLot = await ParkingLot.findOne({ name: lotData.name, city: lotData.city });
    const slotDefinitions = createSlotDefinitions(lotData.slotCount);
    let lot = existingLot;

    if (existingLot) {
      report.lotsSkipped += 1;
    } else if (isDryRun) {
      report.plannedCreates += 1;
    } else {
      [lot] = await ParkingLot.create([{
        name: lotData.name,
        address: lotData.address,
        city: lotData.city,
        pricePerHour: lotData.pricePerHour,
        description: lotData.description,
      }]);
      report.lotsCreated += 1;
    }

    if (!lot) {
      report.plannedCreates += slotDefinitions.length;
      continue;
    }

    for (const slotData of slotDefinitions) {
      const existingSlot = await ParkingSlot.findOne({
        parkingLotId: lot._id,
        slotNumber: slotData.slotNumber,
      });
      if (existingSlot) {
        report.slotsSkipped += 1;
      } else if (isDryRun) {
        report.plannedCreates += 1;
      } else {
        await ParkingSlot.create({ ...slotData, parkingLotId: lot._id });
        report.slotsCreated += 1;
      }
    }
  }
};

const main = async () => {
  if (process.env.NODE_ENV === "production") {
    console.error("Parking demo seeding is disabled in production.");
    process.exitCode = 1;
    return;
  }

  let connected = false;
  try {
    await connectDB();
    connected = true;
    await seed();
    console.log(isDryRun ? "Parking seed preview complete." : "Parking seed complete.");
    console.log(`Lots: ${report.lotsCreated} created, ${report.lotsSkipped} skipped.`);
    console.log(`Slots: ${report.slotsCreated} created, ${report.slotsSkipped} skipped.`);
    if (isDryRun) console.log(`${report.plannedCreates} records would be created; no database writes were made.`);
  } catch {
    console.error("Parking seed failed. Check the database configuration and retry.");
    process.exitCode = 1;
  } finally {
    if (connected) await mongoose.connection.close();
  }
};

await main();
