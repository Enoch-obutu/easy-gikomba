
import { prisma } from "../db.js";

const TIME_ZONE = "Africa/Nairobi";
const NAIROBI_OFFSET_MS = 3 * 60 * 60 * 1000;

const toCents = (value) => Math.round(Number(value) * 100);

const money = (cents) => (cents / 100).toFixed(2);

const getNairobiDate = (date = new Date()) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);

const addDays = (dateString, days) => {
  const [year, month, day] = dateString.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));

  return [
    date.getUTCFullYear(),
    String(date.getUTCMonth() + 1).padStart(2, "0"),
    String(date.getUTCDate()).padStart(2, "0"),
  ].join("-");
};

// Convert a Nairobi calendar date into its UTC instant.
// Nairobi uses UTC+3 and does not observe daylight saving time.
const nairobiDateToUtc = (dateString) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
    throw new Error("Dates must use YYYY-MM-DD format.");
  }

  const [year, month, day] = dateString.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new Error(`Invalid date: ${dateString}`);
  }

  return new Date(date.getTime() - NAIROBI_OFFSET_MS);
};

const getReportRange = (query) => {
  const { period = "daily", date, startDate, endDate } = query;

  let start;
  let end;

  if (period === "custom") {
    if (!startDate || !endDate) {
      throw new Error(
        "Custom reports require both startDate and endDate."
      );
    }

    start = startDate;
    end = endDate;
  } else {
    const selectedDate = date || getNairobiDate();

    if (!["daily", "weekly", "monthly"].includes(period)) {
      throw new Error(
        "Period must be daily, weekly, monthly or custom."
      );
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(selectedDate)) {
      throw new Error("date must use YYYY-MM-DD format.");
    }

    const [year, month, day] = selectedDate
      .split("-")
      .map(Number);

    const selected = new Date(Date.UTC(year, month - 1, day));

    if (
      selected.getUTCFullYear() !== year ||
      selected.getUTCMonth() !== month - 1 ||
      selected.getUTCDate() !== day
    ) {
      throw new Error("Invalid report date.");
    }

    if (period === "daily") {
      start = selectedDate;
      end = selectedDate;
    }

    if (period === "weekly") {
      // Monday is the first day of the week.
      const dayOfWeek = selected.getUTCDay();
      const daysSinceMonday = (dayOfWeek + 6) % 7;

      start = addDays(selectedDate, -daysSinceMonday);
      end = addDays(start, 6);
    }

    if (period === "monthly") {
      start = `${year}-${String(month).padStart(2, "0")}-01`;

      const lastDay = new Date(
        Date.UTC(year, month, 0)
      ).getUTCDate();

      end = `${year}-${String(month).padStart(2, "0")}-${lastDay}`;
    }
  }

  const startDateTime = nairobiDateToUtc(start);
  const endDateTime = nairobiDateToUtc(addDays(end, 1));

  if (startDateTime >= endDateTime) {
    throw new Error("Invalid reporting date range.");
  }

  return {
    startDate: start,
    endDate: end,
    startDateTime,
    endDateTime,
  };
};

