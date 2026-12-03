import { settingsLimits } from "./policies";
export const totals = (
  subtotal: number,
  serviceBps: number,
  taxBps: number,
  taxOnService = true,
) => {
  if (
    ![subtotal, serviceBps, taxBps].every(Number.isSafeInteger) ||
    subtotal < 0 ||
    serviceBps < 0 ||
    taxBps < 0 ||
    serviceBps > settingsLimits.maxRateBps ||
    taxBps > settingsLimits.maxRateBps
  )
    throw new Error("Invalid money/rate");
  const service = Math.floor((subtotal * serviceBps + 5000) / 10000);
  const tax = Math.floor(
    ((subtotal + (taxOnService ? service : 0)) * taxBps + 5000) / 10000,
  );
  const total = subtotal + service + tax;
  if (!Number.isSafeInteger(total) || total > 2_000_000_000)
    throw new Error("Total exceeds limit");
  return { subtotal, service, tax, total };
};
export type Amounts = ReturnType<typeof totals>;
