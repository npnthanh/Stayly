/** Stayly's subscription plans. Signup puts new workspaces on "starter". */
export const PLANS = [
  { code: "free", name: "Miễn phí", maxRooms: 5, priceMonthly: 0, znsQuotaMonthly: 0 },
  { code: "starter", name: "Cơ bản", maxRooms: 30, priceMonthly: 99_000, znsQuotaMonthly: 100 },
  { code: "pro", name: "Chuyên nghiệp", maxRooms: null, priceMonthly: 299_000, znsQuotaMonthly: 500 },
];
