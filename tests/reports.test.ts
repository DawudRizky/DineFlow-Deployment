import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { consolidatedQuerySchema } from "../packages/contracts/src";
import { csvRows } from "../apps/api/src/core/csv";
test("consolidated selection is explicit, unique and bounded; CSV text cannot become a formula", () => {
  const from = "2026-12-07",
    to = from,
    id = randomUUID();
  assert.equal(
    consolidatedQuerySchema.safeParse({ from, to, outlets: id }).success,
    true,
  );
  for (const outlets of [
    "",
    `${id},${id}`,
    Array.from({ length: 21 }, () => randomUUID()).join(","),
    "not-an-outlet",
  ])
    assert.equal(
      consolidatedQuerySchema.safeParse({ from, to, outlets }).success,
      false,
    );
  assert.equal(
    consolidatedQuerySchema.safeParse({
      from,
      to,
      outlets: id,
      organizationId: randomUUID(),
    }).success,
    false,
  );
  assert.equal(
    csvRows([["=SUM(1,2)", "safe", -100]]),
    '"\'=SUM(1,2)","safe",-100',
  );
});
