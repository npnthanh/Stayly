/*
 * Error reports leave Vietnam (Sentry), so they must not carry personal data or the
 * secret tokens that open invoice, renter and reset pages. Everything sent to Sentry
 * goes through scrubEvent first; sendDefaultPii stays off so cookies, IPs and request
 * bodies are never attached in the first place.
 */

/** Paths whose last segment is a bearer token. */
const TOKEN_PATHS = /\/(i|r|reset-password|api\/webhooks\/sepay)\/[^/?#\s"']+/g;
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
/** CCCD (12 digits), old CMND (9), phone numbers (10–11), bank accounts: any long digit run. */
const LONG_DIGITS = /(?<![\d.])\d{9,19}(?![\d.])/g;

export function scrubText(s: string): string {
  return s.replace(TOKEN_PATHS, "/$1/[token]").replace(EMAIL, "[email]").replace(LONG_DIGITS, "[number]");
}

/** Drops the query string (it can hold ?next=… or tokens) and masks token paths. */
export function scrubUrl(url: string): string {
  return scrubText(url.split(/[?#]/)[0]);
}

type Frame = { vars?: unknown };
type Exception = { value?: string; stacktrace?: { frames?: Frame[] } };
type Breadcrumb = { message?: string; data?: Record<string, unknown> };
type Event = {
  message?: string;
  transaction?: string;
  user?: { id?: string | number; [k: string]: unknown };
  request?: { url?: string; query_string?: unknown; cookies?: unknown; data?: unknown; headers?: Record<string, string> };
  exception?: { values?: Exception[] };
  breadcrumbs?: Breadcrumb[];
  extra?: Record<string, unknown>;
};

export function scrubEvent<E extends Event>(event: E): E {
  if (event.message) event.message = scrubText(event.message);
  if (event.transaction) event.transaction = scrubUrl(event.transaction);
  // Only the opaque user id is kept: enough to count affected users, nothing more.
  if (event.user) event.user = event.user.id !== undefined ? { id: event.user.id } : {};
  if (event.request) {
    const r = event.request;
    if (r.url) r.url = scrubUrl(r.url);
    delete r.query_string;
    delete r.cookies;
    delete r.data;
    if (r.headers) {
      const ua = r.headers["user-agent"] ?? r.headers["User-Agent"];
      r.headers = ua ? { "user-agent": ua } : {};
    }
  }
  for (const ex of event.exception?.values ?? []) {
    if (ex.value) ex.value = scrubText(ex.value);
    for (const f of ex.stacktrace?.frames ?? []) delete f.vars;
  }
  if (event.breadcrumbs) {
    event.breadcrumbs = event.breadcrumbs.map((b) => ({
      ...b,
      message: b.message ? scrubText(b.message) : b.message,
      data: b.data ? scrubData(b.data) : b.data,
    }));
  }
  if (event.extra) event.extra = scrubData(event.extra);
  return event;
}

function scrubData(data: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(data)) {
    if (typeof v === "string") out[k] = k === "url" || k === "from" || k === "to" ? scrubUrl(v) : scrubText(v);
    else if (typeof v === "number" || typeof v === "boolean" || v === null) out[k] = v;
    // Nested objects may hold anything (form values, rows): drop them.
  }
  return out;
}
