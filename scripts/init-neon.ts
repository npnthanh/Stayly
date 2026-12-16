/**
 * One-time setup of a Neon database for Stayly: the same two roles as db/init.sql
 * (owner for migrations, app role under RLS), with generated passwords.
 *
 *   1. Put the Neon connection string of the project's owner role in .env.neon:
 *        NEON_ROOT_URL=postgresql://neondb_owner:...@ep-xxx.ap-southeast-1.aws.neon.tech/neondb?sslmode=require
 *   2. npm run prod:init-neon
 *
 * Writes every secret to .env.production.local (git-ignored) and prints none of them.
 */
import { randomBytes } from "node:crypto";
import { existsSync, writeFileSync } from "node:fs";
import { Client } from "pg";

const OUT = ".env.production.local";
const APP_URL = process.env.APP_URL ?? "https://stayly.kivon.tech";

const quoteIdent = (name: string) => `"${name.replaceAll('"', '""')}"`;

async function main() {
  const root = process.env.NEON_ROOT_URL;
  if (!root) throw new Error("NEON_ROOT_URL is missing (see the comment at the top of this script).");
  if (existsSync(OUT)) throw new Error(`${OUT} already exists. Remove it only if you mean to create new roles.`);

  const rootUrl = new URL(root);
  // localhost is accepted so the script can be tried against a local Postgres first.
  const local = rootUrl.hostname === "localhost" || rootUrl.hostname === "127.0.0.1";
  if (!local && !rootUrl.hostname.endsWith(".neon.tech")) throw new Error("NEON_ROOT_URL is not a Neon connection string.");
  // Roles and migrations need a direct connection, not the pooler.
  rootUrl.hostname = rootUrl.hostname.replace("-pooler.", ".");
  // pg already treats "require" as full certificate checking; saying so explicitly keeps that
  // behaviour when pg v9 switches to libpq semantics, and silences its warning.
  if (!local) rootUrl.searchParams.set("sslmode", "verify-full");
  const database = decodeURIComponent(rootUrl.pathname.slice(1));
  if (!database) throw new Error("NEON_ROOT_URL has no database name.");

  // base64url: letters, digits, - and _, so safe inside a SQL string literal.
  const ownerPassword = randomBytes(24).toString("base64url");
  const appPassword = randomBytes(24).toString("base64url");

  const rootClient = new Client({ connectionString: rootUrl.toString() });
  await rootClient.connect();
  try {
    const { rows } = await rootClient.query("select rolname from pg_roles where rolname in ('stayly_owner', 'stayly_app')");
    if (rows.length) throw new Error(`Roles already exist: ${rows.map((r) => r.rolname).join(", ")}. Nothing changed.`);

    await rootClient.query("begin");
    await rootClient.query(`create role stayly_owner login password '${ownerPassword}'`);
    await rootClient.query(
      `create role stayly_app login password '${appPassword}' nosuperuser nobypassrls nocreatedb nocreaterole`,
    );
    await rootClient.query("revoke create on schema public from public");
    await rootClient.query("grant all on schema public to stayly_owner");
    await rootClient.query("grant usage on schema public to stayly_app");
    // drizzle-kit keeps its migration journal in its own "drizzle" schema.
    await rootClient.query(`grant create on database ${quoteIdent(database)} to stayly_owner`);
    await rootClient.query("commit");
  } catch (err) {
    await rootClient.query("rollback").catch(() => {});
    throw err;
  } finally {
    await rootClient.end();
  }

  const urlFor = (user: string, password: string, pooled: boolean) => {
    const u = new URL(rootUrl.toString());
    u.username = user;
    u.password = password;
    if (pooled) u.hostname = u.hostname.replace(/^([^.]+)\./, "$1-pooler.");
    return u.toString();
  };
  const ownerDirect = urlFor("stayly_owner", ownerPassword, false);

  // Tables the owner creates in migrations are usable by the app role; RLS decides which rows.
  const owner = new Client({ connectionString: ownerDirect });
  await owner.connect();
  try {
    await owner.query("alter default privileges in schema public grant select, insert, update, delete on tables to stayly_app");
    await owner.query("alter default privileges in schema public grant usage, select on sequences to stayly_app");
  } finally {
    await owner.end();
  }

  writeFileSync(
    OUT,
    [
      "# Production secrets for Stayly. Never commit. Copy each value into Vercel → Settings → Environment Variables.",
      "# Back up DATA_ENCRYPTION_KEY somewhere safe: without it, stored CCCD numbers cannot be read.",
      `DATABASE_URL=${urlFor("stayly_app", appPassword, true)}`,
      `DATABASE_ADMIN_URL=${ownerDirect}`,
      `DATA_ENCRYPTION_KEY=${randomBytes(32).toString("base64")}`,
      `APP_URL=${APP_URL}`,
      "",
    ].join("\n"),
    { mode: 0o600 },
  );
  console.log(`Neon: created roles stayly_owner and stayly_app. Secrets written to ${OUT}.`);
}

main().catch((err) => {
  console.error(err instanceof Error && err.message ? err.message : err);
  process.exitCode = 1;
});
