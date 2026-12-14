import "dotenv/config";
import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema/index.ts",
  out: "./drizzle",
  casing: "snake_case",
  // Migrations run as the table owner, never as the app role.
  dbCredentials: { url: process.env.DATABASE_ADMIN_URL! },
  strict: true,
  verbose: true,
});
