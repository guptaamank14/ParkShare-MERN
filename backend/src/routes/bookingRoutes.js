import { Router } from "express";
import {
  cancelBooking,
  createBooking,
  getAllBookings,
  getBooking,
  getMyBookings,
} from "../controllers/bookingController.js";
import { authorizeRoles, protect } from "../middleware/authMiddleware.js";
import validateRequest from "../middleware/validateRequest.js";
import {
  bookingCreateBody,
  bookingIdParam,
  bookingListQuery,
} from "./bookingValidators.js";

const router = Router();

router.get(
  "/me",
  protect,
  ...bookingListQuery,
  validateRequest,
  getMyBookings,
);
router.get(
  "/",
  protect,
  authorizeRoles("admin"),
  ...bookingListQuery,
  validateRequest,
  getAllBookings,
);
router.post(
  "/",
  protect,
  ...bookingCreateBody,
  validateRequest,
  createBooking,
);
router.get("/:id", protect, bookingIdParam, validateRequest, getBooking);
router.patch(
  "/:id/cancel",
  protect,
  bookingIdParam,
  validateRequest,
  cancelBooking,
);

export default router;
