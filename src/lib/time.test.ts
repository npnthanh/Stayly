import assert from "node:assert/strict";
import { test } from "node:test";
import { formatDateTime, formatDay, todayInVietnam } from "./time";

test("dates are shown in Vietnam time", () => {
  // 17:05 UTC is 00:05 the next day in Vietnam.
  const d = new Date("2026-12-17T17:05:00Z");
  assert.equal(todayInVietnam(d), "2026-12-18");
  assert.equal(formatDay(d), "18/12/2026");
  assert.equal(formatDateTime(d), "18/12/2026 00:05");
  assert.equal(formatDateTime(null), "—");
});
