import { test } from "node:test";
import assert from "node:assert/strict";
import {
  businessDate,
  businessDayRange,
  formatDateTime,
  formatTime,
} from "../packages/contracts/src/formatting";

test("business date changes at Jakarta midnight independently of host timezone", () => {
  assert.equal(businessDate("2026-12-02T16:59:59Z"), "2026-12-02");
  assert.equal(businessDate("2026-12-02T17:00:00Z"), "2026-12-03");
  const range = businessDayRange("2026-12-03", "2026-12-03");
  assert.equal(range.start.toISOString(), "2026-12-02T17:00:00.000Z");
  assert.equal(range.end.toISOString(), "2026-12-03T16:59:59.999Z");
});
test("staff timestamps and clock use Jakarta time with existing Indonesian formatting", () => {
  const instant = "2026-12-02T20:04:05Z";
  assert.equal(formatTime(instant), "03.04");
  assert.equal(formatDateTime(instant), "3/12/2026, 03.04.05");
});
