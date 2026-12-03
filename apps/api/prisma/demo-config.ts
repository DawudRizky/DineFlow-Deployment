import type { Role } from "@dineflow/contracts";

export interface DemoShopConfig {
  slug: string;
  name: string;
  organizationName: string;
  tableCount: number;
  extraCatalog?: boolean;
  staff: readonly { name: string; email: string; role: Role }[];
}
export const basicDemo: DemoShopConfig = {
  slug: "rumah-rasa", name: "Rumah Rasa", organizationName: "Demo DineFlow", tableCount: 3,
  staff: [
    { name: "Demo Owner", email: "owner@dineflow.test", role: "OWNER" },
    { name: "Demo Kasir", email: "cashier@dineflow.test", role: "CASHIER" },
    { name: "Demo Dapur", email: "kitchen@dineflow.test", role: "KITCHEN" },
  ],
};
export const testingDemo: DemoShopConfig = {
  slug: "uji-roti", name: "Toko Roti Uji", organizationName: "DATA UJI DineFlow", tableCount: 5, extraCatalog: true,
  staff: [
    { name: "Owner Uji", email: "owner.uji@dineflow.test", role: "OWNER" },
    { name: "Kasir Uji", email: "cashier.uji@dineflow.test", role: "CASHIER" },
    { name: "Dapur Uji", email: "kitchen.uji@dineflow.test", role: "KITCHEN" },
  ],
};
export const demoMarkers = { catalog: "demo.catalog.created", complete: "demo.scenarios.completed", actor: "demo-seed" } as const;
