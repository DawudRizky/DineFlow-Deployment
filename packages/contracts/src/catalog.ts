import type { MenuDraft, MenuItem } from "./models";
import {
  menuSchema,
  modifierGroupFieldsSchema,
  modifierOptionSchema,
} from "./schemas";
export function quoteSelection(
  item: Pick<MenuItem, "price" | "groups">,
  ids: string[],
):
  | {
      ok: true;
      unitPrice: number;
      modifiers: { name: string; price: number }[];
    }
  | { ok: false; message: string } {
  const selected = new Set(ids);
  if (selected.size !== ids.length)
    return { ok: false, message: "Varian duplikat" };
  const modifiers: { name: string; price: number }[] = [];
  let found = 0;
  for (const group of item.groups) {
    const options = group.options.filter((o) => selected.has(o.id));
    if (options.length < group.min || options.length > group.max)
      return {
        ok: false,
        message: `Pilih ${group.min}–${group.max} untuk ${group.name}`,
      };
    for (const option of options) {
      if (!option.available)
        return { ok: false, message: `${option.name} tidak tersedia` };
      modifiers.push({ name: option.name, price: option.price });
      found++;
    }
  }
  if (found !== selected.size)
    return { ok: false, message: "Varian tidak valid" };
  return {
    ok: true,
    modifiers,
    unitPrice: item.price + modifiers.reduce((sum, o) => sum + o.price, 0),
  };
}

// Only explicit read-model -> editor projections strip server-managed metadata.
// Mutation schemas stay strict at the API boundary.
export function menuDraftFromItem(item: MenuItem): MenuDraft {
  const groups = item.groups.map((group) =>
    modifierGroupFieldsSchema.strip().parse({
      ...group,
      options: group.options.map((option) =>
        modifierOptionSchema.strip().parse(option),
      ),
    }),
  );
  return menuSchema.strip().parse({ ...item, groups });
}
