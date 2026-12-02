
import express from "express";

import {
  getSalesReport,
  getInventoryReport,
} from "../controllers/reportController.js";

import {
  authenticateUser,
  requireAdmin,
} from "../middleware/authMiddleware.js";

const router = express.Router();

// All reports are restricted to administrators.
router.use(authenticateUser, requireAdmin);

// Sales reports: daily, weekly, monthly and custom.
router.get("/sales", getSalesReport);

// Inventory and stock reports.
router.get("/inventory", getInventoryReport);

export default router;
