import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations", seed: "tsx prisma/seed.ts" },
  // Migrations use the direct connection; the app uses DATABASE_URL through the pg adapter.
  datasource: { url: process.env["DIRECT_URL"] || process.env["DATABASE_URL"] },
});
