import * as Sentry from "@sentry/nextjs";

/**
 * A failure we caught and carried on from (a cron step, an email that did not go out).
 * Logged for Vercel and sent to Sentry; `context` must hold ids only, never personal data.
 */
export function reportError(where: string, err: unknown, context?: Record<string, string | number | boolean | null>) {
  console.error(`[${where}]`, err);
  Sentry.captureException(err, { tags: { where }, extra: context });
}

/** Same, for a problem with no exception object. */
export function reportProblem(where: string, message: string, context?: Record<string, string | number | boolean | null>) {
  console.error(`[${where}] ${message}`);
  Sentry.captureMessage(`[${where}] ${message}`, { level: "error", tags: { where }, extra: context });
}
