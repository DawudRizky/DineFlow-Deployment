import type { Amounts } from "./money";
import type { Bill, KitchenOrderLine, OrderLine, Outlet } from "./models";

interface PrintBase {
  id: string;
  number: string;
  version?: number;
  reason?: string;
  status: string;
  copies: number;
  createdAt: string;
  outlet: ReceiptIdentity;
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

export interface ReceiptIdentity {
  name: string;
  table: string | null;
  footer?: string;
  paperWidth: string;
  header?: string;
  address?: string;
  phone?: string;
  email?: string;
  website?: string;
  logoKey?: string | null;
}
export function buildReceiptIdentity(
  outlet: Omit<
    Pick<
      Outlet,
      | "name"
      | "logoKey"
      | "paperWidth"
      | "footer"
      | "receiptName"
      | "receiptHeader"
      | "receiptAddress"
      | "receiptPhone"
      | "receiptEmail"
      | "receiptWebsite"
      | "receiptShowLogo"
    >,
    "paperWidth"
  > & { paperWidth: string },
  business: { name: string; tagline?: string; logoKey?: string | null },
  table: string | null = null,
): ReceiptIdentity {
  return {
    name: outlet.receiptName || business.name || outlet.name,
    table,
    paperWidth: outlet.paperWidth,
    footer: [business.tagline, outlet.footer].filter(Boolean).join(" - "),
    header: outlet.receiptHeader || "",
    address: outlet.receiptAddress || "",
    phone: outlet.receiptPhone || "",
    email: outlet.receiptEmail || "",
    website: outlet.receiptWebsite || "",
    logoKey:
      outlet.receiptShowLogo === false
        ? null
        : (business.logoKey ?? outlet.logoKey ?? null),
  };
}
