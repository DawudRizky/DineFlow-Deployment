import { test } from "node:test";
import assert from "node:assert/strict";
import { quoteSelection } from "../packages/contracts/src";
const item = {
  price: 25000,
  groups: [
    {
      id: "g",
      name: "Suhu",
      min: 1,
      max: 1,
      options: [
        { id: "cold", name: "Dingin", price: 1000, available: true },
        { id: "hot", name: "Hangat", price: 0, available: false },
      ],
    },
  ],
};
test("one shared quote validates required modifiers and price additions", () => {
  assert.deepEqual(quoteSelection(item, ["cold"]), {
    ok: true,
    unitPrice: 26000,
    modifiers: [{ name: "Dingin", price: 1000 }],
  });
  for (const ids of [
    [],
    ["hot"],
    ["cold", "hot"],
    ["foreign"],
    ["cold", "cold"],
  ])
    assert.equal(quoteSelection(item, ids).ok, false);
});
