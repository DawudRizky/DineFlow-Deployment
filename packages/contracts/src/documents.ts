import type { Amounts } from "./money";
import type { Bill, KitchenOrderLine, OrderLine } from "./models";

interface PrintBase {
  id: string;
  number: string;
  version?: number;
  reason?: string;
  status: string;
  copies: number;
  createdAt: string;
  outlet: {
    name: string;
    table: string | null;
    footer?: string;
    paperWidth: string;
  };
}
export interface KitchenDocument extends PrintBase {
  type: "kot";
  kind?: string;
  lines: KitchenOrderLine[];
}
export interface FinancialDocument extends PrintBase, Amounts {
  type: "bill" | "receipt";
  lines: OrderLine[];
  payment?:
    | (Pick<
        NonNullable<Bill["payment"]>,
        "method" | "tendered" | "change" | "createdAt"
      > & { cashierName: string })
    | null;
}
export type PrintDocument = KitchenDocument | FinancialDocument;