// GET /api/reports/sales
export const getSalesReport = async (req, res) => {
  try {
    const range = getReportRange(req.query);

    const dateFilter = {
      gte: range.startDateTime,
      lt: range.endDateTime,
    };

    const [posSales, onlineOrders, expenses] = await Promise.all([
      prisma.posSale.findMany({
        where: {
          status: "COMPLETED",
          createdAt: dateFilter,
        },
        include: {
          items: true,
        },
      }),

      prisma.order.findMany({
        where: {
          paymentStatus: "SUCCESS",
          status: { not: "CANCELLED" },
          createdAt: dateFilter,
        },
        include: {
          items: true,
          payments: {
            where: { status: "SUCCESS" },
            orderBy: { createdAt: "desc" },
          },
        },
      }),

      prisma.expense.findMany({
        where: {
          incurredAt: dateFilter,
        },
        orderBy: { incurredAt: "desc" },
      }),
    ]);

    let posRevenueCents = 0;
    let onlineRevenueCents = 0;
    let posCostCents = 0;
    let onlineCostCents = 0;

    let missingCostItems = 0;
    let totalUnitsSold = 0;

    const paymentTotals = {
      CASH: 0,
      MPESA: 0,
      CARD: 0,
      UNKNOWN: 0,
    };

    const productTotals = new Map();

    const addProductItem = (item, channel) => {
      const quantity = item.quantity;
      const lineRevenueCents = toCents(item.lineTotal);

      totalUnitsSold += quantity;

      const key = `${item.productName}::${item.sku || ""}`;

      if (!productTotals.has(key)) {
        productTotals.set(key, {
          productName: item.productName,
          sku: item.sku,
          quantitySold: 0,
          revenueCents: 0,
          costCents: 0,
          costComplete: true,
          channels: {
            POS: 0,
            ONLINE: 0,
          },
        });
      }

      const product = productTotals.get(key);

      product.quantitySold += quantity;
      product.revenueCents += lineRevenueCents;
      product.channels[channel] += quantity;

      if (item.costPrice === null) {
        product.costComplete = false;
        missingCostItems += 1;
      } else {
        product.costCents +=
          toCents(item.costPrice) * quantity;
      }
    };

    for (const sale of posSales) {
      posRevenueCents += toCents(sale.totalAmount);

      paymentTotals[sale.paymentMethod] +=
        toCents(sale.totalAmount);

      for (const item of sale.items) {
        if (item.costPrice === null) {
          // Missing costs are handled separately below.
        } else {
          posCostCents +=
            toCents(item.costPrice) * item.quantity;
        }

        addProductItem(item, "POS");
      }
    }

    for (const order of onlineOrders) {
      onlineRevenueCents += toCents(order.totalAmount);

      const successfulPayment = order.payments[0];
      const method = successfulPayment?.method || "UNKNOWN";

      paymentTotals[method] += toCents(order.totalAmount);

      for (const item of order.items) {
        if (item.costPrice !== null) {
          onlineCostCents +=
            toCents(item.costPrice) * item.quantity;
        }

        addProductItem(item, "ONLINE");
      }
    }

    const salesRevenueCents =
      posRevenueCents + onlineRevenueCents;

    const allSaleItems = [
      ...posSales.flatMap((sale) => sale.items),
      ...onlineOrders.flatMap((order) => order.items),
    ];

    const costComplete = allSaleItems.every(
      (item) => item.costPrice !== null
    );

    const costOfGoodsSoldCents =
      posCostCents + onlineCostCents;

    const grossProfitCents = costComplete
      ? salesRevenueCents - costOfGoodsSoldCents
      : null;

    const totalExpensesCents = expenses.reduce(
      (total, expense) => total + toCents(expense.amount),
      0
    );

    const netProfitCents =
      grossProfitCents === null
        ? null
        : grossProfitCents - totalExpensesCents;

    const expenseCategories = {};

    for (const expense of expenses) {
      expenseCategories[expense.category] =
        (expenseCategories[expense.category] || 0) +
        toCents(expense.amount);
    }

    const topProducts = [...productTotals.values()]
      .sort((a, b) => b.quantitySold - a.quantitySold)
      .slice(0, 10)
      .map((product) => ({
        productName: product.productName,
        sku: product.sku,
        quantitySold: product.quantitySold,
        revenue: money(product.revenueCents),
        costOfGoodsSold: product.costComplete
          ? money(product.costCents)
          : null,
        grossProfitOrLoss: product.costComplete
          ? money(
              product.revenueCents - product.costCents
            )
          : null,
        profitCalculationComplete: product.costComplete,
        channels: product.channels,
      }));

    return res.status(200).json({
      report: {
        period: req.query.period || "daily",
        timezone: TIME_ZONE,
        currency: "KES",
        startDate: range.startDate,
        endDate: range.endDate,
      },

      summary: {
        totalSales: posSales.length + onlineOrders.length,
        posSalesCount: posSales.length,
        onlineOrdersCount: onlineOrders.length,
        totalUnitsSold,

        salesRevenue: money(salesRevenueCents),
        posRevenue: money(posRevenueCents),
        onlineRevenue: money(onlineRevenueCents),

        costOfGoodsSold: costComplete
          ? money(costOfGoodsSoldCents)
          : null,

        grossProfitOrLoss:
          grossProfitCents === null
            ? null
            : money(grossProfitCents),

        totalExpenses: money(totalExpensesCents),

        netProfitOrLoss:
          netProfitCents === null
            ? null
            : money(netProfitCents),

        profitCalculationComplete: costComplete,
        itemsWithUnknownCost: missingCostItems,
      },

      paymentBreakdown: {
        CASH: money(paymentTotals.CASH),
        MPESA: money(paymentTotals.MPESA),
        CARD: money(paymentTotals.CARD),
        UNKNOWN: money(paymentTotals.UNKNOWN),
      },

      expenseBreakdown: Object.entries(expenseCategories).map(
        ([category, amount]) => ({
          category,
          amount: money(amount),
        })
      ),

      topProducts,
    });
  } catch (error) {
    console.error("Sales report error:", error);

    return res.status(400).json({
      message: error.message || "Could not generate sales report.",
    });
  }
};

