"use client";
import {
  totals,
  locationLabel,
  type Catalog,
  type MenuItem,
  type Order,
} from "@dineflow/contracts";
import { useEffect, useState } from "react";
import { mutate } from "../../lib/api";
import { useAction } from "../../lib/hooks";
import {
  addCartItem,
  cartOrderInput,
  cartStorageKey,
  changeCartQuantity,
  repriceCart,
  type CartSelection,
} from "./cart";
import { useCartDraft } from "./use-cart-draft";

export interface OrderCartOptions {
  catalog: Catalog;
  fulfillmentLabel?: string;
  scope: string;
  sessionId?: string;
  staff?: boolean;
  canOrder?: boolean;
  beforeSubmit?: () => Promise<string | void>;
  onOrdered: (order: Order) => void;
}
export function useOrderCart({
  catalog,
  scope,
  sessionId,
  staff = false,
  canOrder = true,
  onOrdered,
  fulfillmentLabel = locationLabel(catalog.table),
  beforeSubmit,
}: OrderCartOptions) {
  const storage = cartStorageKey(scope, sessionId);
  const draft = useCartDraft(storage);
  const action = useAction();
  const [review, setReview] = useState(false);
  const [priceReviewed, setPriceReviewed] = useState(false);
  function resetReview() {
    setReview(false);
    setPriceReviewed(false);
  }
  useEffect(() => {
    resetReview();
  }, [storage]);
  const count = draft.cart.reduce((sum, line) => sum + line.quantity, 0);
  const amounts = totals(
    draft.cart.reduce(
      (sum, line) => sum + line.expectedUnitPriceMinor * line.quantity,
      0,
    ),
    catalog.outlet.serviceBps,
    catalog.outlet.taxBps,
    catalog.outlet.taxOnService,
  );
  function updateCart(update: Parameters<typeof draft.updateCart>[0]) {
    draft.updateCart(update);
    resetReview();
  }
  const canSubmit =
    !!count &&
    (canOrder || !!draft.requestSession()) &&
    draft.hydrated &&
    !action.busy;
  async function submit() {
    if (!canSubmit) return;
    await action.run(async () => {
      const key = draft.requestKey();
      let requestSessionId = draft.requestSession();
      if (!requestSessionId) {
        requestSessionId = staff
          ? sessionId
          : ((await beforeSubmit?.()) ?? sessionId);
        // A lost order response must retry its original sale, even after handover.
        if (requestSessionId) draft.bindRequestSession(requestSessionId);
      }
      const order = await mutate<Order>(
        staff ? "/pos/orders" : "/public/orders",
        cartOrderInput(draft.cart, requestSessionId),
        key,
      );
      draft.clear();
      resetReview();
      onOrdered(order);
    });
  }
  return {
    fulfillmentLabel,
    cart: draft.cart,
    count,
    amounts,
    review,
    priceReviewed,
    canSubmit,
    busy: action.busy,
    error: action.error || draft.storageError,
    setReview,
    submit,
    addSelection: (item: MenuItem, selection: CartSelection) =>
      updateCart((cart) => addCartItem(cart, item, selection)),
    changeQuantity: (index: number, delta: number) =>
      updateCart((cart) => changeCartQuantity(cart, index, delta)),
    reprice: () =>
      action.run(async () => {
        updateCart(repriceCart(draft.cart, catalog.items));
        setPriceReviewed(true);
      }),
  };
}
