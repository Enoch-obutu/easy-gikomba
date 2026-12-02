
import express from "express";

import {
  registerUser,
  loginUser
} from "../controllers/authController.js";

import {
  authenticateUser
} from "../middleware/authMiddleware.js";

import {
  updateMyProfile
} from "../controllers/authController.js";

const router = express.Router();

// Customer registration
router.post("/register", registerUser);

// Customer login
router.post("/login", loginUser);

// Get currently authenticated user's profile
router.get("/me", authenticateUser, (req, res) => {
  res.status(200).json({
    message: "User authenticated successfully.",
    user: req.user
  });
});

// Update currently authenticated user's profile
router.patch("/me", authenticateUser, updateMyProfile);

export default router;
