
import express from "express";

import {
  createStockReceipt,
  getStockReceipts,
  getStockReceiptById,
} from "../controllers/stockReceiptController.js";

import {
  authenticateUser,
  requireAdmin,
} from "../middleware/authMiddleware.js";

const router = express.Router();

// All stock receipt operations require an authenticated admin.
router.use(authenticateUser, requireAdmin);

router.post("/", createStockReceipt);
router.get("/", getStockReceipts);
router.get("/:receiptId", getStockReceiptById);

export default router;
