import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  menuDraftFromItem,
  menuSchema,
  orderLimits,
  statusChangeSchema,
  reasonSchema,
  type MenuItem,
} from "../packages/contracts/src";
import {
  addCartItem,
  changeCartQuantity,
  repriceCart,
  cartOrderInput,
  cartDraftSchema,
  cartStorageKey,
} from "../apps/web/features/ordering/cart";
import {
  newMenuDraft,
  newModifierGroup,
} from "../apps/web/features/catalog/editor-model";

const option = {
  id: randomUUID(),
  name: "Dingin",
  price: 1000,
  available: true,
};
const item: MenuItem = {
  ...menuSchema.parse({ name: "Test", categoryId: randomUUID(), price: 25000 }),
  id: randomUUID(),
  version: 3,
  groups: [
    { id: randomUUID(), name: "Suhu", min: 1, max: 1, options: [option] },
  ],
};
const selection = {
  quantity: 1,
  modifierOptionIds: [option.id],
  note: "Catatan",
};

test("cart merges identical selections, separates notes and obeys the shared quantity limit", () => {
  let cart = addCartItem([], item, selection);
  cart = addCartItem(cart, item, {
    ...selection,
    quantity: orderLimits.maxQuantity,
  });
  assert.equal(cart.length, 1);
  assert.equal(cart[0].quantity, orderLimits.maxQuantity);
  cart = addCartItem(cart, item, { ...selection, note: "Catatan lain" });
  assert.equal(cart.length, 2);
  cart = changeCartQuantity(cart, 1, -1);
  assert.equal(cart.length, 1);
  assert.equal(
    changeCartQuantity(cart, 0, 1)[0].quantity,
    orderLimits.maxQuantity,
  );
  assert.equal(
    addCartItem([], item, { ...selection, modifierOptionIds: [] }).length,
    0,
  );
});
test("reprice requires available menu/options and mutation payload excludes display metadata", () => {
  const cart = addCartItem([], item, selection);
  const revised = repriceCart(cart, [{ ...item, price: 30000, version: 4 }]);
  assert.equal(revised[0].expectedUnitPriceMinor, 31000);
  assert.equal(revised[0].expectedCatalogVersion, 4);
  assert.throws(() => repriceCart(cart, []), /tidak tersedia/);
  assert.throws(
    () => repriceCart(cart, [{ ...item, groups: [] }]),
    /pilih ulang/,
  );
  const input = cartOrderInput(revised, randomUUID());
  assert.ok(input.sessionId);
  assert.equal(input.items[0].note, "Catatan");
  assert.ok(!("name" in input.items[0]));
  assert.ok(!("imageKey" in input.items[0]));
});
test("draft schema preserves retry keys and scopes storage by outlet/table/session", () => {
  const key = randomUUID();
  const draft = cartDraftSchema.parse({
    cart: addCartItem([], item, selection),
    key,
    requestSessionId: randomUUID(),
  });
  assert.equal(draft.key, key);
  assert.ok(draft.requestSessionId);
  assert.equal(
    cartDraftSchema.safeParse({ cart: [{ name: "broken" }], key }).success,
    false,
  );
  assert.notEqual(
    cartStorageKey("outlet:table-a", "session-a"),
    cartStorageKey("outlet:table-b", "session-a"),
  );
  assert.notEqual(
    cartStorageKey("outlet:table-a", "session-a"),
    cartStorageKey("outlet:table-a", "session-b"),
  );
});
test("editor projections strip server IDs without duplicating editable schemas", () => {
  const draft = menuDraftFromItem(item);
  assert.ok(menuSchema.safeParse(draft).success);
  assert.equal(draft.groups[0].options[0].price, 1000);
  assert.ok(!("id" in draft));
  assert.ok(!("id" in draft.groups[0]));
  assert.ok(!("id" in draft.groups[0].options[0]));
  const first = newMenuDraft(),
    second = newMenuDraft();
  first.groups.push(newModifierGroup());
  assert.equal(second.groups.length, 0);
  assert.equal(first.groups[0].options[0].available, true);
});
test("status changes and bill reasons use the same meaningful-reason validation", () => {
  assert.equal(
    statusChangeSchema.safeParse({ status: "REJECTED", reason: "   " }).success,
    false,
  );
  assert.equal(reasonSchema.safeParse({ reason: "   " }).success, false);
  assert.equal(
    statusChangeSchema.parse({ status: "REJECTED", reason: " Review " }).reason,
    "Review",
  );
});
