import { receiptSettingsSchema } from "@dineflow/contracts";
import { Injectable, NotFoundException } from "@nestjs/common";
import { Database } from "../core/database";
import { menuDetails } from "./catalog.queries";
import { HomepageService } from "../storefront/homepage.service";
@Injectable()
export class CatalogService {
  constructor(private readonly db: Database, private readonly homepage: HomepageService) {}
  async get(outletId: string) {
    const outlet = await this.db.outlet.findUnique({ where: { id: outletId } });
    if (!outlet) throw new NotFoundException("Outlet tidak ditemukan");
    const [categories, items] = await Promise.all([
      this.db.category.findMany({
        where: { outletId },
        orderBy: { sortOrder: "asc" },
      }),
      this.db.menuItem.findMany({
        where: { outletId, archived: false },
        include: menuDetails,
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      }),
    ]);
    return { outlet, categories, items };
  }
  async publicCatalog(slug: string | { id: string }) {
    const outlet = await this.db.outlet.findUnique({
      where: typeof slug === "string" ? { slug } : slug,
      include: { organization: true },
    });
    if (!outlet) throw new NotFoundException("Toko tidak ditemukan");
    const { organization, ...outletFields } = outlet;
    const [activeCategories, items, homepage] = await Promise.all([
      this.db.category.findMany({ where: { outletId: outlet.id, active: true }, orderBy: { sortOrder: "asc" } }),
      this.db.menuItem.findMany({ where: { outletId: outlet.id, archived: false, category: { active: true } }, include: menuDetails, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
      this.homepage.published(organization.id),
    ]);
    const catalog = { outlet: outletFields, categories: activeCategories, items };
    const {
      name,
      tagline,
      description,
      logoKey,
      coverKey,
      primaryColor,
      secondaryColor,
    } = organization;
    catalog.outlet = {
      ...catalog.outlet,
      name,
      logoKey: logoKey ?? catalog.outlet.logoKey,
      ...{ tagline, description, coverKey, primaryColor, secondaryColor },
    };
    const tables = organization.modules.includes("TABLES") ? await this.db.diningTable.findMany({
      where: {
        outletId: outlet.id,
        active: true,
      },
      select: { id: true, label: true },
      orderBy: { label: "asc" },
    }) : [];
    // Receipt-only contact fields are private to staff and issued documents.
    const publicOutlet = { ...catalog.outlet };
    Reflect.deleteProperty(publicOutlet, "organizationId");
    for (const key of Object.keys(receiptSettingsSchema.shape))
      Reflect.deleteProperty(publicOutlet, key);
    const itemIds = new Set(items.map(item => item.id));
    const categoryIds = new Set(activeCategories.map(category => category.id));
    return {
      ...catalog,
      homepage: { ...homepage, sections: homepage.sections.map(section => ({
        ...section, productIds: section.productIds.filter(id => itemIds.has(id)),
      })) },
      orderingEnabled: organization.modules.includes("QR_ORDERING"),
      outlet: publicOutlet,
      tables,
      items: catalog.items.filter((item) =>
        categoryIds.has(item.categoryId),
      ),
    };
  }
  async publicMenu(slug: string, tableToken: string) {
    const table = await this.db.diningTable.findFirst({
      where: { token: tableToken, active: true, outlet: { slug } },
      select: { id: true, label: true, outletId: true },
    });
    if (!table)
      throw new NotFoundException("QR meja tidak valid atau sudah diganti");
    const catalog = await this.publicCatalog(slug);
    return {
      ...catalog,
      table: { id: table.id, label: table.label },
    };
  }
}
