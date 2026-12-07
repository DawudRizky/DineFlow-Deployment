import { isVoidedOrder } from "./policies";
export const roles = ["OWNER", "CASHIER", "KITCHEN", "MANAGER", "FINANCE", "VIEWER"] as const;
export type Role = (typeof roles)[number];
export const staffPermissions = {
  pos: ["OWNER", "CASHIER"],
  kitchen: ["OWNER", "CASHIER", "KITCHEN"],
  admin: ["OWNER"],
  finance: ["OWNER", "MANAGER", "FINANCE", "VIEWER"],
} as const satisfies Record<string, readonly Role[]>;
export type StaffArea = keyof typeof staffPermissions;
export const canAccessArea = (role: Role, area: StaffArea) =>
  staffPermissions[area].some((allowed) => allowed === role);
export const states = [
  "PENDING",
  "ACCEPTED",
  "PREPARING",
  "READY",
  "SERVED",
  "REJECTED",
  "CANCELLED",
] as const;
export type OrderStatus = (typeof states)[number];
export const fulfillmentActions: Partial<Record<OrderStatus, string>> = {
  ACCEPTED: "Terima pesanan",
  PREPARING: "Mulai siapkan",
  READY: "Tandai siap",
  SERVED: "Sudah disajikan",
};
export const statusLabels: Record<string, string> = {
  PENDING: "Menunggu kasir",
  ACCEPTED: "Diterima",
  PREPARING: "Disiapkan",
  READY: "Siap disajikan",
  SERVED: "Disajikan",
  REJECTED: "Ditolak",
  CANCELLED: "Dibatalkan",
  OPEN: "Terisi",
  BILLING: "Menunggu pembayaran",
  CLOSED: "Selesai",
  ISSUED: "Belum lunas",
  PAID: "Lunas",
  VOID: "Dibatalkan",
};
export const transitions: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ["ACCEPTED", "REJECTED", "CANCELLED"],
  ACCEPTED: ["PREPARING", "CANCELLED"],
  PREPARING: ["READY", "CANCELLED"],
  READY: ["SERVED", "CANCELLED"],
  SERVED: ["CANCELLED"],
  REJECTED: [],
  CANCELLED: [],
};

export const fulfillmentFlow = states.filter(
  (status) => !isVoidedOrder(status),
);
export const nextFulfillment: Partial<Record<OrderStatus, OrderStatus>> =
  Object.fromEntries(
    states.map((status) => [
      status,
      transitions[status].find((next) => !isVoidedOrder(next)),
    ]),
  );
export const kitchenTargetStatuses = ["PREPARING", "READY", "SERVED"] as const;
export const kitchenQueueStatuses = ["ACCEPTED", "PREPARING", "READY"] as const;
export const isKitchenPending = (status: string) =>
  kitchenQueueStatuses.some((pending) => pending === status);
