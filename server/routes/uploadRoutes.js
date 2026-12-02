
import express from "express";
import multer from "multer";

import {
  authenticateUser,
  requireAdmin,
} from "../middleware/authMiddleware.js";

import { uploadProductImage } from "../controllers/uploadController.js";

const router = express.Router();

const allowedMimeTypes = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
  },
  fileFilter: (req, file, callback) => {
    if (!allowedMimeTypes.includes(file.mimetype)) {
      return callback(
        new Error("Only JPG, PNG and WEBP images are allowed.")
      );
    }

    callback(null, true);
  },
});

router.post(
  "/product-image",
  authenticateUser,
  requireAdmin,
  (req, res, next) => {
    upload.single("image")(req, res, (error) => {
      if (error instanceof multer.MulterError) {
        const message =
          error.code === "LIMIT_FILE_SIZE"
            ? "Image must not exceed 5 MB."
            : "Image upload limit exceeded.";

        return res.status(400).json({ message });
      }

      if (error) {
        return res.status(400).json({
          message: error.message || "Invalid image file.",
        });
      }

      next();
    });
  },
  uploadProductImage
);

export default router;
