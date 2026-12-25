import { rateLimit } from "express-rate-limit";

const windowMs = 15 * 60 * 1000;

const createLimiter = (limit, message, options = {}) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message },
    ...options,
  });

export const createAuthRateLimiters = () => ({
  loginRateLimiter: createLimiter(
    5,
    "Too many failed login attempts. Please try again in 15 minutes.",
    { skipSuccessfulRequests: true },
  ),
  registrationRateLimiter: createLimiter(
    10,
    "Too many registration attempts. Please try again in 15 minutes.",
  ),
});

const { loginRateLimiter, registrationRateLimiter } =
  createAuthRateLimiters();

export { loginRateLimiter, registrationRateLimiter };
