import {
  orderLimits,
  orderSchema,
  quoteSelection,
  z,
  type MenuItem,
  type OrderInput,
} from "@dineflow/contracts";

const cartLineSchema = orderSchema.shape.items.element.extend({
  name: z.string(),
  imageKey: z.string().nullable(),
  optionNames: z.array(z.string()),
});
export const cartDraftSchema = z.object({
  cart: z.array(cartLineSchema),
  key: z.string().uuid().nullable(),
  requestSessionId: z.string().uuid().optional(),
});
export type CartLine = z.infer<typeof cartLineSchema>;
export type CartDraft = z.infer<typeof cartDraftSchema>;
export type CartSelection = Pick<
  OrderInput["items"][number],
  "quantity" | "modifierOptionIds" | "note"
>;
export const emptyCartDraft = (): CartDraft => ({ cart: [], key: null });
export const cartStorageKey = (scope: string, sessionId?: string) =>
  `dineflow:cart:${scope}:${sessionId ?? "browse"}`;
const signature = (
  line: Pick<CartLine, "menuItemId" | "note" | "modifierOptionIds">,
) =>
  JSON.stringify([
    line.menuItemId,
    line.note,
    [...line.modifierOptionIds].sort(),
  ]);

function quotedMetadata(
  item: MenuItem,
  quote: Extract<ReturnType<typeof quoteSelection>, { ok: true }>,
) {
  return {
    name: item.name,
    expectedCatalogVersion: item.version,
    expectedUnitPriceMinor: quote.unitPrice,
    optionNames: quote.modifiers.map((option) => option.name),
  };
}
export function addCartItem(
  cart: CartLine[],
  item: MenuItem,
  selection: CartSelection,
): CartLine[] {
  const quote = quoteSelection(item, selection.modifierOptionIds);
  if (!quote.ok) return cart;
  const line: CartLine = {
    ...selection,
    menuItemId: item.id,
    imageKey: item.imageKey,
    ...quotedMetadata(item, quote),
  };
  const match = cart.findIndex(
    (existing) => signature(existing) === signature(line),
  );
  return match < 0
    ? [...cart, line]
    : cart.map((existing, index) =>
        index === match
          ? {
              ...existing,
              quantity: Math.min(
                orderLimits.maxQuantity,
                existing.quantity + line.quantity,
              ),
            }
          : existing,
      );
}
export function changeCartQuantity(
  cart: CartLine[],
  index: number,
  delta: number,
): CartLine[] {
  return cart.flatMap((line, position) =>
    position !== index
      ? [line]
      : line.quantity + delta < orderLimits.minQuantity
        ? []
        : [
            {
              ...line,
              quantity: Math.min(
                orderLimits.maxQuantity,
                line.quantity + delta,
              ),
            },
          ],
  );
}
export function repriceCart(cart: CartLine[], items: MenuItem[]): CartLine[] {
  return cart.map((line) => {
    const item = items.find(
      (candidate) => candidate.id === line.menuItemId && candidate.available,
    );
    if (!item)
      throw new Error(
        `${line.name} tidak tersedia. Hapus dari nampan sebelum melanjutkan.`,
      );
    const quote = quoteSelection(item, line.modifierOptionIds);
    if (!quote.ok)
      throw new Error(
        `Varian ${line.name} berubah. Hapus item lalu pilih ulang.`,
      );
    return {
      ...line,
      ...quotedMetadata(item, quote),
    };
  });
}
export function cartOrderInput(
  cart: CartLine[],
  sessionId?: string,
): OrderInput {
  return {
    ...(sessionId ? { sessionId } : {}),
    items: cart.map((line) =>
      orderSchema.shape.items.element.strip().parse(line),
    ),
  };
}
