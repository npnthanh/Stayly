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
  /** Resend (resend.com) API key for transactional email. Unset: emails are only logged (dev). */
  RESEND_API_KEY: z.string().optional(),
  /** Sender, on a domain verified in Resend. */
  EMAIL_FROM: z.string().default("Stayly <no-reply@stayly.kivon.tech>"),
  /** Stayly's own bank account, where landlords pay for their plan (VietQR). */
  STAYLY_BANK_BIN: z.string().regex(/^\d{6}$/).optional(),
  STAYLY_BANK_ACCOUNT_NUMBER: z.string().regex(/^\d{6,19}$/).optional(),
  STAYLY_BANK_ACCOUNT_NAME: z.string().min(3).optional(),
  /** Key of the SePay webhook watching Stayly's own account (/api/webhooks/sepay-stayly). */
  SEPAY_STAYLY_KEY: z.string().min(8).optional(),
});

export const env = schema.parse(process.env);
