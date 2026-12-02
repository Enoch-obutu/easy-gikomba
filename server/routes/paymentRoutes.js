
import express from "express";
import { simulatePayment } from "../controllers/simulationPaymentController.js";
import { authenticateUser } from "../middleware/authMiddleware.js";

const router = express.Router();

// Local demonstration payment
router.post("/simulate", authenticateUser, simulatePayment);

export default router;
