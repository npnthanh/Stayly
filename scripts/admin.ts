/**
 * Grants or revokes Stayly admin rights (the /admin area). The only way to change
 * who is an admin: the web app has no button for it.
 *
 *   npm run admin -- list
 *   npm run admin -- grant you@example.com
 *   npm run admin -- revoke you@example.com
 *
 * Production: the same with `npm run prod:admin -- ...`.
 * The account must already exist (sign up on the site first).
 */
import { eq, sql } from "drizzle-orm";
import { createDb } from "../src/db/client";
import * as s from "../src/db/schema";

const { db, pool } = createDb(process.env.DATABASE_ADMIN_URL!, 1);

async function findUser(email: string) {
  const [user] = await db
    .select({ id: s.users.id, email: s.users.email, fullName: s.users.fullName })
    .from(s.users)
    .where(sql`lower(${s.users.email}) = lower(${email})`)
    .limit(1);
  if (!user) throw new Error(`No account with email ${email}. Sign up on the site first.`);
  return user;
}

async function main() {
  const [command, email] = process.argv.slice(2);

  if (command === "list") {
    const rows = await db
      .select({ email: s.users.email, fullName: s.users.fullName, since: s.platformAdmins.createdAt })
      .from(s.platformAdmins)
      .innerJoin(s.users, eq(s.users.id, s.platformAdmins.userId))
      .orderBy(s.platformAdmins.createdAt);
    if (!rows.length) console.log("No admins yet.");
    for (const r of rows) console.log(`${r.email}  ${r.fullName}  (since ${r.since.toISOString().slice(0, 10)})`);
    return;
  }

  if ((command === "grant" || command === "revoke") && email) {
    const user = await findUser(email);
    await db.transaction(async (tx) => {
      if (command === "grant") {
        const added = await tx
          .insert(s.platformAdmins)
          .values({ userId: user.id })
          .onConflictDoNothing()
          .returning({ userId: s.platformAdmins.userId });
        if (!added.length) return console.log(`${user.email} is already an admin.`);
      } else {
        const removed = await tx
          .delete(s.platformAdmins)
          .where(eq(s.platformAdmins.userId, user.id))
          .returning({ userId: s.platformAdmins.userId });
        if (!removed.length) return console.log(`${user.email} is not an admin.`);
      }
      await tx.insert(s.platformAuditLogs).values({ action: `admin.${command}`, data: { email: user.email } });
      console.log(command === "grant" ? `${user.email} is now an admin.` : `${user.email} is no longer an admin.`);
    });
    return;
  }

  console.error("Usage: npm run admin -- list | grant <email> | revoke <email>");
  process.exitCode = 1;
}

main()
  .catch((err) => {
    console.error(err instanceof Error && err.message ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
