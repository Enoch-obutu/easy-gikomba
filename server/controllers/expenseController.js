
import { prisma } from "../db.js";

const allowedCategories = [
  "TRANSPORT",
  "RENT",
  "UTILITIES",
  "PACKAGING",
  "SALARIES",
  "MARKETING",
  "MAINTENANCE",
  "OTHER",
];

// CREATE EXPENSE
export const createExpense = async (req, res) => {
  try {
    const { title, category, description, amount, incurredAt } = req.body;

    if (!title || !category || amount === undefined) {
      return res.status(400).json({
        message: "Title, category and amount are required.",
      });
    }

    const numericAmount = Number(amount);

    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      return res.status(400).json({
        message: "Amount must be greater than zero.",
      });
    }

    const normalizedCategory = String(category).trim().toUpperCase();

    if (!allowedCategories.includes(normalizedCategory)) {
      return res.status(400).json({
        message: "Invalid expense category.",
        allowedCategories,
      });
    }

    const expenseDate = incurredAt ? new Date(incurredAt) : new Date();

    if (Number.isNaN(expenseDate.getTime())) {
      return res.status(400).json({
        message: "Invalid expense date.",
      });
    }

    const expense = await prisma.expense.create({
      data: {
        title: String(title).trim(),
        category: normalizedCategory,
        description: description?.trim() || null,
        amount: numericAmount,
        incurredAt: expenseDate,
        recordedById: req.user.id,
      },
      include: {
        recordedBy: {
          select: {
            id: true,
            fullName: true,
          },
        },
      },
    });

    return res.status(201).json({
      message: "Expense recorded successfully.",
      expense,
    });
  } catch (error) {
    console.error("Create expense error:", error);
    return res.status(500).json({
      message: "Failed to record expense.",
    });
  }
};

// GET ALL EXPENSES
export const getExpenses = async (req, res) => {
  try {
    const { startDate, endDate, category } = req.query;

    const where = {};

    if (startDate || endDate) {
      where.incurredAt = {};

      if (startDate) {
        const start = new Date(`${startDate}T00:00:00.000+03:00`);
        if (Number.isNaN(start.getTime())) {
          return res.status(400).json({ message: "Invalid startDate." });
        }
        where.incurredAt.gte = start;
      }

      if (endDate) {
        const end = new Date(`${endDate}T23:59:59.999+03:00`);
        if (Number.isNaN(end.getTime())) {
          return res.status(400).json({ message: "Invalid endDate." });
        }
        where.incurredAt.lte = end;
      }
    }

    if (category) {
      where.category = String(category).trim().toUpperCase();
    }

    const expenses = await prisma.expense.findMany({
      where,
      include: {
        recordedBy: {
          select: {
            id: true,
            fullName: true,
          },
        },
      },
      orderBy: {
        incurredAt: "desc",
      },
    });

    const totalAmount = expenses.reduce(
      (sum, expense) => sum + Number(expense.amount),
      0
    );

    return res.status(200).json({
      count: expenses.length,
      totalAmount: totalAmount.toFixed(2),
      currency: "KES",
      expenses,
    });
  } catch (error) {
    console.error("Get expenses error:", error);
    return res.status(500).json({
      message: "Failed to retrieve expenses.",
    });
  }
};

// GET ONE EXPENSE
export const getExpenseById = async (req, res) => {
  try {
    const expense = await prisma.expense.findUnique({
      where: { id: req.params.expenseId },
      include: {
        recordedBy: {
          select: {
            id: true,
            fullName: true,
          },
        },
      },
    });

    if (!expense) {
      return res.status(404).json({ message: "Expense not found." });
    }

    return res.status(200).json({ expense });
  } catch (error) {
    console.error("Get expense error:", error);
    return res.status(500).json({
      message: "Failed to retrieve expense.",
    });
  }
};

// UPDATE EXPENSE
export const updateExpense = async (req, res) => {
  try {
    const { title, category, description, amount, incurredAt } = req.body;
    const expenseId = req.params.expenseId;

    const existing = await prisma.expense.findUnique({
      where: { id: expenseId },
    });

    if (!existing) {
      return res.status(404).json({ message: "Expense not found." });
    }

    const data = {};

    if (title !== undefined) {
      if (!String(title).trim()) {
        return res.status(400).json({ message: "Title cannot be empty." });
      }
      data.title = String(title).trim();
    }

    if (category !== undefined) {
      const normalized = String(category).trim().toUpperCase();

      if (!allowedCategories.includes(normalized)) {
        return res.status(400).json({
          message: "Invalid expense category.",
          allowedCategories,
        });
      }

      data.category = normalized;
    }

    if (description !== undefined) {
      data.description = description?.trim() || null;
    }

    if (amount !== undefined) {
      const numericAmount = Number(amount);

      if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
        return res.status(400).json({
          message: "Amount must be greater than zero.",
        });
      }

      data.amount = numericAmount;
    }

    if (incurredAt !== undefined) {
      const date = new Date(incurredAt);

      if (Number.isNaN(date.getTime())) {
        return res.status(400).json({
          message: "Invalid expense date.",
        });
      }

      data.incurredAt = date;
    }

    const expense = await prisma.expense.update({
      where: { id: expenseId },
      data,
    });

    return res.status(200).json({
      message: "Expense updated successfully.",
      expense,
    });
  } catch (error) {
    console.error("Update expense error:", error);
    return res.status(500).json({
      message: "Failed to update expense.",
    });
  }
};

// DELETE EXPENSE
export const deleteExpense = async (req, res) => {
  try {
    const expenseId = req.params.expenseId;

    const existing = await prisma.expense.findUnique({
      where: { id: expenseId },
    });

    if (!existing) {
      return res.status(404).json({ message: "Expense not found." });
    }

    await prisma.expense.delete({
      where: { id: expenseId },
    });

    return res.status(200).json({
      message: "Expense deleted successfully.",
    });
  } catch (error) {
    console.error("Delete expense error:", error);
    return res.status(500).json({
      message: "Failed to delete expense.",
    });
  }
};
