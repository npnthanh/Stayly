/** Postgres error helpers. Drizzle wraps the pg error, so walk the `cause` chain. */

type PgError = { code?: string; constraint?: string };

function findPgError(err: unknown): PgError | null {
  for (let e: unknown = err; e && typeof e === "object"; e = (e as { cause?: unknown }).cause) {
    const pg = e as PgError;
    if (typeof pg.code === "string" && /^[0-9A-Z]{5}$/.test(pg.code)) return pg;
  }
  return null;
}

/** 23505 unique_violation, optionally on a specific constraint or index. */
export function isUniqueViolation(err: unknown, constraint?: string): boolean {
  const pg = findPgError(err);
  return pg?.code === "23505" && (!constraint || pg.constraint === constraint);
}

/** 23503 foreign_key_violation: a row is still referenced (on delete) or the target is missing (on insert). */
export function isForeignKeyViolation(err: unknown): boolean {
  return findPgError(err)?.code === "23503";
}
