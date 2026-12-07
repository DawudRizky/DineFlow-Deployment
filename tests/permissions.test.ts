import { test } from "node:test";
import assert from "node:assert/strict";
import {
  effectiveAccess,
  accessSettingsSchema,
  rolePermissions,
} from "../packages/contracts/src";
test("role permissions are restrictive, owner cannot be locked out and selected scope drops outlet-wide controls", () => {
  assert.deepEqual(
    effectiveAccess({
      role: "VIEWER",
      customPermissions: true,
      permissions: ["finance.read", "transaction.create", "report.export"],
    }).permissions,
    ["finance.read", "report.export"],
  );
  assert.deepEqual(
    effectiveAccess({
      role: "FINANCE",
      customPermissions: true,
      permissions: ["transaction.create"],
    }).permissions,
    [],
  );
  const selected = effectiveAccess({
    role: "FINANCE",
    accountScope: "SELECTED",
    accountIds: [],
  });
  assert.equal(selected.permissions.includes("account.create"), false);
  assert.equal(selected.permissions.includes("transaction.transfer"), true);
  assert.deepEqual(
    effectiveAccess({
      role: "OWNER",
      customPermissions: true,
      permissions: [],
      accountScope: "SELECTED",
    }),
    {
      permissions: rolePermissions("OWNER"),
      accountScope: "ALL",
      accountIds: [],
    },
  );
  assert.equal(
    accessSettingsSchema.safeParse({
      revision: 0,
      customPermissions: true,
      permissions: ["report.export"],
      accountScope: "ALL",
      accountIds: [],
    }).success,
    false,
  );
});
