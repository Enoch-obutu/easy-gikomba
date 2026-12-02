
import express from "express";

import {
  createProduct,
  getProducts,
  getAdminProducts,
  updateProduct,
  archiveProduct,
} from "../controllers/productController.js";

import {
  authenticateUser,
  requireAdmin,
} from "../middleware/authMiddleware.js";

const router = express.Router();

// Public: Browse active products
router.get("/", getProducts);

// Admin: Retrieve all products
router.get(
  "/admin/all",
  authenticateUser,
  requireAdmin,
  getAdminProducts
);

// Admin: Create product
router.post(
  "/",
  authenticateUser,
  requireAdmin,
  createProduct
);

// Admin: Archive product
router.patch(
  "/:productId/archive",
  authenticateUser,
  requireAdmin,
  archiveProduct
);

// Admin: Update product
router.patch(
  "/:productId",
  authenticateUser,
  requireAdmin,
  updateProduct
);

export default router;
