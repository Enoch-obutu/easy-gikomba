
import { prisma } from "../db.js";

// Generate a URL-friendly category slug
function createSlug(name) {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

// GET: Display active categories
export const getCategories = async (req, res) => {
  try {
    const categories = await prisma.category.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" }
    });

    res.status(200).json({
      count: categories.length,
      categories
    });
  } catch (error) {
    console.error("Get categories error:", error);
    res.status(500).json({
      message: "Could not retrieve categories."
    });
  }
};

// POST: Create a category (admin only)
export const createCategory = async (req, res) => {
  try {
    const { name, description, imageUrl } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({
        message: "Category name is required."
      });
    }

    const cleanName = name.trim();
    const slug = createSlug(cleanName);

    const category = await prisma.category.create({
      data: {
        name: cleanName,
        slug,
        description,
        imageUrl
      }
    });

    res.status(201).json({
      message: "Category created successfully.",
      category
    });
  } catch (error) {
    if (error.code === "P2002") {
      return res.status(409).json({
        message: "A category with this name or slug already exists."
      });
    }

    console.error("Create category error:", error);

    res.status(500).json({
      message: "Could not create category."
    });
  }
};
