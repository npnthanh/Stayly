/** Only /admin paths, to prevent open redirects via ?next= on the admin login. */
export function safeAdminPath(next: unknown): string {
  if (typeof next !== "string" || !/^\/admin(\/[^/\\]|$)/.test(next) || next.includes("//")) return "/admin";
  return next.startsWith("/admin/login") ? "/admin" : next;
}
