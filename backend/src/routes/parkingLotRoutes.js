import { Router } from "express";
import {
  createParkingLot,
  deleteParkingLot,
  getParkingLot,
  listParkingLots,
  updateParkingLot,
} from "../controllers/parkingLotController.js";
import { getParkingLotAvailability } from "../controllers/bookingController.js";
import {
  createParkingSlot,
  listParkingSlots,
} from "../controllers/parkingSlotController.js";
import { authorizeRoles, protect } from "../middleware/authMiddleware.js";
import validateRequest from "../middleware/validateRequest.js";
import {
  listingQuery,
  objectIdParam,
  parkingLotBody,
  parkingSlotBody,
  vehicleTypeQuery,
} from "./parkingValidators.js";
import { availabilityQuery as bookingAvailabilityQuery } from "./bookingValidators.js";

const router = Router();

router.post(
  "/",
  protect,
  authorizeRoles("admin"),
  ...parkingLotBody(),
  validateRequest,
  createParkingLot,
);
router.get("/", ...listingQuery, validateRequest, listParkingLots);
router.get(
  "/:id/availability",
  objectIdParam(),
  ...bookingAvailabilityQuery,
  validateRequest,
  getParkingLotAvailability,
);
router.get("/:id", objectIdParam(), validateRequest, getParkingLot);
router.patch(
  "/:id",
  protect,
  authorizeRoles("admin"),
  objectIdParam(),
  ...parkingLotBody(true),
  validateRequest,
  updateParkingLot,
);
router.delete("/:id", protect, authorizeRoles("admin"), objectIdParam(), validateRequest, deleteParkingLot);
router.post(
  "/:id/slots",
  protect,
  authorizeRoles("admin"),
  objectIdParam(),
  ...parkingSlotBody(),
  validateRequest,
  createParkingSlot,
);
router.get(
  "/:id/slots",
  objectIdParam(),
  vehicleTypeQuery,
  validateRequest,
  listParkingSlots,
);

export default router;
