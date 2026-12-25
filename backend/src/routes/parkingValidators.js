import { body, param, query } from "express-validator";

const requiredOrOptional = (field, partial, message) => {
  const chain = body(field);
  if (partial) return chain.optional({ nullable: true });
  return chain.notEmpty().withMessage(message).bail();
};

export const objectIdParam = (name = "id") =>
  param(name).isMongoId().withMessage("A valid ID is required.");

export const parkingLotBody = (partial = false) => [
  requiredOrOptional("name", partial, "Name is required.")
    .isString()
    .withMessage("Name must be text.")
    .bail()
    .trim()
    .isLength({ min: 2, max: 120 })
    .withMessage("Name must be between 2 and 120 characters."),
  requiredOrOptional("address", partial, "Address is required.")
    .isString()
    .withMessage("Address must be text.")
    .bail()
    .trim()
    .notEmpty()
    .withMessage("Address is required."),
  requiredOrOptional("city", partial, "City is required.")
    .isString()
    .withMessage("City must be text.")
    .bail()
    .trim()
    .notEmpty()
    .withMessage("City is required."),
  requiredOrOptional("pricePerHour", partial, "Hourly price is required.")
    .isFloat({ min: 0 })
    .withMessage("Hourly price must be a non-negative number.")
    .toFloat(),
  body("description")
    .optional()
    .isString()
    .withMessage("Description must be text.")
    .trim(),
];

export const parkingSlotBody = (partial = false) => [
  requiredOrOptional("slotNumber", partial, "Slot number is required.")
    .isString()
    .withMessage("Slot number must be text.")
    .bail()
    .trim()
    .notEmpty()
    .withMessage("Slot number is required.")
    .toUpperCase(),
  requiredOrOptional("vehicleType", partial, "Vehicle type is required.")
    .isIn(["car", "bike", "suv"])
    .withMessage("Vehicle type must be car, bike, or suv."),
];

export const listingQuery = [
  query("page").optional().isInt({ min: 1 }).withMessage("Page must be a positive integer."),
  query("limit").optional().isInt({ min: 1 }).withMessage("Limit must be a positive integer."),
  query("minPrice").optional().isFloat({ min: 0 }).withMessage("Minimum price must be non-negative."),
  query("maxPrice").optional().isFloat({ min: 0 }).withMessage("Maximum price must be non-negative."),
  query("sort").optional().isIn(["price"]).withMessage("Sort must be price."),
  query("order").optional().isIn(["asc", "desc"]).withMessage("Order must be asc or desc."),
];

export const vehicleTypeQuery = query("vehicleType")
  .optional()
  .isIn(["car", "bike", "suv"])
  .withMessage("Vehicle type must be car, bike, or suv.");
