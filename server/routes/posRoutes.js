
import express from "express";

import {
  createPosSale,
  getPosSales,
  getPosSaleById,
} from "../controllers/posController.js";

import {
  authenticateUser,
  requireAdmin,
} from "../middleware/authMiddleware.js";

import {
  voidPosSale,
} from "../controllers/posController.js";

const router = express.Router();

// Every POS operation is restricted to authenticated admins.
router.use(authenticateUser, requireAdmin);

router.post("/sales", createPosSale);
router.get("/sales", getPosSales);
router.get("/sales/:saleId", getPosSaleById);
router.patch("/sales/:saleId/void", voidPosSale);

export default router;
