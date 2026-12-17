/**
 * Cookie names of the two login areas. Kept free of server imports so the proxy
 * can use them. Each area has its own login page and its own session.
 */
export const SESSION_COOKIE = "stayly_session"; // landlords: /app, /workspaces
export const ADMIN_SESSION_COOKIE = "stayly_admin_session"; // Stayly staff: /admin
