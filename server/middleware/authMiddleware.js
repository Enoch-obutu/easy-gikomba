
import jwt from "jsonwebtoken";
import { prisma } from "../db.js";

// Verify that a user is logged in
export const authenticateUser = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        message: "Authentication required."
      });
    }

    const token = authHeader.split(" ")[1];

    const secret = process.env.JWT_SECRET;

    if (!secret) {
      throw new Error("JWT_SECRET is not configured.");
    }

    // Verify the token
    const decoded = jwt.verify(token, secret);

    // Find the current user in the database
    const user = await prisma.user.findUnique({
      where: { id: decoded.id },
      
      select: {
  id: true,
  fullName: true,
  email: true,
  phone: true,
  role: true,
  isActive: true
}
    });

    if (!user || !user.isActive) {
      return res.status(401).json({
        message: "Account not found or inactive."
      });
    }

    // Attach authenticated user to request
    req.user = user;

    next();

  } catch (error) {
    if (
      error.name === "JsonWebTokenError" ||
      error.name === "TokenExpiredError"
    ) {
      return res.status(401).json({
        message: "Invalid or expired token."
      });
    }

    console.error("Authentication error:", error);

    return res.status(500).json({
      message: "Authentication failed."
    });
  }
};


// Allow administrators only
export const requireAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== "ADMIN") {
    return res.status(403).json({
      message: "Administrator access required."
    });
  }

  next();
};
