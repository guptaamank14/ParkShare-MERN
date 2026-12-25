import jwt from "jsonwebtoken";
import User from "../models/User.js";

export const protect = async (req, res, next) => {
  const authorization = req.get("Authorization");
  const match = authorization?.match(/^Bearer\s+(\S+)$/i);

  if (!match || !process.env.JWT_SECRET) {
    return res.status(401).json({ message: "Authentication required." });
  }

  try {
    const payload = jwt.verify(match[1], process.env.JWT_SECRET, {
      algorithms: ["HS256"],
    });

    if (!payload || typeof payload !== "object" || !payload.userId) {
      return res.status(401).json({ message: "Invalid or expired token." });
    }

    const user = await User.findById(payload.userId);
    if (!user) {
      return res.status(401).json({ message: "Invalid or expired token." });
    }

    req.user = user;
    return next();
  } catch {
    return res.status(401).json({ message: "Invalid or expired token." });
  }
};

export const authorizeRoles =
  (...roles) =>
  (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: "Insufficient permissions." });
    }
    return next();
  };
