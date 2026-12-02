
import { randomBytes } from "node:crypto";
import { prisma } from "../db.js";

const toCents = (value) => Math.round(Number(value) * 100);
const fromCents = (value) => (value / 100).toFixed(2);

const generateReceiptNumber = () =>
  `POS-${Date.now()}-${randomBytes(3).toString("hex").toUpperCase()}`;

const generateSimulatedMpesaReference = () =>
  `SIM-${Date.now()}-${randomBytes(3).toString("hex").toUpperCase()}`;

// POST /api/pos/sales
// Create a walk-in POS sale.
export const createPosSale = async (req, res) => {
  try {
    const {
      paymentMethod,
      customerName,
      customerPhone,
      mpesaReference,
      amountTendered,
      notes,
      items,
    } = req.body;

    if (!["CASH", "MPESA"].includes(paymentMethod)) {
      return res.status(400).json({
        message: "Payment method must be CASH or MPESA.",
      });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        message: "Add at least one product to the sale.",
      });
    }

    const variantIds = items.map((item) => item.variantId);

    if (
      variantIds.some((id) => typeof id !== "string" || !id.trim()) ||
      new Set(variantIds).size !== variantIds.length
    ) {
      return res.status(400).json({
        message: "Each sale item must have a valid, unique variantId.",
      });
    }

    for (const item of items) {
      if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
        return res.status(400).json({
          message: "Each item quantity must be a positive whole number.",
        });
      }
    }

    if (
      paymentMethod === "CASH" &&
      amountTendered !== undefined &&
      (!Number.isFinite(Number(amountTendered)) ||
        Number(amountTendered) < 0)
    ) {
      return res.status(400).json({
        message: "amountTendered must be a valid non-negative amount.",
      });
    }

    const result = await prisma.$transaction(async (tx) => {
      const variants = await tx.productVariant.findMany({
        where: {
          id: { in: variantIds },
          product: { status: "ACTIVE" },
        },
        include: {
          product: {
            select: {
              id: true,
              name: true,
              price: true,
              status: true,
            },
          },
        },
      });

      if (variants.length !== items.length) {
        throw new Error(
          "One or more variants do not exist or their products are not active."
        );
      }

      const variantsById = new Map(
        variants.map((variant) => [variant.id, variant])
      );

      const saleItems = [];
      let subtotalCents = 0;
      let totalCostCents = 0;
      let allCostsKnown = true;

      for (const item of items) {
        const variant = variantsById.get(item.variantId);

        const unitPrice = Number(
          variant.priceOverride ?? variant.product.price
        );

        const unitPriceCents = toCents(unitPrice);
        const lineTotalCents = unitPriceCents * item.quantity;

        const costPrice =
          variant.costPrice === null
            ? null
            : Number(variant.costPrice);

        const costPriceCents =
          costPrice === null ? null : toCents(costPrice);

        subtotalCents += lineTotalCents;

        if (costPriceCents === null) {
          allCostsKnown = false;
        } else {
          totalCostCents += costPriceCents * item.quantity;
        }

        saleItems.push({
          variant,
          quantity: item.quantity,
          unitPriceCents,
          lineTotalCents,
          costPriceCents,
        });
      }

      const totalAmount = fromCents(subtotalCents);

      if (
        paymentMethod === "CASH" &&
        amountTendered !== undefined &&
        toCents(amountTendered) < subtotalCents
      ) {
        throw new Error("Cash received is less than the sale total.");
      }

      // This is a local demonstration only.
      // No real Safaricom M-Pesa transaction is initiated or verified.
      const finalMpesaReference =
        paymentMethod === "MPESA"
          ? mpesaReference?.trim() || generateSimulatedMpesaReference()
          : null;

      const sale = await tx.posSale.create({
        data: {
          receiptNumber: generateReceiptNumber(),
          paymentMethod,
          subtotal: totalAmount,
          totalAmount,
          customerName: customerName?.trim() || null,
          customerPhone: customerPhone?.trim() || null,
          mpesaReference: finalMpesaReference,
          notes:
            paymentMethod === "MPESA"
              ? [notes?.trim(), "SIMULATED M-PESA PAYMENT"]
                  .filter(Boolean)
                  .join(" | ")
              : notes?.trim() || null,
          recordedById: req.user.id,
        },
      });

      for (const item of saleItems) {
        // Atomic stock deduction prevents overselling.
        const stockUpdate = await tx.productVariant.updateMany({
          where: {
            id: item.variant.id,
            stockQuantity: { gte: item.quantity },
          },
          data: {
            stockQuantity: { decrement: item.quantity },
          },
        });

        if (stockUpdate.count !== 1) {
          throw new Error(
            `Insufficient stock for ${item.variant.product.name}.`
          );
        }

        await tx.posSaleItem.create({
          data: {
            productName: item.variant.product.name,
            sku: item.variant.sku,
            size: item.variant.size,
            color: item.variant.color,
            quantity: item.quantity,
            unitPrice: fromCents(item.unitPriceCents),
            lineTotal: fromCents(item.lineTotalCents),
            costPrice:
              item.costPriceCents === null
                ? null
                : fromCents(item.costPriceCents),
            saleId: sale.id,
            variantId: item.variant.id,
          },
        });

        await tx.inventoryMovement.create({
          data: {
            type: "POS_SALE",
            quantity: item.quantity,
            note: `POS sale ${sale.receiptNumber}`,
            variantId: item.variant.id,
            posSaleId: sale.id,
          },
        });
      }

      const completedSale = await tx.posSale.findUnique({
        where: { id: sale.id },
        include: {
          items: true,
          recordedBy: {
            select: {
              id: true,
              fullName: true,
            },
          },
        },
      });

      return {
        sale: completedSale,
        subtotalCents,
        totalCostCents,
        allCostsKnown,
      };
    });

    const cashReceivedCents =
      paymentMethod === "CASH" && amountTendered !== undefined
        ? toCents(amountTendered)
        : result.subtotalCents;

    const grossProfitCents = result.allCostsKnown
      ? result.subtotalCents - result.totalCostCents
      : null;

    return res.status(201).json({
      message: "POS sale completed successfully.",
      sale: result.sale,
      accounting: {
        currency: "KES",
        salesRevenue: fromCents(result.subtotalCents),
        costOfGoodsSold: result.allCostsKnown
          ? fromCents(result.totalCostCents)
          : null,
        grossProfitOrLoss:
          grossProfitCents === null
            ? null
            : fromCents(grossProfitCents),
        profitCalculationComplete: result.allCostsKnown,
      },
      cash: paymentMethod === "CASH"
        ? {
            amountReceived: fromCents(cashReceivedCents),
            change: fromCents(
              cashReceivedCents - result.subtotalCents
            ),
          }
        : null,
      paymentSimulation:
        paymentMethod === "MPESA"
          ? "DEMO ONLY - no real M-Pesa payment was processed."
          : null,
    });
  } catch (error) {
    console.error("Create POS sale error:", error);

    const message = error.message || "Could not complete POS sale.";

    return res.status(400).json({ message });
  }
};

