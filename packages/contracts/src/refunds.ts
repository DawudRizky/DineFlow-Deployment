import { z } from "zod";
import { reasonTextSchema } from "./schemas";
export const refundSchema = z
  .object({
    accountId: z.string().uuid(),
    amount: z.number().int().positive().max(2_000_000_000),
    reason: reasonTextSchema,
    reference: z.string().trim().max(100).default(""),
    verified: z.literal(true),
  })
  .strict();
export const evidencePolicy = {
  maxInputBytes: 5 * 1024 * 1024,
  maxStoredBytes: 8 * 1024 * 1024,
  maxPixels: 20_000_000,
  maxPerJournal: 5,
  maxOutletBytes: 100 * 1024 * 1024,
  formats: ["png", "jpeg", "webp"] as const,
};
export interface EvidenceView {
  id: string;
  filename: string;
  bytes: number;
  createdAt: string;
}
export interface RefundView {
  id: string;
  journalId: string;
  amount: number;
  reason: string;
  reference: string;
  createdAt: string;
}
export interface RefundPaymentView {
  id: string;
  billNumber: string;
  paid: number;
  refunded: number;
  remaining: number;
  refunds: RefundView[];
  accounts: { id: string; name: string; balance: number }[];
}
