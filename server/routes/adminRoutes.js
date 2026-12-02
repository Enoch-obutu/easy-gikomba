
import express from "express";

import {
  authenticateUser,
  requireAdmin,
} from "../middleware/authMiddleware.js";

import {
  getCustomers,
  getCustomerById,
  updateCustomerStatus,
} from "../controllers/customerController.js";

import {
  getAdminConversations,
  getAdminConversationById,
  replyToCustomer,
  updateConversationStatus,
} from "../controllers/messageController.js";

import {
  getStoreSettings,
  updateStoreSettings,
} from "../controllers/storeSettingsController.js";

const router = express.Router();

// =====================================================
// ADMIN DASHBOARD
// GET /api/admin/dashboard
// =====================================================

router.get(
  "/dashboard",
  authenticateUser,
  requireAdmin,
  (req, res) => {
    res.status(200).json({
      message: "Welcome to the Easy Gikomba Admin Dashboard.",
      admin: {
        id: req.user.id,
        fullName: req.user.fullName,
        email: req.user.email,
        role: req.user.role,
      },
    });
  }
);


// =====================================================
// CUSTOMER MANAGEMENT
// All routes require administrator authentication.
// =====================================================

// Get customer directory, search and statistics
router.get(
  "/customers",
  authenticateUser,
  requireAdmin,
  getCustomers
);

// Get individual customer profile and order history
router.get(
  "/customers/:customerId",
  authenticateUser,
  requireAdmin,
  getCustomerById
);

// Activate or deactivate a customer account
router.patch(
  "/customers/:customerId/status",
  authenticateUser,
  requireAdmin,
  updateCustomerStatus
);

// =====================================================
// CUSTOMER MESSAGES
// =====================================================

router.get(
  "/messages",
  authenticateUser,
  requireAdmin,
  getAdminConversations
);

router.get(
  "/messages/:conversationId",
  authenticateUser,
  requireAdmin,
  getAdminConversationById
);

router.post(
  "/messages/:conversationId/reply",
  authenticateUser,
  requireAdmin,
  replyToCustomer
);

router.patch(
  "/messages/:conversationId/status",
  authenticateUser,
  requireAdmin,
  updateConversationStatus
);

// STORE SETTINGS
router.get(
  "/settings",
  authenticateUser,
  requireAdmin,
  getStoreSettings
);

router.put(
  "/settings",
  authenticateUser,
  requireAdmin,
  updateStoreSettings
);

export default router;
