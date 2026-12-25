import { Router } from "express";
import {
  deleteParkingSlot,
  updateParkingSlot,
} from "../controllers/parkingSlotController.js";
import { authorizeRoles, protect } from "../middleware/authMiddleware.js";
import validateRequest from "../middleware/validateRequest.js";
import { objectIdParam, parkingSlotBody } from "./parkingValidators.js";

const router = Router();

router.patch(
  "/:id",
  protect,
  authorizeRoles("admin"),
  objectIdParam(),
  ...parkingSlotBody(true),
  validateRequest,
  updateParkingSlot,
);
router.delete(
  "/:id",
  protect,
  authorizeRoles("admin"),
  objectIdParam(),
  validateRequest,
  deleteParkingSlot,
);

export default router;
