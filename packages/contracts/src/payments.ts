export const paymentMethods = [
  "CASH",
  "QRIS_MANUAL",
  "CARD_MANUAL",
  "TRANSFER_MANUAL",
] as const;
export type PaymentMethod = (typeof paymentMethods)[number];
const paymentLabels: Record<PaymentMethod, string> = {
  CASH: "Tunai",
  QRIS_MANUAL: "QRIS (manual)",
  CARD_MANUAL: "Kartu (manual)",
  TRANSFER_MANUAL: "Transfer (manual)",
};
export const paymentMethodLabel = (method: string) =>
  paymentLabels[method as PaymentMethod] ?? method;