// GET /api/reports/inventory
export const getInventoryReport = async (req, res) => {
  try {
    const range = getReportRange(req.query);

    const lowStockThreshold = Number(req.query.lowStockThreshold ?? 5);

    if (
      !Number.isInteger(lowStockThreshold) ||
      lowStockThreshold < 0 ||
      lowStockThreshold > 100000
    ) {
      return res.status(400).json({
        message: "lowStockThreshold must be a whole number between 0 and 100000.",
      });
    }

    const dateFilter = {
      gte: range.startDateTime,
      lt: range.endDateTime,
    };

    const variants = await prisma.productVariant.findMany({
      include: {
        product: {
          include: {
            category: true,
          },
        },
        inventoryMovements: {
          where: {
            createdAt: dateFilter,
          },
          orderBy: {
            createdAt: "desc",
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    let totalStockUnits = 0;
    let knownStockValueCents = 0;
    let unknownCostUnits = 0;

    let receivedUnits = 0;
    let posUnitsSold = 0;
    let onlineUnitsSold = 0;
    let returnedUnits = 0;
    let damagedUnits = 0;
    let adjustedUnits = 0;

    let restockMovementCount = 0;
    let salesMovementCount = 0;
    let returnMovementCount = 0;

    const lowStockVariants = [];
    const outOfStockVariants = [];
    const stockByCategory = new Map();

    const variantRows = variants.map((variant) => {
      const stock = variant.stockQuantity;
      const cost = variant.costPrice === null
        ? null
        : toCents(variant.costPrice);

      totalStockUnits += stock;

      if (cost === null) {
        unknownCostUnits += stock;
      } else {
        knownStockValueCents += stock * cost;
      }

      const categoryName = variant.product.category.name;

      if (!stockByCategory.has(categoryName)) {
        stockByCategory.set(categoryName, {
          category: categoryName,
          variantCount: 0,
          stockUnits: 0,
          knownStockValueCents: 0,
          unknownCostUnits: 0,
        });
      }

      const category = stockByCategory.get(categoryName);
      category.variantCount += 1;
      category.stockUnits += stock;

      if (cost === null) {
        category.unknownCostUnits += stock;
      } else {
        category.knownStockValueCents += stock * cost;
      }

      for (const movement of variant.inventoryMovements) {
        switch (movement.type) {
          case "RESTOCK":
            receivedUnits += movement.quantity;
            restockMovementCount += 1;
            break;

          case "POS_SALE":
            posUnitsSold += movement.quantity;
            salesMovementCount += 1;
            break;

          case "ONLINE_SALE":
            onlineUnitsSold += movement.quantity;
            salesMovementCount += 1;
            break;

          case "RETURN":
            returnedUnits += movement.quantity;
            returnMovementCount += 1;
            break;

          case "DAMAGE":
            damagedUnits += movement.quantity;
            break;

          case "ADJUSTMENT":
            adjustedUnits += movement.quantity;
            break;

          default:
            break;
        }
      }

      const row = {
        variantId: variant.id,
        productName: variant.product.name,
        category: categoryName,
        sku: variant.sku,
        size: variant.size,
        color: variant.color,
        currentStock: stock,
        lowStock: stock > 0 && stock <= lowStockThreshold,
        outOfStock: stock <= 0,
        costPrice: cost === null ? null : money(cost),
        stockValue:
          cost === null ? null : money(stock * cost),
        costCalculationComplete: cost !== null,
      };

      if (row.lowStock) {
        lowStockVariants.push(row);
      }

      if (row.outOfStock) {
        outOfStockVariants.push(row);
      }

      return row;
    });

    const stockValuationComplete = unknownCostUnits === 0;

    return res.status(200).json({
      report: {
        period: req.query.period || "daily",
        timezone: TIME_ZONE,
        currency: "KES",
        startDate: range.startDate,
        endDate: range.endDate,
        lowStockThreshold,
        inventoryPosition: "Current stock as of report generation time",
      },

      summary: {
        totalVariants: variants.length,
        totalStockUnits,
        receivedUnits,
        posUnitsSold,
        onlineUnitsSold,
        totalUnitsSold: posUnitsSold + onlineUnitsSold,
        returnedUnits,
        damagedUnits,
        adjustedUnits,

        lowStockVariantsCount: lowStockVariants.length,
        outOfStockVariantsCount: outOfStockVariants.length,

        knownStockValue: money(knownStockValueCents),
        unknownCostUnits,
        stockValuationComplete,
        totalStockValue: stockValuationComplete
          ? money(knownStockValueCents)
          : null,
      },

      movementSummary: {
        restockMovementCount,
        salesMovementCount,
        returnMovementCount,
      },

      stockByCategory: [...stockByCategory.values()].map((category) => ({
        category: category.category,
        variantCount: category.variantCount,
        stockUnits: category.stockUnits,
        knownStockValue: money(category.knownStockValueCents),
        unknownCostUnits: category.unknownCostUnits,
        valuationComplete: category.unknownCostUnits === 0,
        totalStockValue: category.unknownCostUnits === 0
          ? money(category.knownStockValueCents)
          : null,
      })),

      lowStockVariants,
      outOfStockVariants,
      variants: variantRows,
    });
  } catch (error) {
    console.error("Inventory report error:", error);

    return res.status(400).json({
      message: error.message || "Could not generate inventory report.",
    });
  }
};
