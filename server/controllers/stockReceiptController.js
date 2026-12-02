
import { randomBytes } from "node:crypto";
import { prisma } from "../db.js";

const toCents = (value) => Math.round(Number(value) * 100);

const money = (cents) => (cents / 100).toFixed(2);

const generateReceiptNumber = () =>
  `SR-${Date.now()}-${randomBytes(3).toString("hex").toUpperCase()}`;

// POST /api/stock-receipts
// Record a supplier delivery and increase stock.
export const createStockReceipt = async (req, res) => {
  try {
    const { supplierName, reference, notes, items } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        message: "At least one stock receipt item is required.",
      });
    }

    // Require one line per variant to keep cost calculations unambiguous.
    const variantIds = items.map((item) => item.variantId);

    if (
      variantIds.some((id) => typeof id !== "string" || !id.trim()) ||
      new Set(variantIds).size !== variantIds.length
    ) {
      return res.status(400).json({
        message: "Each item must have a valid, unique variantId.",
      });
    }

    for (const item of items) {
      if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
        return res.status(400).json({
          message: "Each quantity must be a positive whole number.",
        });
      }

      if (
        item.unitCost === undefined ||
        item.unitCost === null ||
        !Number.isFinite(Number(item.unitCost)) ||
        Number(item.unitCost) <= 0
      ) {
        return res.status(400).json({
          message: "Each unitCost must be a positive number.",
        });
      }

      if (toCents(item.unitCost) <= 0) {
        return res.status(400).json({
          message: "Each unitCost must be at least 0.01.",
        });
      }
    }

    const totalCostCents = items.reduce(
      (total, item) =>
        total + item.quantity * toCents(item.unitCost),
      0
    );

    const receipt = await prisma.$transaction(async (tx) => {
      const variants = await tx.productVariant.findMany({
        where: { id: { in: variantIds } },
        include: {
          product: {
            select: { name: true },
          },
        },
      });

      if (variants.length !== items.length) {
        throw new Error("One or more product variants could not be found.");
      }

      const variantsById = new Map(
        variants.map((variant) => [variant.id, variant])
      );

      const createdReceipt = await tx.stockReceipt.create({
        data: {
          receiptNumber: generateReceiptNumber(),
          supplierName: supplierName?.trim() || null,
          reference: reference?.trim() || null,
          notes: notes?.trim() || null,
          totalCost: money(totalCostCents),
          recordedById: req.user.id,
        },
      });

      for (const item of items) {
        const variant = variantsById.get(item.variantId);
        const receivedQuantity = item.quantity;
        const unitCostCents = toCents(item.unitCost);
        const oldQuantity = variant.stockQuantity;

        // If old stock has an unknown cost, do not invent one.
        // Its cost remains unknown until a proper opening valuation is recorded.
        let newCostPrice = variant.costPrice;

        if (oldQuantity === 0 || variant.costPrice !== null) {
          const oldCostCents =
            variant.costPrice === null
              ? 0
              : toCents(variant.costPrice);

          const newAverageCostCents = Math.round(
            (oldQuantity * oldCostCents +
              receivedQuantity * unitCostCents) /
              (oldQuantity + receivedQuantity)
          );

          newCostPrice = money(newAverageCostCents);
        }

        const lineTotalCents = receivedQuantity * unitCostCents;

        await tx.stockReceiptItem.create({
          data: {
            quantity: receivedQuantity,
            unitCost: money(unitCostCents),
            lineTotal: money(lineTotalCents),
            stockReceiptId: createdReceipt.id,
            variantId: variant.id,
          },
        });

        await tx.productVariant.update({
          where: { id: variant.id },
          data: {
            stockQuantity: {
              increment: receivedQuantity,
            },
            costPrice: newCostPrice,
          },
        });

        await tx.inventoryMovement.create({
          data: {
            type: "RESTOCK",
            quantity: receivedQuantity,
            note: `Stock receipt ${createdReceipt.receiptNumber}`,
            variantId: variant.id,
            stockReceiptId: createdReceipt.id,
          },
        });
      }

      return tx.stockReceipt.findUnique({
        where: { id: createdReceipt.id },
        include: {
          items: {
            include: {
              variant: {
                include: {
                  product: {
                    select: { id: true, name: true },
                  },
                },
              },
            },
          },
          recordedBy: {
            select: { id: true, fullName: true, email: true },
          },
        },
      });
    });

    return res.status(201).json({
      message: "Stock received and inventory updated successfully.",
      receipt,
    });
  } catch (error) {
    console.error("Create stock receipt error:", error);

    return res.status(400).json({
      message: error.message || "Could not record stock receipt.",
    });
  }
};

// GET /api/stock-receipts
// List stock receipts, newest first.
export const getStockReceipts = async (req, res) => {
  try {
    const receipts = await prisma.stockReceipt.findMany({
      orderBy: { receivedAt: "desc" },
      include: {
        items: {
          include: {
            variant: {
              include: {
                product: {
                  select: { id: true, name: true },
                },
              },
            },
          },
        },
        recordedBy: {
          select: { id: true, fullName: true },
        },
      },
    });

    return res.status(200).json({
      count: receipts.length,
      receipts,
    });
  } catch (error) {
    console.error("Get stock receipts error:", error);

    return res.status(500).json({
      message: "Could not retrieve stock receipts.",
    });
  }
};

// GET /api/stock-receipts/:receiptId
// Retrieve one receipt and its line items.
export const getStockReceiptById = async (req, res) => {
  try {
    const { receiptId } = req.params;

    const receipt = await prisma.stockReceipt.findUnique({
      where: { id: receiptId },
      include: {
        items: {
          include: {
            variant: {
              include: {
                product: {
                  select: { id: true, name: true },
                },
              },
            },
          },
        },
        recordedBy: {
          select: { id: true, fullName: true, email: true },
        },
      },
    });

    if (!receipt) {
      return res.status(404).json({
        message: "Stock receipt not found.",
      });
    }

    return res.status(200).json({ receipt });
  } catch (error) {
    console.error("Get stock receipt error:", error);

    return res.status(500).json({
      message: "Could not retrieve stock receipt.",
    });
  }
};
