
import { prisma } from "../db.js";

// Validate acquisition cost
function isValidCost(value) {
  return (
    value !== undefined &&
    value !== null &&
    value !== "" &&
    Number.isFinite(Number(value)) &&
    Number(value) >= 0
  );
}

// ADMIN: Create a product variant
export const createVariant = async (req, res) => {
  try {
    const { productId } = req.params;

    const {
      sku,
      size,
      color,
      priceOverride,
      costPrice,
      stockQuantity
    } = req.body;

    // Validate stock quantity
    if (
      !Number.isInteger(stockQuantity) ||
      stockQuantity < 0
    ) {
      return res.status(400).json({
        message: "Stock quantity must be a non-negative integer."
      });
    }

    // Validate acquisition cost
    if (!isValidCost(costPrice)) {
      return res.status(400).json({
        message: "Cost price must be a valid non-negative number."
      });
    }

    // Check product exists
    const product = await prisma.product.findUnique({
      where: { id: productId }
    });

    if (!product) {
      return res.status(404).json({
        message: "Product not found."
      });
    }

    // Validate selling price override
    if (
      priceOverride !== undefined &&
      priceOverride !== null &&
      priceOverride !== "" &&
      (
        !Number.isFinite(Number(priceOverride)) ||
        Number(priceOverride) <= 0
      )
    ) {
      return res.status(400).json({
        message: "Price override must be a positive number."
      });
    }

    const variant = await prisma.$transaction(async (tx) => {
      const createdVariant = await tx.productVariant.create({
        data: {
          sku: sku?.trim() || null,
          size: size?.trim() || null,
          color: color?.trim() || null,

          priceOverride:
            priceOverride === undefined ||
            priceOverride === null ||
            priceOverride === ""
              ? null
              : Number(priceOverride),

          costPrice: Number(costPrice),

          stockQuantity,
          productId
        }
      });

      // Record initial stock movement
      if (stockQuantity > 0) {
        await tx.inventoryMovement.create({
          data: {
            type: "RESTOCK",
            quantity: stockQuantity,
            note: "Initial stock when variant was created.",
            variantId: createdVariant.id
          }
        });
      }

      return createdVariant;
    });

    return res.status(201).json({
      message: "Product variant created successfully.",
      variant
    });

  } catch (error) {
    if (error.code === "P2002") {
      return res.status(409).json({
        message: "This SKU already exists."
      });
    }

    console.error("Create variant error:", error);

    return res.status(500).json({
      message: "Could not create product variant."
    });
  }
};


// ADMIN: Get all variants belonging to a product
export const getProductVariants = async (req, res) => {
  try {
    const { productId } = req.params;

    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: { id: true }
    });

    if (!product) {
      return res.status(404).json({
        message: "Product not found."
      });
    }

    const variants = await prisma.productVariant.findMany({
      where: { productId },
      orderBy: { createdAt: "desc" },
      include: {
        _count: {
          select: {
            inventoryMovements: true
          }
        }
      }
    });

    return res.status(200).json({
      count: variants.length,
      variants
    });

  } catch (error) {
    console.error("Get product variants error:", error);

    return res.status(500).json({
      message: "Could not retrieve product variants."
    });
  }
};


// ADMIN: Get one variant
export const getVariantById = async (req, res) => {
  try {
    const { variantId } = req.params;

    const variant = await prisma.productVariant.findUnique({
      where: { id: variantId },
      include: {
        product: {
          select: {
            id: true,
            name: true,
            price: true
          }
        }
      }
    });

    if (!variant) {
      return res.status(404).json({
        message: "Product variant not found."
      });
    }

    return res.status(200).json({ variant });

  } catch (error) {
    console.error("Get variant error:", error);

    return res.status(500).json({
      message: "Could not retrieve product variant."
    });
  }
};


// ADMIN: Update variant details (not stock)
export const updateVariant = async (req, res) => {
  try {
    const { variantId } = req.params;

    const {
      sku,
      size,
      color,
      priceOverride,
      costPrice
    } = req.body;

    const existingVariant = await prisma.productVariant.findUnique({
      where: { id: variantId }
    });

    if (!existingVariant) {
      return res.status(404).json({
        message: "Product variant not found."
      });
    }

    // Validate selling price override
    if (
      priceOverride !== undefined &&
      priceOverride !== null &&
      priceOverride !== "" &&
      (
        !Number.isFinite(Number(priceOverride)) ||
        Number(priceOverride) <= 0
      )
    ) {
      return res.status(400).json({
        message: "Price override must be a positive number."
      });
    }

    // Validate acquisition cost when supplied
    if (
      costPrice !== undefined &&
      costPrice !== null &&
      !isValidCost(costPrice)
    ) {
      return res.status(400).json({
        message: "Cost price must be a valid non-negative number."
      });
    }

    const data = {};

    if (sku !== undefined) {
      data.sku = sku?.trim() || null;
    }

    if (size !== undefined) {
      data.size = size?.trim() || null;
    }

    if (color !== undefined) {
      data.color = color?.trim() || null;
    }

    if (priceOverride !== undefined) {
      data.priceOverride =
        priceOverride === null || priceOverride === ""
          ? null
          : Number(priceOverride);
    }

    if (costPrice !== undefined) {
      data.costPrice =
        costPrice === null || costPrice === ""
          ? null
          : Number(costPrice);
    }

    const variant = await prisma.productVariant.update({
      where: { id: variantId },
      data
    });

    return res.status(200).json({
      message: "Product variant updated successfully.",
      variant
    });

  } catch (error) {
    if (error.code === "P2002") {
      return res.status(409).json({
        message: "This SKU already exists."
      });
    }

    console.error("Update variant error:", error);

    return res.status(500).json({
      message: "Could not update product variant."
    });
  }
};
