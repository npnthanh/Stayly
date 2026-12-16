import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { bankByBin, normalizeAccountName, normalizeAccountNumber } from "../payments/banks";
import { reminderMessage } from "./message";

describe("reminderMessage", () => {
  const base = {
    renterName: "Nguyễn Văn An",
    roomCode: "P101",
    period: "2026-12-01",
    total: 3_400_000,
    owed: 3_400_000,
    dueDate: "2026-12-22",
    today: "2026-12-17",
    link: "https://stayly.vn/i/abc",
  };

  it("greets by given name and states amount and due date", () => {
    assert.equal(
      reminderMessage(base),
      "Chào An, hóa đơn tiền phòng P101 kỳ 12/2026 là 3.400.000 đ. Hạn thanh toán: 22/12/2026.\n" +
        "Xem chi tiết và quét mã QR để chuyển khoản: https://stayly.vn/i/abc",
    );
  });

  it("shows what is left after a partial payment and flags overdue", () => {
    const msg = reminderMessage({ ...base, owed: 1_400_000, today: "2026-12-23", renterName: null });
    assert.match(msg, /^Chào bạn, /);
    assert.match(msg, /còn 1\.400\.000 đ \(tổng 3\.400\.000 đ\)/);
    assert.match(msg, /đã quá hạn từ ngày 22\/12\/2026/);
  });
});

describe("bank details", () => {
  it("writes account names the way banks print them", () => {
    assert.equal(normalizeAccountName("  Nguyễn Văn  Chủ trọ "), "NGUYEN VAN CHU TRO");
    assert.equal(normalizeAccountName("Đặng Thị Đào"), "DANG THI DAO");
  });

  it("accepts account numbers typed with spaces or dashes", () => {
    assert.equal(normalizeAccountNumber("0123 456 789"), "0123456789");
    assert.equal(normalizeAccountNumber("0123-456"), "0123456");
    assert.equal(normalizeAccountNumber("12345"), null);
    assert.equal(normalizeAccountNumber("01234abc"), null);
  });

  it("finds banks by BIN", () => {
    assert.equal(bankByBin("970436")?.name, "Vietcombank");
    assert.equal(bankByBin("000000"), null);
  });
});
