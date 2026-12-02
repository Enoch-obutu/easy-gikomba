
import express from "express";

import {
  getCategories,
  createCategory
} from "../controllers/categoryController.js";

import {
  authenticateUser,
  requireAdmin
} from "../middleware/authMiddleware.js";

const router = express.Router();

// Public route: Customers can view categories
router.get("/", getCategories);

// Protected route: Only administrators can create categories
router.post("/", authenticateUser, requireAdmin, createCategory);

export default router;
