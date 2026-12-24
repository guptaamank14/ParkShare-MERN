import { Router } from "express";
import { body } from "express-validator";
import { getMe, login, register } from "../controllers/authController.js";
import { protect } from "../middleware/authMiddleware.js";
import { createAuthRateLimiters } from "../middleware/rateLimiter.js";
import validateRequest from "../middleware/validateRequest.js";

export const createAuthRouter = ({
  loginRateLimiter,
  registrationRateLimiter,
} = createAuthRateLimiters()) => {
  const router = Router();

  const emailValidation = body("email")
    .exists({ checkFalsy: true })
    .withMessage("Email is required.")
    .bail()
    .trim()
    .isEmail()
    .withMessage("Please provide a valid email address.")
    .bail()
    .normalizeEmail();

  router.post(
    "/register",
    registrationRateLimiter,
    body("name")
      .exists({ checkFalsy: true })
      .withMessage("Name is required.")
      .bail()
      .isString()
      .withMessage("Name must be text.")
      .bail()
      .trim()
      .isLength({ min: 2, max: 60 })
      .withMessage("Name must be between 2 and 60 characters."),
    emailValidation,
    body("password")
      .exists({ checkFalsy: true })
      .withMessage("Password is required.")
      .bail()
      .isString()
      .withMessage("Password must be text.")
      .bail()
      .isLength({ min: 8 })
      .withMessage("Password must be at least 8 characters long.")
      .bail()
      .custom((password) => Buffer.byteLength(password, "utf8") <= 72)
      .withMessage("Password cannot exceed 72 bytes."),
    validateRequest,
    register,
  );

  router.post(
    "/login",
    loginRateLimiter,
    emailValidation,
    body("password")
      .exists({ checkFalsy: true })
      .withMessage("Password is required.")
      .bail()
      .isString()
      .withMessage("Password must be text."),
    validateRequest,
    login,
  );

  router.get("/me", protect, getMe);

  return router;
};

export default createAuthRouter();
