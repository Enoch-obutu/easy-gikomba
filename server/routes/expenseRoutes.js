
import express from "express";

import {
  createExpense,
  getExpenses,
  getExpenseById,
  updateExpense,
  deleteExpense,
} from "../controllers/expenseController.js";

import {
  authenticateUser,
  requireAdmin,
} from "../middleware/authMiddleware.js";

const router = express.Router();

// All expense operations require an authenticated admin.
router.use(authenticateUser, requireAdmin);

router.post("/", createExpense);
router.get("/", getExpenses);
router.get("/:expenseId", getExpenseById);
router.patch("/:expenseId", updateExpense);
router.delete("/:expenseId", deleteExpense);

export default router;
