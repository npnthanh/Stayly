import { scrubEvent } from "./scrub";

/**
 * Shared Sentry settings for the server, edge and browser. Without NEXT_PUBLIC_SENTRY_DSN
 * the SDK stays off (local development, tests). Errors only: no performance tracing and
 * no session replay, which would record landlords' screens full of renters' data.
 */
export function sentryOptions() {
  return {
    dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
    enabled: Boolean(process.env.NEXT_PUBLIC_SENTRY_DSN),
    environment: process.env.NEXT_PUBLIC_VERCEL_ENV ?? process.env.VERCEL_ENV ?? process.env.NODE_ENV,
    sendDefaultPii: false,
    tracesSampleRate: 0,
    beforeSend: scrubEvent,
    beforeBreadcrumb: (b: { category?: string }) => (b.category === "console" || b.category === "ui.input" ? null : b),
    // Session tracking reports every page load with the visitor's IP ("{{auto}}"): off.
    integrations: <I extends { name: string }>(defaults: I[]) => defaults.filter((i) => i.name !== "BrowserSession"),
  };
}
