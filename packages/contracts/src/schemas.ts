import { z } from "zod";
import { paymentMethods } from "./payments";
import {
  menuLimits,
  staffPasswordLimits,
  tableLimits,
  settingsLimits,
  paymentLimits,
  joinCodePolicy,
  paperWidths,
  themes,
  modifierLimits,
  orderLimits,
  reasonLimits,
  printOutcomes,
} from "./policies";
import { kitchenTargetStatuses, roles, states } from "./workflow";
export const id = z.string().uuid();
export const reasonTextSchema = z
  .string()
  .trim()
  .min(reasonLimits.min)
  .max(reasonLimits.max);
export const reasonSchema = z.object({ reason: reasonTextSchema }).strict();
export const statusChangeSchema = z
  .object({ status: z.enum(states), reason: reasonTextSchema.optional() })
  .strict();
export const kitchenStatusChangeSchema = z
  .object({ status: z.enum(kitchenTargetStatuses) })
  .strict();
export const loginSchema = z
  .object({ email: z.string().email(), password: z.string().min(1).max(200) })
  .strict();
export const joinSchema = z
  .object({
    tableToken: z.string().min(16),
    code: z
      .string()
      .min(joinCodePolicy.minLength)
      .max(joinCodePolicy.maxLength)
      .optional(),
  })
  .strict();
export const tableAccessSchema = joinSchema.pick({ code: true });
export const orderSchema = z
  .object({
    sessionId: id.optional(),
    items: z
      .array(
        z
          .object({
            menuItemId: id,
            quantity: z
              .number()
              .int()
              .min(orderLimits.minQuantity)
              .max(orderLimits.maxQuantity),
            modifierOptionIds: z
              .array(id)
              .max(orderLimits.maxModifiers)
              .default([]),
            note: z.string().trim().max(orderLimits.noteLength).default(""),
            expectedCatalogVersion: z.number().int().positive(),
            expectedUnitPriceMinor: z.number().int().nonnegative(),
          })
          .strict(),
      )
      .min(1)
      .max(orderLimits.maxLines),
  })
  .strict();
export type OrderInput = z.infer<typeof orderSchema>;
export const paymentSchema = z
  .object({
    method: z.enum(paymentMethods),
    tendered: z.number().int().nonnegative().max(2_000_000_000).optional(),
    verified: z.boolean().default(false),
    reference: z.string().max(paymentLimits.reference).optional(),
  })
  .strict();
export const categorySchema = z
  .object({
    name: z.string().trim().min(1).max(80),
    sortOrder: z.number().int().min(0).default(0),
    active: z.boolean().default(true),
  })
  .strict();
export const imageKeySchema = z
  .string()
  .regex(/^[a-zA-Z0-9._-]+$/)
  .nullable()
  .default(null);
export const modifierOptionSchema = z
  .object({
    name: z.string().min(1).max(modifierLimits.nameLength),
    price: z.number().int().min(0).max(modifierLimits.maxPrice),
    available: z.boolean().default(true),
  })
  .strict();
export const modifierGroupFieldsSchema = z
  .object({
    name: z.string().min(1).max(modifierLimits.nameLength),
    min: z.number().int().min(0).max(modifierLimits.maxSelections),
    max: z.number().int().min(1).max(modifierLimits.maxSelections),
    options: z
      .array(modifierOptionSchema)
      .min(1)
      .max(modifierLimits.maxOptions),
  })
  .strict();
export const modifierGroupSchema = modifierGroupFieldsSchema.refine(
  (group) => group.min <= group.max && group.max <= group.options.length,
  "Batas varian tidak valid",
);
export const menuSchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    description: z.string().max(menuLimits.description).default(""),
    sortOrder: z.number().int().min(0).max(menuLimits.sortOrder).default(0),
    labels: z.array(z.string().trim().min(1).max(60)).max(8).default([]),
    categoryId: id,
    price: z.number().int().min(0).max(menuLimits.price),
    imageKey: imageKeySchema,
    available: z.boolean().default(true),
    groups: z
      .array(modifierGroupSchema)
      .max(modifierLimits.maxGroups)
      .default([]),
  })
  .strict();
export const tableSchema = z
  .object({ label: z.string().trim().min(1).max(tableLimits.label) })
  .strict();
export const staffSchema = z
  .object({
    email: z.string().email(),
    name: z.string().min(1).max(80),
    password: z
      .string()
      .min(staffPasswordLimits.min)
      .max(staffPasswordLimits.max),
    role: z.enum(roles),
  })
  .strict();
export const receiptSettingsSchema = z
  .object({
    receiptName: z.string().trim().max(100).optional(),
    receiptHeader: z.string().trim().max(200).optional(),
    receiptAddress: z.string().trim().max(300).optional(),
    receiptPhone: z.string().trim().max(50).optional(),
    receiptEmail: z
      .union([z.literal(""), z.string().email().max(200)])
      .optional(),
    receiptWebsite: z
      .union([
        z.literal(""),
        z
          .string()
          .url()
          .max(200)
          .refine(
            (value) => /^https?:\/\//i.test(value),
            "Gunakan alamat http atau https",
          ),
      ])
      .optional(),
    receiptShowLogo: z.boolean().optional(),
  })
  .strict();
export const settingsSchema = z
  .object({
    name: z.string().min(1).max(100),
    ...receiptSettingsSchema.shape,
    serviceBps: z.number().int().min(0).max(settingsLimits.maxRateBps),
    taxBps: z.number().int().min(0).max(settingsLimits.maxRateBps),
    taxOnService: z.boolean(),
    paperWidth: z.enum(paperWidths),
    footer: z.string().max(settingsLimits.footer),
    theme: z.enum(themes),
    logoKey: imageKeySchema,
    convenienceMode: z.boolean().default(true),
    paymentMethods: z.array(paymentSchema.shape.method).min(1),
  })
  .strict();

export const printOutcomeSchema = z
  .object({ status: z.enum(printOutcomes) })
  .strict();
