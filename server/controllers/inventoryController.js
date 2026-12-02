
import { prisma } from "../db.js";

// ADMIN: Restock a product variant
export const restockVariant = async (req, res) => {
  try {
    const { variantId } = req.params;
    const { quantity, note } = req.body;

    // Validate the quantity
    if (!Number.isInteger(quantity) || quantity <= 0) {
      return res.status(400).json({
        message: "Restock quantity must be a positive integer."
      });
    }

    // Check whether the variant exists
    const variant = await prisma.productVariant.findUnique({
      where: { id: variantId }
    });

    if (!variant) {
      return res.status(404).json({
        message: "Product variant not found."
      });
    }

    // Update stock and record the movement together
    const result = await prisma.$transaction(async (tx) => {
      const updatedVariant = await tx.productVariant.update({
        where: { id: variantId },
        data: {
          stockQuantity: {
            increment: quantity
          }
        }
      });

      const movement = await tx.inventoryMovement.create({
        data: {
          type: "RESTOCK",
          quantity,
          note: note || "Manual stock replenishment.",
          variantId
        }
      });

      return { updatedVariant, movement };
    });

    return res.status(200).json({
      message: "Stock replenished successfully.",
      variant: result.updatedVariant,
      movement: result.movement
    });

  } catch (error) {
    console.error("Restock error:", error);

    return res.status(500).json({
      message: "Could not replenish stock."
    });
  }
};

// ADMIN: Adjust stock after a physical stock count
export const adjustStock = async (req, res) => {
  try {
    const { variantId } = req.params;
    const { newStockQuantity, note } = req.body;

    if (
      !Number.isInteger(newStockQuantity) ||
      newStockQuantity < 0
    ) {
      return res.status(400).json({
        message: "New stock quantity must be a non-negative integer."
      });
    }

    if (!note || !note.trim()) {
      return res.status(400).json({
        message: "An adjustment reason is required."
      });
    }

    const result = await prisma.$transaction(async (tx) => {
      const variant = await tx.productVariant.findUnique({
        where: { id: variantId }
      });

      if (!variant) {
        return null;
      }

      const difference =
        newStockQuantity - variant.stockQuantity;

      if (difference === 0) {
        return { unchanged: true, variant };
      }

      const updatedVariant = await tx.productVariant.update({
        where: { id: variantId },
        data: { stockQuantity: newStockQuantity }
      });

      const movement = await tx.inventoryMovement.create({
        data: {
          type: "ADJUSTMENT",
          quantity: Math.abs(difference),
          note: `${note.trim()} (change: ${difference > 0 ? "+" : ""}${difference})`,
          variantId
        }
      });

      return { updatedVariant, movement };
    });

    if (!result) {
      return res.status(404).json({
        message: "Product variant not found."
      });
    }

    if (result.unchanged) {
      return res.status(200).json({
        message: "Stock is already at the specified quantity.",
        variant: result.variant
      });
    }

    return res.status(200).json({
      message: "Stock adjusted successfully.",
      variant: result.updatedVariant,
      movement: result.movement
    });

  } catch (error) {
    console.error("Adjust stock error:", error);

    return res.status(500).json({
      message: "Could not adjust stock."
    });
  }
};

 // ADMIN: View inventory movement history
export const getInventoryHistory = async (req, res) => {
  try {
    const { variantId } = req.params;

    const variant = await prisma.productVariant.findUnique({
      where: { id: variantId },
      include: {
        product: {
          select: {
            name: true,
            slug: true
          }
        }
      }
    });

    if (!variant) {
      return res.status(404).json({
        message: "Product variant not found."
      });
    }

    const movements = await prisma.inventoryMovement.findMany({
      where: { variantId },
      orderBy: { createdAt: "desc" }
    });

    return res.status(200).json({
      product: variant.product.name,
      sku: variant.sku,
      currentStock: variant.stockQuantity,
      movementCount: movements.length,
      movements
    });

  } catch (error) {
    console.error("Inventory history error:", error);

    return res.status(500).json({
      message: "Could not retrieve inventory history."
    });
  }
};
