/**
 * Reference data every environment needs (no demo data). Idempotent.
 *   npm run prod:bootstrap
 */
import { createDb } from "../src/db/client";
import { PLANS } from "../src/db/plans";
import * as s from "../src/db/schema";

const { db, pool } = createDb(process.env.DATABASE_ADMIN_URL!, 1);

db.insert(s.plans)
  .values(PLANS)
  .onConflictDoNothing({ target: s.plans.code })
  .returning({ code: s.plans.code })
  .then((rows) => console.log(rows.length ? `Bootstrap: added plans ${rows.map((r) => r.code).join(", ")}.` : "Bootstrap: plans already present."))
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
