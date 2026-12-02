
import { prisma } from "../db.js";

// Generate URL-friendly product slugs
function createSlug(name) {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

// Validate an optional product image URL
function validateImageUrl(imageUrl) {
  if (imageUrl === undefined || imageUrl === null || imageUrl === "") {
    return null;
  }

  if (typeof imageUrl !== "string") {
    throw new Error("Invalid product image URL.");
  }

  try {
    const parsedUrl = new URL(imageUrl);

    if (!["https:", "http:"].includes(parsedUrl.protocol)) {
      throw new Error();
    }

    return imageUrl;
  } catch {
    throw new Error("Please provide a valid product image URL.");
  }
}

// ADMIN: Create a product
export const createProduct = async (req, res) => {
  try {
    const {
      name,
      description,
      price,
      condition,
      categoryId,
      isFeatured,
      imageUrl,
    } = req.body;

    if (
      !name?.trim() ||
      !description?.trim() ||
      price === undefined ||
      !categoryId
    ) {
      return res.status(400).json({
        message: "Name, description, price and category are required.",
      });
    }

    const productPrice = Number(price);

    if (!Number.isFinite(productPrice) || productPrice <= 0) {
      return res.status(400).json({
        message: "Price must be a valid positive number.",
      });
    }

    if (condition && !["NEW", "GOOD", "FAIR"].includes(condition)) {
      return res.status(400).json({
        message: "Invalid product condition.",
      });
    }

    const category = await prisma.category.findUnique({
      where: { id: categoryId },
    });

    if (!category || !category.isActive) {
      return res.status(400).json({
        message: "Please select a valid active category.",
      });
    }

    let validatedImageUrl;

    try {
      validatedImageUrl = validateImageUrl(imageUrl);
    } catch (error) {
      return res.status(400).json({ message: error.message });
    }

    const product = await prisma.product.create({
      data: {
        name: name.trim(),
        slug: `${createSlug(name)}-${Date.now()}`,
        description: description.trim(),
        price: productPrice,
        condition: condition || "GOOD",
        categoryId,
        isFeatured: isFeatured === true,
        status: "ACTIVE",

        ...(validatedImageUrl && {
          images: {
            create: {
              imageUrl: validatedImageUrl,
              altText: name.trim(),
              sortOrder: 0,
            },
          },
        }),
      },
      include: {
        category: true,
        images: true,
        variants: true,
      },
    });

    return res.status(201).json({
      message: "Product created successfully.",
      product,
    });
  } catch (error) {
    console.error("Create product error:", error);

    return res.status(500).json({
      message: "Could not create product.",
    });
  }
};

// PUBLIC: Get active products only
export const getProducts = async (req, res) => {
  try {
    const products = await prisma.product.findMany({
      where: { status: "ACTIVE" },
      include: {
        category: true,
        images: {
          orderBy: { sortOrder: "asc" },
        },
        variants: true,
      },
      orderBy: { createdAt: "desc" },
    });

    return res.status(200).json({
      count: products.length,
      products,
    });
  } catch (error) {
    console.error("Get products error:", error);

    return res.status(500).json({
      message: "Could not retrieve products.",
    });
  }
};

// ADMIN: Get all products, including archived and draft products
export const getAdminProducts = async (req, res) => {
  try {
    const { search, categoryId, status } = req.query;

    const where = {};

    if (search?.trim()) {
      where.OR = [
        { name: { contains: search.trim(), mode: "insensitive" } },
        { description: { contains: search.trim(), mode: "insensitive" } },
      ];
    }

    if (categoryId) {
      where.categoryId = categoryId;
    }

    if (status && ["ACTIVE", "DRAFT", "ARCHIVED"].includes(status)) {
      where.status = status;
    }

    const products = await prisma.product.findMany({
      where,
      include: {
        category: true,
        images: {
          orderBy: { sortOrder: "asc" },
        },
        variants: true,
      },
      orderBy: { createdAt: "desc" },
    });

    return res.status(200).json({
      count: products.length,
      products,
    });
  } catch (error) {
    console.error("Admin get products error:", error);

    return res.status(500).json({
      message: "Could not retrieve administrator products.",
    });
  }
};

// ADMIN: Update product details or status
export const updateProduct = async (req, res) => {
  try {
    const { productId } = req.params;

    const {
      name,
      description,
      price,
      condition,
      categoryId,
      isFeatured,
      status,
      imageUrl,
    } = req.body;

    const existingProduct = await prisma.product.findUnique({
      where: { id: productId },
    });

    if (!existingProduct) {
      return res.status(404).json({
        message: "Product not found.",
      });
    }

    const data = {};

    if (name !== undefined) {
      if (typeof name !== "string" || !name.trim()) {
        return res.status(400).json({
          message: "Product name cannot be empty.",
        });
      }

      data.name = name.trim();
    }

    if (description !== undefined) {
      if (typeof description !== "string" || !description.trim()) {
        return res.status(400).json({
          message: "Product description cannot be empty.",
        });
      }

      data.description = description.trim();
    }

    if (price !== undefined) {
      const productPrice = Number(price);

      if (!Number.isFinite(productPrice) || productPrice <= 0) {
        return res.status(400).json({
          message: "Price must be a valid positive number.",
        });
      }

      data.price = productPrice;
    }

    if (condition !== undefined) {
      if (!["NEW", "GOOD", "FAIR"].includes(condition)) {
        return res.status(400).json({
          message: "Invalid product condition.",
        });
      }

      data.condition = condition;
    }

    if (categoryId !== undefined) {
      const category = await prisma.category.findUnique({
        where: { id: categoryId },
      });

      if (!category || !category.isActive) {
        return res.status(400).json({
          message: "Please select a valid active category.",
        });
      }

      data.categoryId = categoryId;
    }

    if (isFeatured !== undefined) {
      data.isFeatured = isFeatured === true;
    }

    if (status !== undefined) {
      if (!["ACTIVE", "DRAFT", "ARCHIVED"].includes(status)) {
        return res.status(400).json({
          message: "Invalid product status.",
        });
      }

      data.status = status;
    }

    // Only replace the existing image when a new URL is supplied.
    if (imageUrl !== undefined && imageUrl !== null && imageUrl !== "") {
      let validatedImageUrl;

      try {
        validatedImageUrl = validateImageUrl(imageUrl);
      } catch (error) {
        return res.status(400).json({ message: error.message });
      }

      data.images = {
        deleteMany: {},
        create: {
          imageUrl: validatedImageUrl,
          altText: data.name || existingProduct.name,
          sortOrder: 0,
        },
      };
    }

    const product = await prisma.product.update({
      where: { id: productId },
      data,
      include: {
        category: true,
        images: {
          orderBy: { sortOrder: "asc" },
        },
        variants: true,
      },
    });

    return res.status(200).json({
      message: "Product updated successfully.",
      product,
    });
  } catch (error) {
    console.error("Update product error:", error);

    return res.status(500).json({
      message: "Could not update product.",
    });
  }
};

// ADMIN: Archive a product without deleting its history
export const archiveProduct = async (req, res) => {
  try {
    const { productId } = req.params;

    const existingProduct = await prisma.product.findUnique({
      where: { id: productId },
    });

    if (!existingProduct) {
      return res.status(404).json({
        message: "Product not found.",
      });
    }

    const product = await prisma.product.update({
      where: { id: productId },
      data: { status: "ARCHIVED" },
      include: {
        category: true,
        images: {
          orderBy: { sortOrder: "asc" },
        },
        variants: true,
      },
    });

    return res.status(200).json({
      message: "Product archived successfully.",
      product,
    });
  } catch (error) {
    console.error("Archive product error:", error);

    return res.status(500).json({
      message: "Could not archive product.",
    });
  }
};
