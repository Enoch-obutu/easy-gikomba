
import "dotenv/config";

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/prisma/client.ts";

// Read the pooled Neon database connection
const connectionString = process.env.DATABASE_URL;

// Check that the database URL exists
if (!connectionString) {
  throw new Error("DATABASE_URL is missing from server/.env");
}

// Create the PostgreSQL adapter
const adapter = new PrismaPg({
  connectionString,
});

// Create a reusable Prisma client
export const prisma = new PrismaClient({
  adapter,
});
