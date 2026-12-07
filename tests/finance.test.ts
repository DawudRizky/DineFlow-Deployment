import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { transactionSchema } from "../packages/contracts/src/finance";
import { postingLines, safeMoney } from "../apps/api/src/finance/posting";
test("financial classifications balance and transfer/settlement retain the correct gross/net amounts", () => {
  const base = {
    accountId: randomUUID(),
    targetAccountId: randomUUID(),
    amount: 100000,
    fee: 0,
    effectiveAt: new Date().toISOString(),
    description: "Test",
    reference: "",
  };
  for (const classification of [
    "INCOME",
    "EXPENSE",
    "OPENING",
    "CAPITAL",
    "WITHDRAWAL",
    "LOAN",
    "REPAYMENT",
    "SALES",
    "FEE",
  ] as const) {
    const input = { ...base, targetAccountId: undefined, classification };
    const lines = postingLines(input, "counterpart");
    assert.equal(
      lines.reduce((s, l) => s + l.amount, 0),
      0,
    );
    assert.equal(
      lines[0].amount,
      ["EXPENSE", "WITHDRAWAL", "REPAYMENT", "FEE"].includes(classification)
        ? -100000
        : 100000,
    );
  }
  assert.deepEqual(
    postingLines(
      { ...base, classification: "SETTLEMENT", fee: 700 },
      "counterpart",
    ).map((l) => l.amount),
    [-100000, 99300, 700],
  );
  assert.deepEqual(
    postingLines({ ...base, classification: "TRANSFER" }, "counterpart").map(
      (l) => l.amount,
    ),
    [-100000, 100000],
  );
  assert.equal(
    transactionSchema.safeParse({
      ...base,
      classification: "TRANSFER",
      targetAccountId: base.accountId,
    }).success,
    false,
  );
  assert.equal(
    transactionSchema.safeParse({
      ...base,
      classification: "INCOME",
      amount: 0.1,
    }).success,
    false,
  );
  assert.equal(
    transactionSchema.safeParse({
      ...base,
      classification: "SETTLEMENT",
      fee: 100000,
    }).success,
    false,
  );
  assert.throws(() => safeMoney(9007199254740992n));
});

test("receipt identity freezes configured fields and rejects unsafe website schemes", async () => {
  const { buildReceiptIdentity, settingsSchema } =
    await import("../packages/contracts/src");
  const settings = settingsSchema.parse({
    name: "Cabang",
    serviceBps: 0,
    taxBps: 0,
    taxOnService: false,
    paperWidth: "58",
    footer: "Terima kasih",
    theme: "forest",
    logoKey: null,
    paymentMethods: ["CASH"],
    receiptName: "Nama khusus",
    receiptAddress: "Jalan Uji",
    receiptShowLogo: false,
  });
  const result = buildReceiptIdentity(settings, {
    name: "Bisnis",
    tagline: "Slogan",
    logoKey: "logo.webp",
  });
  assert.equal(result.name, "Nama khusus");
  assert.equal(result.logoKey, null);
  assert.equal(result.address, "Jalan Uji");
  assert.equal(result.footer, "Slogan - Terima kasih");
  settings.receiptName = "Nama baru";
  assert.equal(result.name, "Nama khusus");
  assert.equal(
    settingsSchema.safeParse({
      ...settings,
      receiptWebsite: "javascript:alert(1)",
    }).success,
    false,
  );
});
