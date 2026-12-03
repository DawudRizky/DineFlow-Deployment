import { test } from "node:test";
import assert from "node:assert/strict";
import {
  menuSchema,
  menuLimits,
  staffSchema,
  staffPasswordLimits,
  joinSchema,
  joinCodePolicy,
  printOutcomeOptions,
  printOutcomeSchema,
  printOutcomes,
  reasonTextSchema,
  settingsSchema,
  settingsLimits,
  totals,
  canHandOverTakeaway,
  locationLabel,
} from "../packages/contracts/src";

test("takeaway handover requires payment and an accepted, unfinished order", () => {
  for (const status of ["ACCEPTED", "PREPARING", "READY"]) {
    assert.equal(canHandOverTakeaway(status, true), true);
    assert.equal(canHandOverTakeaway(status, false), false);
  }
  for (const status of ["PENDING", "SERVED", "CANCELLED", "REJECTED"])
    assert.equal(canHandOverTakeaway(status, true), false);
  assert.equal(locationLabel(null), "Bawa pulang");
  assert.equal(locationLabel({ label: "01" }), "Meja 01");
});

test("shared input limits reject overflows and retain distinct join acceptance bounds", () => {
  const menu = {
    name: "Test",
    price: menuLimits.price,
    categoryId: crypto.randomUUID(),
  };
  assert.equal(menuSchema.safeParse(menu).success, true);
  assert.equal(
    menuSchema.safeParse({ ...menu, price: menu.price + 1 }).success,
    false,
  );
  const staff = {
    email: "test@example.com",
    name: "Test",
    role: "CASHIER",
    password: "x".repeat(staffPasswordLimits.min),
  };
  assert.equal(staffSchema.safeParse(staff).success, true);
  assert.equal(
    staffSchema.safeParse({ ...staff, password: staff.password.slice(1) })
      .success,
    false,
  );
  const tableToken = "x".repeat(32);
  for (const length of [joinCodePolicy.minLength, joinCodePolicy.maxLength])
    assert.equal(
      joinSchema.safeParse({ tableToken, code: "1".repeat(length) }).success,
      true,
    );
  assert.equal(
    joinSchema.safeParse({
      tableToken,
      code: "1".repeat(joinCodePolicy.maxLength + 1),
    }).success,
    false,
  );
  assert.equal(reasonTextSchema.safeParse("   ").success, false);
});

test("print options and finance validators share their canonical policies", () => {
  assert.deepEqual(
    new Set(printOutcomeOptions.map((option) => option.value)),
    new Set(printOutcomes),
  );
  assert.equal(
    printOutcomeSchema.safeParse({ status: "REQUESTED" }).success,
    false,
  );
  for (const option of printOutcomeOptions)
    assert.equal(
      printOutcomeSchema.safeParse({ status: option.value }).success,
      true,
    );
  const rate = settingsSchema.shape.serviceBps;
  assert.equal(rate.safeParse(settingsLimits.maxRateBps).success, true);
  assert.equal(rate.safeParse(settingsLimits.maxRateBps + 1).success, false);
  assert.throws(() => totals(1, settingsLimits.maxRateBps + 1, 0));
});
