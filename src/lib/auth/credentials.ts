import "server-only";
import { and, count, eq, gt, sql } from "drizzle-orm";
import { headers } from "next/headers";
import { adminDb } from "@/db";
import { loginAttempts, users } from "@/db/schema";
import { verifyPassword } from "./password";
import { clientIp } from "./session";

const MAX_FAILED_LOGINS = 5;
const LOCKOUT_MINUTES = 15;

/**
 * Email + password check shared by both login pages, with the same lockout after
 * repeated failures and the same message whether the email exists or not.
 */
export async function checkCredentials(
  email: string,
  password: string,
): Promise<{ userId: string } | { error: string }> {
  const ip = clientIp(await headers());

  const [{ failures }] = await adminDb
    .select({ failures: count() })
    .from(loginAttempts)
    .where(
      and(
        eq(loginAttempts.email, email),
        eq(loginAttempts.succeeded, false),
        gt(loginAttempts.createdAt, sql`now() - make_interval(mins => ${LOCKOUT_MINUTES})`),
      ),
    );
  if (failures >= MAX_FAILED_LOGINS) {
    return { error: `Sai mật khẩu quá ${MAX_FAILED_LOGINS} lần. Hãy thử lại sau ${LOCKOUT_MINUTES} phút.` };
  }

  const [user] = await adminDb
    .select({ id: users.id, passwordHash: users.passwordHash })
    .from(users)
    .where(eq(sql`lower(${users.email})`, email))
    .limit(1);

  // verifyPassword runs a full hash even when the user does not exist (no timing leak).
  const ok = await verifyPassword(password, user?.passwordHash);
  await adminDb.insert(loginAttempts).values({ email, ip, succeeded: ok });
  if (!user || !ok) return { error: "Email hoặc mật khẩu không đúng." };
  return { userId: user.id };
}
