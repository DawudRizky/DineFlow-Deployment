import {
  menuSchema,
  modifierOptionSchema,
  z,
  type MenuDraft,
} from "@dineflow/contracts";
export type ModifierGroupDraft = MenuDraft["groups"][number];
const emptyMenuSchema = menuSchema.extend({
  name: z.string(),
  categoryId: z.string(),
});
const emptyOptionSchema = modifierOptionSchema.extend({ name: z.string() });
export const newMenuDraft = (categoryId = ""): MenuDraft =>
  emptyMenuSchema.parse({ name: "", categoryId, price: 0 });
export const newModifierOption = (): ModifierGroupDraft["options"][number] =>
  emptyOptionSchema.parse({ name: "", price: 0 });
export const newModifierGroup = (): ModifierGroupDraft => ({
  name: "",
  min: 0,
  max: 1,
  options: [newModifierOption()],
});
