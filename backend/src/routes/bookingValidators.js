import { body, param, query } from "express-validator";

const timezoneIso = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/i;

export const bookingIdParam = param("id")
  .isMongoId()
  .withMessage("A valid booking ID is required.");

export const bookingCreateBody = [
  body("slotId").exists().isMongoId().withMessage("A valid slot ID is required."),
  body("vehicleNumber")
    .exists()
    .isString()
    .withMessage("Vehicle number is required.")
    .bail()
    .trim()
    .toUpperCase()
    .matches(/^[A-Z]{2}\d{2}[A-Z]{1,2}\d{4}$/)
    .withMessage("Vehicle number must be a valid registration number."),
  body("startTime")
    .exists()
    .matches(timezoneIso)
    .withMessage("Start time must be an ISO 8601 timestamp with timezone.")
    .bail()
    .custom((value) => Number.isFinite(new Date(value).getTime()))
    .withMessage("Start time must be valid."),
  body("endTime")
    .exists()
    .matches(timezoneIso)
    .withMessage("End time must be an ISO 8601 timestamp with timezone.")
    .bail()
    .custom((value) => Number.isFinite(new Date(value).getTime()))
    .withMessage("End time must be valid."),
];

export const bookingListQuery = [
  query("page").optional().isInt({ min: 1 }).withMessage("Page must be a positive integer."),
  query("limit").optional().isInt({ min: 1 }).withMessage("Limit must be a positive integer."),
  query("status")
    .optional()
    .isIn(["confirmed", "cancelled", "completed", "all"])
    .withMessage("Invalid booking status."),
];

export const availabilityQuery = [
  query("startTime")
    .exists()
    .matches(timezoneIso)
    .withMessage("Start time must be an ISO 8601 timestamp with timezone.")
    .bail()
    .custom((value) => Number.isFinite(new Date(value).getTime()))
    .withMessage("Start time must be valid."),
  query("endTime")
    .exists()
    .matches(timezoneIso)
    .withMessage("End time must be an ISO 8601 timestamp with timezone.")
    .bail()
    .custom((value) => Number.isFinite(new Date(value).getTime()))
    .withMessage("End time must be valid."),
  query("vehicleType")
    .optional()
    .isIn(["car", "bike", "suv"])
    .withMessage("Vehicle type must be car, bike, or suv."),
];
