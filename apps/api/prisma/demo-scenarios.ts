import type { OrderStatus, PaymentMethod } from "@dineflow/contracts";
import type { DemoMenuKey } from "./demo-menu";

export interface DemoScenario {
  key: string;
  label: string;
  item: DemoMenuKey;
  target: OrderStatus;
  table?: string;
  bill?: "ISSUED" | "VOID";
  payment?: PaymentMethod;
  quickHandover?: boolean;
}
export const demoScenarios: readonly DemoScenario[] = [
  { key: "pending", label: "Takeaway menunggu kasir", item: "butter", target: "PENDING" },
  { key: "accepted", label: "Meja 01 diterima", item: "coffee", target: "ACCEPTED", table: "01" },
  { key: "preparing", label: "Meja 02 sedang disiapkan", item: "chocolat", target: "PREPARING", table: "02" },
  { key: "ready", label: "Takeaway siap", item: "matcha", target: "READY" },
  { key: "cash", label: "Takeaway lunas tunai dan diserahkan", item: "cinnamon", target: "SERVED", payment: "CASH", quickHandover: true },
  { key: "qris", label: "Meja 03 lunas QRIS manual", item: "almond", target: "SERVED", table: "03", payment: "QRIS_MANUAL" },
  { key: "rejected", label: "Takeaway ditolak", item: "butter", target: "REJECTED" },
  { key: "cancelled", label: "Meja 04 dibatalkan setelah diterima", item: "coffee", target: "CANCELLED", table: "04" },
  { key: "unpaid", label: "Takeaway menunggu pembayaran", item: "chocolat", target: "ACCEPTED", bill: "ISSUED" },
  { key: "void", label: "Tagihan dibatalkan dan pemesanan dibuka kembali", item: "butter", target: "ACCEPTED", bill: "VOID" },
];