// GET /api/pos/sales
// Retrieve recent POS sales.
export const getPosSales = async (req, res) => {
  try {
    const sales = await prisma.posSale.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        items: true,
        recordedBy: {
          select: {
            id: true,
            fullName: true,
          },
        },
      },
    });

    return res.status(200).json({
      count: sales.length,
      sales,
    });
  } catch (error) {
    console.error("Get POS sales error:", error);

    return res.status(500).json({
      message: "Could not retrieve POS sales.",
    });
  }
};

// GET /api/pos/sales/:saleId
// Retrieve one POS sale by ID.
export const getPosSaleById = async (req, res) => {
  try {
    const sale = await prisma.posSale.findUnique({
      where: { id: req.params.saleId },
      include: {
        items: true,
        recordedBy: {
          select: {
            id: true,
            fullName: true,
          },
        },
      },
    });

    if (!sale) {
      return res.status(404).json({
        message: "POS sale not found.",
      });
    }

    return res.status(200).json({ sale });
  } catch (error) {
    console.error("Get POS sale error:", error);

    return res.status(500).json({
      message: "Could not retrieve POS sale.",
    });
  }
};

// PATCH /api/pos/sales/:saleId/void
// Void a completed POS sale and restore its inventory.
export const voidPosSale = async (req, res) => {
  try {
    const { saleId } = req.params;
    const reason = req.body?.reason?.trim();

    if (!reason) {
      return res.status(400).json({
        message: "Please provide a reason for voiding this sale.",
      });
    }

    const result = await prisma.$transaction(async (tx) => {
      const sale = await tx.posSale.findUnique({
        where: { id: saleId },
        include: { items: true },
      });

      if (!sale) {
        throw new Error("POS sale not found.");
      }

      if (sale.status !== "COMPLETED") {
        throw new Error("Only completed sales can be voided.");
      }

      // Guard against duplicate void requests.
      const updateResult = await tx.posSale.updateMany({
        where: {
          id: saleId,
          status: "COMPLETED",
        },
        data: {
          status: "VOIDED",
          notes: [sale.notes, `VOID REASON: ${reason}`]
            .filter(Boolean)
            .join(" | "),
        },
      });

      if (updateResult.count !== 1) {
        throw new Error(
          "This sale has already been voided or changed."
        );
      }

      for (const item of sale.items) {
        if (!item.variantId) {
          throw new Error(
            `Cannot restore stock for ${item.productName}: variant is missing.`
          );
        }

        await tx.productVariant.update({
          where: { id: item.variantId },
          data: {
            stockQuantity: {
              increment: item.quantity,
            },
          },
        });

        await tx.inventoryMovement.create({
          data: {
            type: "RETURN",
            quantity: item.quantity,
            note: `Voided POS receipt ${sale.receiptNumber}. Reason: ${reason}`,
            variantId: item.variantId,
            posSaleId: sale.id,
          },
        });
      }

      return tx.posSale.findUnique({
        where: { id: saleId },
        include: {
          items: true,
          recordedBy: {
            select: {
              id: true,
              fullName: true,
            },
          },
        },
      });
    });

    return res.status(200).json({
      message: "POS sale voided and inventory restored successfully.",
      sale: result,
    });
  } catch (error) {
    console.error("Void POS sale error:", error);

    const message = error.message || "Could not void POS sale.";

    const statusCode =
      message === "POS sale not found." ? 404 : 400;

    return res.status(statusCode).json({ message });
  }
};
