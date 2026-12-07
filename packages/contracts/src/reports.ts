import { z } from "zod";
export const consolidatedQuerySchema = z
  .object({
    from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    outlets: z
      .string()
      .max(739)
      .transform((v) => v.split(","))
      .pipe(
        z
          .array(z.string().uuid())
          .min(1)
          .max(20)
          .refine(
            (v) => new Set(v).size === v.length,
            "Pilih outlet yang berbeda",
          ),
      ),
  })
  .strict();
export const reportMetrics = [
  "available",
  "pending",
  "opening",
  "openingPosted",
  "closing",
  "inflow",
  "outflow",
  "net",
  "sales",
  "scopeMovements",
] as const;
export type ReportMetrics = Record<(typeof reportMetrics)[number], number>;
export const reportMetricLabels: Record<
  (typeof reportMetrics)[number],
  string
> = {
  available: "Kas tersedia",
  pending: "Dana tertunda",
  opening: "Saldo awal periode",
  openingPosted: "Saldo awal dibukukan",
  closing: "Saldo akhir periode",
  inflow: "Uang masuk",
  outflow: "Uang keluar",
  net: "Arus kas bersih",
  sales: "Penjualan neto refund",
  scopeMovements: "Pergerakan lintas cakupan",
};
export interface ReportOutletOption {
  id: string;
  name: string;
  slug: string;
  accountScope: "ALL" | "SELECTED";
  canExport: boolean;
}
export interface ConsolidatedOptions {
  businessName: string;
  outlets: ReportOutletOption[];
}
export interface ConsolidatedReport {
  businessName: string;
  from: string;
  to: string;
  currency: "IDR";
  timezone: "Asia/Jakarta";
  outlets: (ReportOutletOption & {
    accountCount: number;
    metrics: ReportMetrics;
  })[];
  totals: ReportMetrics;
  trend: { date: string; inflow: number; outflow: number }[];
  canExport: boolean;
}
