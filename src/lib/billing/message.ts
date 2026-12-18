import { formatVnd } from "../money";
import { formatDate } from "../renters/normalize";
import { periodLabel } from "./period";

/**
 * The text a landlord pastes into Zalo (or SMS) to send an invoice. Pure, so the
 * wording is unit-tested; the ZNS template later carries the same facts.
 */
export function reminderMessage(opts: {
  renterName: string | null;
  roomCode: string;
  period: string;
  total: number;
  owed: number;
  dueDate: string | null;
  today: string;
  link: string;
}): string {
  const greeting = opts.renterName ? `Chào ${firstName(opts.renterName)},` : "Chào bạn,";
  const what = `hóa đơn tiền phòng ${opts.roomCode} kỳ ${periodLabel(opts.period)}`;
  const amount =
    opts.owed < opts.total
      ? `còn ${formatVnd(opts.owed)} (tổng ${formatVnd(opts.total)})`
      : `là ${formatVnd(opts.total)}`;
  const due = !opts.dueDate
    ? ""
    : opts.dueDate < opts.today
      ? ` Hóa đơn đã quá hạn từ ngày ${formatDate(opts.dueDate)}.`
      : ` Hạn thanh toán: ${formatDate(opts.dueDate)}.`;
  return `${greeting} ${what} ${amount}.${due}\nXem chi tiết và quét mã QR để chuyển khoản: ${opts.link}`;
}

/** The text a landlord sends once with the renter's own page for a contract. */
export function portalMessage(opts: { renterName: string | null; roomCode: string; link: string }): string {
  const greeting = opts.renterName ? `Chào ${firstName(opts.renterName)},` : "Chào bạn,";
  return (
    `${greeting} đây là trang riêng của phòng ${opts.roomCode}: xem các hóa đơn, số tiền còn nợ và lịch sử đã trả.\n` +
    `Lưu lại link này để xem mỗi tháng: ${opts.link}`
  );
}

/** Vietnamese names put the given name last: "Nguyễn Văn An" → "An". */
function firstName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  return parts[parts.length - 1] ?? fullName;
}
