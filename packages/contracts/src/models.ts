import type { z } from "zod";
import type { Amounts } from "./money";
import type { categorySchema, menuSchema, settingsSchema } from "./schemas";
import type { OrderStatus, Role } from "./workflow";
export interface StaffIdentity {
  id: string;
  outletId: string;
  name: string;
  role: Role;
  permissions?: import("./permissions").Permission[];
  accountScope?: "ALL" | "SELECTED";
  accountIds?: string[];
  dashboardLayout?: import("./homepage").DashboardLayout;
  organizationId?: string;
  outletName?: string;
  organization?: import("./finance").Branding & { id: string };
}
// Public view models derive their editable fields from the same validated schemas.
export type MenuDraft = z.infer<typeof menuSchema>;
export type ModifierOption = MenuDraft["groups"][number]["options"][number] & {
  id: string;
};
export type ModifierGroup = Omit<MenuDraft["groups"][number], "options"> & {
  id: string;
  options: ModifierOption[];
};
export type MenuItem = Omit<MenuDraft, "groups"> & {
  id: string;
  version: number;
  groups: ModifierGroup[];
};
export type Category = z.infer<typeof categorySchema> & { id: string };
export type Outlet = z.infer<typeof settingsSchema> & {
  id: string;
  slug: string;
  tagline?: string;
  description?: string;
  coverKey?: string | null;
  primaryColor?: string;
  secondaryColor?: string;
};
export interface OrderLine {
  id: string;
  name: string;
  quantity: number;
  unitPrice: number;
  note: string;
  modifiers: { name: string; price: number }[];
}
export interface Order {
  id: string;
  number: string;
  sessionId: string;
  publicToken: string;
  status: OrderStatus;
  lines: OrderLine[];
  subtotal: number;
  reason: string | null;
  createdAt: string;
  ticket?: { id: string; printStatus?: string } | null;
  correctionTicket?: { id: string; printStatus?: string } | null;
}
export type KitchenOrderLine = Pick<
  OrderLine,
  "id" | "name" | "quantity" | "note"
> & { modifiers: { name: string }[] };
export type QueueOrder = Order & {
  session: { table: { label: string } | null };
};
export type KitchenOrder = Pick<
  Order,
  "id" | "number" | "status" | "createdAt"
> & { session: QueueOrder["session"]; lines: KitchenOrderLine[] };
export interface Bill extends Amounts {
  id: string;
  number: string;
  version: number;
  status: string;
  lines: OrderLine[];
  payment?: {
    id: string;
    method: string;
    tendered: number | null;
    change: number;
    refunds?: { amount: number }[];
    createdAt: string;
  } | null;
}
export interface SalesReport extends Amounts {
  refunds?: number;
  netReceipts?: number;
  from: string;
  to: string;
  transactions: number;
  average: number;
  unpaid: number;
  cancelled: number;
  methods: Record<string, number>;
  items: { name: string; quantity: number; sales: number }[];
}
export interface Session {
  id: string;
  tableId: string | null;
  status: string;
  orders: Order[];
  bills: Bill[];
  table: { label: string } | null;
}
export interface Table {
  id: string;
  label: string;
  token: string;
  sessions: Session[];
}
export interface Catalog {
  homepage?: import("./homepage").HomepageConfig;
  orderingEnabled?: boolean;
  outlet: Outlet;
  categories: Category[];
  items: MenuItem[];
  table?: { id: string; label: string };
  tables?: Pick<Table, "id" | "label">[];
  joined?: boolean;
  sessionId?: string;
  sessionStatus?: string;
}
