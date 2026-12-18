import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { and, count, eq, gt, isNull, sql } from "drizzle-orm";
import { adminDb } from "@/db";
import { loginAttempts, passwordResets, sessions, users } from "@/db/schema";
import { env } from "@/env";
import { sendEmail, simpleEmail } from "@/lib/email/send";
import { hashPassword } from "./password";

/*
 * "Quên mật khẩu": a one-time link by email. The link carries a random 32-byte token;
 * only its SHA-256 is stored. It works once, within TOKEN_MINUTES, and using it signs the
 * account out everywhere. Requesting a link never reveals whether an email has an account.
 */

export const TOKEN_MINUTES = 60;
const MAX_PER_EMAIL_PER_HOUR = 3;
const MAX_PER_IP_PER_HOUR = 10;
export const RESET_TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;

const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");
const firstName = (full: string) => full.trim().split(/\s+/).pop() ?? full;

/** Emails a reset link if the address has an account and limits allow; always silent. */
export async function requestPasswordReset(email: string, ip: string | null): Promise<void> {
  if (ip) {
    const [{ n }] = await adminDb
      .select({ n: count() })
      .from(passwordResets)
      .where(and(eq(passwordResets.ip, ip), gt(passwordResets.createdAt, sql`now() - interval '1 hour'`)));
    if (n >= MAX_PER_IP_PER_HOUR) return;
  }

  const [user] = await adminDb
    .select({ id: users.id, email: users.email, fullName: users.fullName })
    .from(users)
    .where(eq(sql`lower(${users.email})`, email))
    .limit(1);
  if (!user) return;

  const [{ n }] = await adminDb
    .select({ n: count() })
    .from(passwordResets)
    .where(and(eq(passwordResets.userId, user.id), gt(passwordResets.createdAt, sql`now() - interval '1 hour'`)));
  if (n >= MAX_PER_EMAIL_PER_HOUR) return;

  const token = randomBytes(32).toString("base64url");
  await adminDb.insert(passwordResets).values({
    userId: user.id,
    tokenHash: hashToken(token),
    expiresAt: sql`now() + make_interval(mins => ${TOKEN_MINUTES})`,
    ip,
  });

  await sendEmail(
    simpleEmail({
      to: user.email,
      subject: "Đặt lại mật khẩu Stayly",
      lines: [
        `Chào ${firstName(user.fullName)},`,
        "Ai đó (có thể là bạn) vừa yêu cầu đặt lại mật khẩu tài khoản Stayly của email này.",
        `Bấm nút bên dưới để đặt mật khẩu mới. Link dùng được một lần trong ${TOKEN_MINUTES} phút.`,
      ],
      button: { label: "Đặt mật khẩu mới", url: `${env.APP_URL}/reset-password/${token}` },
      footer: "Nếu bạn không yêu cầu, hãy bỏ qua email này. Mật khẩu hiện tại vẫn giữ nguyên.",
    }),
  );
}

/** The account a still-valid link belongs to, for the reset page. */
export async function findResetLink(token: string): Promise<{ email: string } | null> {
  if (!RESET_TOKEN_RE.test(token)) return null;
  const [row] = await adminDb
    .select({ email: users.email })
    .from(passwordResets)
    .innerJoin(users, eq(users.id, passwordResets.userId))
    .where(and(eq(passwordResets.tokenHash, hashToken(token)), isNull(passwordResets.usedAt), gt(passwordResets.expiresAt, sql`now()`)));
  return row ?? null;
}

/**
 * Sets the new password, spends every open link of the account, signs it out of every
 * area and clears the login lockout. Returns false when the link is no longer valid.
 */
export async function resetPassword(token: string, newPassword: string): Promise<boolean> {
  if (!RESET_TOKEN_RE.test(token)) return false;
  const passwordHash = await hashPassword(newPassword);

  const user = await adminDb.transaction(async (tx) => {
    const [link] = await tx
      .select({ id: passwordResets.id, userId: passwordResets.userId })
      .from(passwordResets)
      .where(and(eq(passwordResets.tokenHash, hashToken(token)), isNull(passwordResets.usedAt), gt(passwordResets.expiresAt, sql`now()`)))
      .for("update");
    if (!link) return null;

    const [u] = await tx
      .update(users)
      .set({ passwordHash })
      .where(eq(users.id, link.userId))
      .returning({ email: users.email, fullName: users.fullName });
    await tx
      .update(passwordResets)
      .set({ usedAt: sql`now()` })
      .where(and(eq(passwordResets.userId, link.userId), isNull(passwordResets.usedAt)));
    await tx.delete(sessions).where(eq(sessions.userId, link.userId));
    await tx.delete(loginAttempts).where(and(eq(loginAttempts.email, u.email.toLowerCase()), eq(loginAttempts.succeeded, false)));
    return u;
  });
  if (!user) return false;

  await sendEmail(
    simpleEmail({
      to: user.email,
      subject: "Mật khẩu Stayly đã được đổi",
      lines: [
        `Chào ${firstName(user.fullName)},`,
        "Mật khẩu tài khoản Stayly của bạn vừa được đổi, và mọi thiết bị đã được đăng xuất.",
        "Nếu không phải bạn đổi, hãy dùng \"Quên mật khẩu\" để lấy lại tài khoản ngay và báo cho Stayly.",
      ],
    }),
  );
  return true;
}
