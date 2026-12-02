
import express from "express";

import {
  authenticateUser,
  requireAdmin
} from "../middleware/authMiddleware.js";

import {
  restockVariant,
  adjustStock,
  getInventoryHistory
} from "../controllers/inventoryController.js";

const router = express.Router();

// Admin: Restock a product variant
router.post(
  "/:variantId/restock",
  authenticateUser,
  requireAdmin,
  restockVariant
);

// Admin: Adjust stock after physical counting
router.patch(
  "/:variantId/adjust",
  authenticateUser,
  requireAdmin,
  adjustStock
);

// Admin: View inventory movement history
router.get(
  "/:variantId/history",
  authenticateUser,
  requireAdmin,
  getInventoryHistory
);

export default router;
