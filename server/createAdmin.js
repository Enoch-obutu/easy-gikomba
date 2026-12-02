
import "dotenv/config";
import bcrypt from "bcryptjs";
import { prisma } from "./db.js";

async function createAdmin() {
  try {
    const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;

    // Check required environment variables
    if (!ADMIN_NAME || !ADMIN_EMAIL || !ADMIN_PASSWORD) {
      throw new Error(
        "ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD must be configured."
      );
    }

    if (ADMIN_PASSWORD.length < 12) {
      throw new Error("Admin password must be at least 12 characters.");
    }

    const email = ADMIN_EMAIL.trim().toLowerCase();

    // Check whether this email already exists
    const existingUser = await prisma.user.findUnique({
      where: { email }
    });

    if (existingUser) {
      if (existingUser.role !== "ADMIN") {
        throw new Error(
          "This email already belongs to a non-admin account. Use a different admin email."
        );
      }

      console.log("An administrator with this email already exists.");
      return;
    }

    // Hash administrator password
    const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 12);

    // Create administrator
    const admin = await prisma.user.create({
      data: {
        fullName: ADMIN_NAME.trim(),
        email,
        passwordHash,
        role: "ADMIN"
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true
      }
    });

    console.log("Administrator created successfully.");
    console.log(admin);

  } catch (error) {
    console.error("Admin creation failed:", error.message);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

createAdmin();
