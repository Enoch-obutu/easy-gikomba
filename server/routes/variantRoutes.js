
import express from "express";

import {
  createVariant,
  getProductVariants,
  getVariantById,
  updateVariant
} from "../controllers/variantController.js";

import {
  authenticateUser,
  requireAdmin
} from "../middleware/authMiddleware.js";

const router = express.Router();

// All variant management operations require administrator access.
router.use(authenticateUser, requireAdmin);

// Create a variant for a product
router.post("/:productId/variants", createVariant);

// Get all variants belonging to a product
router.get("/:productId/variants", getProductVariants);

// Get an individual variant
router.get("/variants/:variantId", getVariantById);

// Update variant details (stock is managed separately)
router.patch("/variants/:variantId", updateVariant);

export default router;
