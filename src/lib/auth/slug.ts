/**
 * Workspace slug from a Vietnamese name: "Nhà trọ Hoa Sứ" → "nha-tro-hoa-su".
 * Used later for <slug>.stayly.vn, so it must be a valid DNS label.
 */
export function slugify(name: string): string {
  const slug = name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "") // strip tone and vowel marks
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
  return slug || "workspace";
}

/** Slugs that must not belong to a customer (subdomains Stayly uses itself). */
export const RESERVED_SLUGS = new Set([
  "app",
  "api",
  "admin",
  "www",
  "pay",
  "mail",
  "static",
  "help",
  "docs",
  "status",
  "blog",
  "stayly",
]);
