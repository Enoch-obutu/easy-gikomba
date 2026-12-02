
import { prisma } from "./db.js";

async function testDatabase() {
  try {
    const result = await prisma.$queryRaw`SELECT 1 AS connected`;

    console.log("Database connection successful!");
    console.log("PostgreSQL response:", result);
  } catch (error) {
    console.error("Database connection failed:");
    console.error(error.message);
  } finally {
    await prisma.$disconnect();
  }
}

testDatabase();
