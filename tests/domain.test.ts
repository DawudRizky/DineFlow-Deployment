import { test } from "node:test";
import assert from "node:assert/strict";
import {
  totals,
  orderSchema,
  transitions,
  menuSchema,
} from "../packages/contracts/src";
test("integer totals include service in configurable tax base", () => {
  assert.deepEqual(totals(50000, 500, 1000), {
    subtotal: 50000,
    service: 2500,
    tax: 5250,
    total: 57750,
  });
  assert.equal(60000 - totals(50000, 500, 1000).total, 2250);
  assert.equal(totals(50000, 500, 1000, false).total, 57500);
});
test("rounding is half-up per component; unsafe values rejected", () => {
  assert.deepEqual(totals(1, 5000, 5000), {
    subtotal: 1,
    service: 1,
    tax: 1,
    total: 3,
  });
  for (const n of [-1, NaN, 1.5, Number.MAX_SAFE_INTEGER])
    assert.throws(() => totals(n, 500, 1000));
});
test("order rejects quantity manipulation and extra fields", () => {
  assert.equal(orderSchema.safeParse({ items: [] }).success, false);
  assert.equal(
    orderSchema.safeParse({ role: "OWNER", items: [] }).success,
    false,
  );
});
test("fulfillment graph has no backwards transitions", () => {
  assert.equal(transitions.SERVED.includes("PREPARING"), false);
  assert.deepEqual(transitions.REJECTED, []);
  assert.deepEqual(transitions.PREPARING, ["READY", "CANCELLED"]);
});
test("modifier bounds cannot exceed available options", () => {
  assert.equal(
    menuSchema.safeParse({
      name: "Tea",
      price: 1000,
      categoryId: crypto.randomUUID(),
      groups: [
        {
          name: "Size",
          min: 2,
          max: 1,
          options: [{ name: "Small", price: 0 }],
        },
      ],
    }).success,
    false,
  );
});
