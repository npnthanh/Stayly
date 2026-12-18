import { z } from "zod";

const schema = z.object({
  /** Role stayly_app: used by the web app, RLS enforced. */
  DATABASE_URL: z.url(),
  /** Role stayly_owner: migrations, seed and cross-tenant system jobs. */
  DATABASE_ADMIN_URL: z.url(),
  APP_URL: z.url().default("http://localhost:3000"),
  /** 32 bytes, base64. Encrypts CCCD numbers. Generate with `npm run gen:key`. Back it up! */
  DATA_ENCRYPTION_KEY: z.string().optional(),
  /** Vercel Cron sends it as a Bearer token to /api/cron/*. At least 16 characters. */
  CRON_SECRET: z.string().min(16).optional(),
});

export const env = schema.parse(process.env);
