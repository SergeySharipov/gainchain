import path from "node:path";
import { defineConfig } from "prisma/config";
import { config } from "dotenv";

// Load environment variables from .env file
config({ path: path.join(__dirname, ".env") });

export default defineConfig({
  schema: path.join(__dirname, "prisma", "schema.prisma"),
  datasource: {
    // Migrations take a Postgres advisory lock, which Neon's pooler doesn't hold
    // reliably: deploys timed out with P1002. DIRECT_URL is the non-pooler address;
    // the app itself keeps using the pooled DATABASE_URL.
    url: process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "",
  },
});
