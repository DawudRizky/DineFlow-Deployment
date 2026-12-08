import { z } from "zod";

export const homepageSections = [
  "header",
  "hero",
  "about",
  "categories",
  "catalog",
  "featured",
  "information",
  "footer",
] as const;
export type HomepageSectionType = (typeof homepageSections)[number];
export const homepageSectionLabels: Record<HomepageSectionType, string> = {
  header: "Header",
  hero: "Banner utama",
  about: "Tentang bisnis",
  categories: "Kategori produk",
  catalog: "Katalog produk",
  featured: "Produk unggulan",
  information: "Informasi bisnis",
  footer: "Footer",
};
const sectionSchema = z
  .object({
    type: z.enum(homepageSections),
    enabled: z.boolean(),
    title: z.string().trim().max(120).default(""),
    text: z.string().trim().max(1000).default(""),
    imageKey: z
      .string()
      .regex(/^[a-zA-Z0-9._-]+$/)
      .nullable()
      .default(null),
    productIds: z.array(z.string().uuid()).max(12).default([]),
  })
  .strict();
export const homepageSchema = z
  .object({
    template: z.enum(["classic", "compact", "showcase"]),
    sections: z.array(sectionSchema).length(homepageSections.length),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (
      new Set(value.sections.map((s) => s.type)).size !==
      homepageSections.length
    )
      ctx.addIssue({
        code: "custom",
        message: "Setiap bagian harus muncul tepat satu kali",
      });
    for (const section of value.sections) {
      if (section.imageKey && !["hero", "about"].includes(section.type))
        ctx.addIssue({
          code: "custom",
          message: "Gambar hanya untuk banner atau tentang bisnis",
        });
      if (section.productIds.length && section.type !== "featured")
        ctx.addIssue({
          code: "custom",
          message: "Pilihan produk hanya untuk bagian unggulan",
        });
      if (new Set(section.productIds).size !== section.productIds.length)
        ctx.addIssue({
          code: "custom",
          message: "Produk tidak boleh berulang",
        });
    }
  });
export type HomepageConfig = z.infer<typeof homepageSchema>;
export function defaultHomepage(
  template: HomepageConfig["template"] = "classic",
): HomepageConfig {
  const order =
    template === "showcase"
      ? ([
          "header",
          "hero",
          "featured",
          "about",
          "categories",
          "catalog",
          "information",
          "footer",
        ] as const)
      : homepageSections;
  return homepageSchema.parse({
    template,
    sections: order.map((type) => ({
      type,
      enabled:
        ["header", "hero", "catalog", "footer"].includes(type) ||
        (template === "showcase" && type === "featured"),
    })),
  });
}
export const homepageCommandSchema = z
  .object({
    revision: z.number().int().nonnegative(),
    action: z.enum(["save", "publish", "reset", "restore"]),
    config: homepageSchema.optional(),
  })
  .strict()
  .refine((v) => v.action !== "save" || !!v.config, "Isi draft diperlukan");
export const dashboardWidgets = [
  "available",
  "pending",
  "inflow",
  "outflow",
  "net",
  "sales",
] as const;
export const dashboardLayoutSchema = z
  .array(
    z
      .object({
        id: z.enum(dashboardWidgets),
        visible: z.boolean(),
      })
      .strict(),
  )
  .length(dashboardWidgets.length)
  .refine(
    (v) => new Set(v.map((w) => w.id)).size === dashboardWidgets.length,
    "Widget tidak boleh berulang",
  );
export type DashboardLayout = z.infer<typeof dashboardLayoutSchema>;
export const defaultDashboardLayout = (): DashboardLayout =>
  dashboardWidgets.map((id) => ({ id, visible: true }));
export const dashboardWidgetLabels: Record<
  (typeof dashboardWidgets)[number],
  string
> = {
  available: "Kas tersedia",
  pending: "Dana tertunda",
  inflow: "Uang masuk",
  outflow: "Uang keluar",
  net: "Arus kas bersih",
  sales: "Penjualan neto refund",
};
export function storefrontEnabled(modules: readonly string[]) {
  return modules.includes("STOREFRONT") || modules.includes("QR_ORDERING");
}
