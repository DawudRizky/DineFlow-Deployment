import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  refundSchema,
  effectiveAccess,
  accessSettingsSchema,
} from "../packages/contracts/src";
test("refund input requires integer amounts and explicit payout confirmation; evidence writes require read access", () => {
  const input = {
    accountId: randomUUID(),
    amount: 1000,
    reason: "Customer return",
    verified: true,
  };
  assert.equal(refundSchema.safeParse(input).success, true);
  for (const amount of [0, -1, 1.5, 2_000_000_001])
    assert.equal(refundSchema.safeParse({ ...input, amount }).success, false);
  assert.equal(
    refundSchema.safeParse({ ...input, verified: false }).success,
    false,
  );
  assert.equal(
    refundSchema.safeParse({ ...input, paymentId: randomUUID() }).success,
    false,
  );
  assert.equal(
    effectiveAccess({ role: "CASHIER" }).permissions.includes("pos.refund"),
    false,
  );
  assert.equal(
    effectiveAccess({
      role: "FINANCE",
      customPermissions: true,
      permissions: ["finance.read", "attachment.create"],
    }).permissions.includes("attachment.create"),
    false,
  );
  assert.equal(
    accessSettingsSchema.safeParse({
      revision: 0,
      customPermissions: true,
      permissions: ["finance.read", "attachment.create"],
      accountScope: "ALL",
      accountIds: [],
    }).success,
    false,
  );
});
