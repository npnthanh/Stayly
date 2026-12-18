/**
 * Who runs Stayly and which version of the Terms and Privacy Policy is current.
 * Bump TERMS_VERSION when either page changes in substance: every landlord is then
 * asked to accept again on their next visit (src/app/(auth)/accept-terms).
 */
export const LEGAL = {
  operator: "Nguyễn Phúc Nhật Thành",
  operatorKind: "cá nhân",
  email: "npnthanh.03@gmail.com",
  site: "https://stayly.kivon.tech",
} as const;

export const TERMS_VERSION = "2026-12-19";
export const TERMS_EFFECTIVE = "19/12/2026";
