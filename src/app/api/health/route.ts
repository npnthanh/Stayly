import { sql } from "drizzle-orm";
import { connection } from "next/server";
import { adminDb } from "@/db";

/** Liveness + database check for uptime monitors. */
export async function GET() {
  await connection();
  try {
    await adminDb.execute(sql`select 1`);
    return Response.json({ ok: true, db: "up" });
  } catch {
    return Response.json({ ok: false, db: "down" }, { status: 503 });
  }
}
