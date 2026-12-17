/** Today's date in Vietnam (UTC+7) as YYYY-MM-DD, regardless of the server's timezone. */
export function todayInVietnam(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(now);
}

const vnDay = new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric" });
const vnTime = new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

/** A moment as a Vietnamese date, e.g. "17/12/2026"; "—" when missing. */
export function formatDay(d: Date | null | undefined): string {
  return d ? vnDay.format(d) : "—";
}

/** A moment as Vietnamese date and time, e.g. "17/12/2026 14:05"; "—" when missing. */
export function formatDateTime(d: Date | null | undefined): string {
  return d ? `${vnDay.format(d)} ${vnTime.format(d)}` : "—";
}
