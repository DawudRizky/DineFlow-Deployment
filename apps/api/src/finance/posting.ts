import type { FinancialInput } from "@dineflow/contracts";
export function postingLines(input: FinancialInput, counterpartId: string) {
  const {
    classification: c,
    accountId: a,
    targetAccountId: b,
    amount,
    fee,
  } = input;
  if (c === "TRANSFER")
    return [
      { accountId: a, amount: -amount },
      { accountId: b!, amount },
    ];
  if (c === "SETTLEMENT")
    return [
      { accountId: a, amount: -amount },
      { accountId: b!, amount: amount - fee },
      ...(fee ? [{ accountId: counterpartId, amount: fee }] : []),
    ];
  const sign = ["EXPENSE", "WITHDRAWAL", "REPAYMENT", "FEE"].includes(c)
    ? -1
    : 1;
  return [
    { accountId: a, amount: sign * amount },
    { accountId: counterpartId, amount: -sign * amount },
  ];
}
export function safeMoney(value: bigint | number) {
  const result = Number(value);
  if (!Number.isSafeInteger(result))
    throw new Error("Financial aggregate exceeds safe integer range");
  return result;
}
