
import express from "express";

import {
  createOrder,
  getMyOrders,
  getMyOrderById,
  getAllOrders,
  updateOrderStatus,
  confirmCashPayment,
  cancelMyOrder
} from "../controllers/orderController.js";

import {
  authenticateUser,
  requireAdmin
} from "../middleware/authMiddleware.js";

const router = express.Router();

// ADMIN ROUTES FIRST
router.get(
  "/admin",
  authenticateUser,
  requireAdmin,
  getAllOrders
);

router.patch(
  "/admin/:orderId/status",
  authenticateUser,
  requireAdmin,
  updateOrderStatus
);

router.patch(
  "/admin/:orderId/confirm-cash",
  authenticateUser,
  requireAdmin,
  confirmCashPayment
);

// CUSTOMER ROUTES
router.post("/", authenticateUser, createOrder);
router.get("/", authenticateUser, getMyOrders);

router.patch(
  "/:orderId/cancel",
  authenticateUser,
  cancelMyOrder
);

router.get(
  "/:orderId",
  authenticateUser,
  getMyOrderById
);

export default router;
