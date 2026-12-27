import jwt from "jsonwebtoken";
import { config } from "../config.js";

export function signToken(user) {
  return jwt.sign(
    {
      sub: String(user._id),
      email: String(user.email).toLowerCase(),
      name: user.firstName || user.name || "",
      userType: user.userType,
    },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn }
  );
}

export function protect(req, res, next) {
  try {
    const authHeader = req.headers.authorization || "";
    if (!authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ message: "Not authorized. Please login." });
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return res.status(401).json({ message: "Not authorized. Please login." });
    }

    const decoded = jwt.verify(token, config.jwtSecret);
    if (!decoded || !decoded.email || !["trekker", "organizer"].includes(decoded.userType)) {
      return res.status(401).json({ message: "Invalid session. Please login again." });
    }

    req.user = {
      id: decoded.sub ? String(decoded.sub) : "",
      email: String(decoded.email).trim().toLowerCase(),
      name: decoded.name || "",
      userType: decoded.userType,
    };
    return next();
  } catch (err) {
    const expired = err?.name === "TokenExpiredError";
    return res.status(401).json({
      message: expired ? "Session expired. Please login again." : "Invalid or expired token. Please login again.",
    });
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.userType)) {
      return res.status(403).json({ message: "You do not have permission to perform this action." });
    }
    return next();
  };
}
