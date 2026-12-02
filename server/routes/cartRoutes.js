
import express from "express";

import {
  addToCart,
  getCart,
  updateCartItem,
  removeCartItem
} from "../controllers/cartController.js";

import {
  authenticateUser
} from "../middleware/authMiddleware.js";

const router = express.Router();

// Retrieve customer's cart
router.get(
  "/",
  authenticateUser,
  getCart
);

// Add product to cart
router.post(
  "/",
  authenticateUser,
  addToCart
);

// Update cart item quantity
router.patch(
  "/:itemId",
  authenticateUser,
  updateCartItem
);

// Remove cart item
router.delete(
  "/:itemId",
  authenticateUser,
  removeCartItem
);

export default router;
