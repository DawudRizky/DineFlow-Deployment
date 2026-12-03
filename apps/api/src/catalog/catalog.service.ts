import { Injectable, NotFoundException } from "@nestjs/common";
import { Database } from "../core/database";
import { menuDetails } from "./catalog.queries";
@Injectable()
export class CatalogService {
  constructor(private readonly db: Database) {}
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
  async publicCatalog(slug: string) {
    const outlet = await this.db.outlet.findUnique({
      where: { slug },
      select: { id: true },
    });
    if (!outlet) throw new NotFoundException("Toko tidak ditemukan");
    const catalog = await this.get(outlet.id);
    const tables = await this.db.diningTable.findMany({
      where: { outletId: outlet.id, active: true },
      select: { id: true, label: true },
      orderBy: { label: "asc" },
    });
    const categories = catalog.categories.filter((category) => category.active);
    return {
      ...catalog,
      tables,
      categories,
      items: catalog.items.filter((item) =>
        categories.some((category) => category.id === item.categoryId),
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
