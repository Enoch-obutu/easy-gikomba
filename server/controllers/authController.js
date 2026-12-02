
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { prisma } from "../db.js";

// Generate JWT token
const generateToken = (user) => {
  return jwt.sign(
    {
      id: user.id,
      role: user.role,
    },
    process.env.JWT_SECRET,
    {
      expiresIn: process.env.JWT_EXPIRES_IN || "1d",
    }
  );
};

// REGISTER USER
export const registerUser = async (req, res) => {
  try {
    const { fullName, email, password } = req.body;

    // Validate required fields
    if (!fullName || !email || !password) {
      return res.status(400).json({
        message: "Full name, email and password are required.",
      });
    }

    if (
      typeof fullName !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string"
    ) {
      return res.status(400).json({
        message: "Invalid input data.",
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        message: "Password must be at least 8 characters long.",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(normalizedEmail)) {
      return res.status(400).json({
        message: "Please provide a valid email address.",
      });
    }

    // Check whether email already exists
    const existingUser = await prisma.user.findUnique({
      where: {
        email: normalizedEmail,
      },
    });

    if (existingUser) {
      return res.status(409).json({
        message: "An account with this email already exists.",
      });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 12);

    // Create customer account
    const user = await prisma.user.create({
      data: {
        fullName: fullName.trim(),
        email: normalizedEmail,
        passwordHash: hashedPassword,
        role: "CUSTOMER",
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
    });

    const token = generateToken(user);

    return res.status(201).json({
      message: "Account created successfully.",
      token,
      user,
    });

  } catch (error) {
    console.error("Registration error:", error);

    return res.status(500).json({
      message: "An error occurred during registration.",
    });
  }
};

// LOGIN USER
export const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        message: "Email and password are required.",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    // Find user
    const user = await prisma.user.findUnique({
      where: {
        email: normalizedEmail,
      },
    });

    if (!user) {
      return res.status(401).json({
        message: "Invalid email or password.",
      });
    }

    // Check account status
    if (!user.isActive) {
      return res.status(403).json({
        message: "Your account has been deactivated.",
      });
    }

    // Verify password
    const passwordMatches = await bcrypt.compare(
      password,
      user.passwordHash
    );

    if (!passwordMatches) {
      return res.status(401).json({
        message: "Invalid email or password.",
      });
    }

    const token = generateToken(user);

    // Return user without password hash
    const safeUser = {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
      isActive: user.isActive,
    };

    return res.status(200).json({
      message: "Login successful.",
      token,
      user: safeUser,
    });

  } catch (error) {
    console.error("Login error:", error);

    return res.status(500).json({
      message: "An error occurred during login.",
    });
  }
};
// UPDATE AUTHENTICATED USER PROFILE
export const updateMyProfile = async (req, res) => {
  try {
    const { fullName, phone } = req.body;

    if (typeof fullName !== "string" || !fullName.trim()) {
      return res.status(400).json({
        message: "Please provide your full name."
      });
    }

    if (fullName.trim().length < 2) {
      return res.status(400).json({
        message: "Full name must contain at least 2 characters."
      });
    }

    if (phone !== undefined && phone !== null && typeof phone !== "string") {
      return res.status(400).json({
        message: "Please provide a valid phone number."
      });
    }

    const normalizedPhone =
      typeof phone === "string" && phone.trim()
        ? phone.trim()
        : null;

    if (normalizedPhone && !/^[+0-9\s()-]{7,20}$/.test(normalizedPhone)) {
      return res.status(400).json({
        message: "Please provide a valid phone number."
      });
    }

    const updatedUser = await prisma.user.update({
      where: {
        id: req.user.id
      },
      data: {
        fullName: fullName.trim(),
        phone: normalizedPhone
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        role: true,
        isActive: true
      }
    });

    return res.status(200).json({
      message: "Your profile has been updated successfully.",
      user: updatedUser
    });

  } catch (error) {
    if (error.code === "P2002") {
      return res.status(409).json({
        message: "This phone number is already associated with another account."
      });
    }

    console.error("Profile update error:", error);

    return res.status(500).json({
      message: "Unable to update your profile."
    });
  }
};