export const orderLimits = {
  minQuantity: 1,
  maxQuantity: 50,
  maxLines: 50,
  maxModifiers: 20,
  noteLength: 300,
  maxSubtotal: 100_000_000,
} as const;
export const reasonLimits = { min: 3, max: 300 } as const;
export const modifierLimits = {
  nameLength: 80,
  maxPrice: 1_000_000,
  maxGroups: 10,
  maxOptions: 20,
  maxSelections: 10,
} as const;
export const paginationLimits = {
  queue: 200,
  history: 50,
  audit: 200,
  maxPage: 10000,
} as const;
export const sessionLifetimes = {
  staff: 8 * 3600_000,
  guest: 24 * 3600_000,
  joinCode: 12 * 3600_000,
} as const;
export const imageUploadPolicy = {
  field: "image",
  maxBytes: 5 * 1024 * 1024,
  maxPixels: 20_000_000,
  formats: ["jpeg", "png", "webp"],
  maxDimension: 1000,
  quality: 82,
} as const;
export const imageAccept = imageUploadPolicy.formats
  .map((format) => `image/${format}`)
  .join(",");
export const activeSessionStatuses = ["OPEN", "BILLING"] as const;
export const isActiveSession = (status: string) =>
  activeSessionStatuses.some((active) => active === status);
export const voidedOrderStatuses = ["REJECTED", "CANCELLED"] as const;
export const isVoidedOrder = (status: string) =>
  voidedOrderStatuses.some((value) => value === status);
export const printOutcomeOptions = [
  { value: "CONFIRMED", label: "Ya, berhasil" },
  { value: "FAILED", label: "Gagal" },
  { value: "UNKNOWN", label: "Belum tahu" },
] as const;
export type PrintOutcome = (typeof printOutcomeOptions)[number]["value"];
export const printOutcomes = printOutcomeOptions.map(
  (option) => option.value,
) as [PrintOutcome, ...PrintOutcome[]];
export const isPrintOutcome = (status: string): status is PrintOutcome =>
  printOutcomes.some((value) => value === status);
export const isNonVoidBill = (bill: { status: string }) =>
  bill.status !== "VOID";
export const menuLimits = {
  price: 10_000_000,
  sortOrder: 10000,
  description: 500,
} as const;
export const staffPasswordLimits = { min: 12, max: 200 } as const;
export const tableLimits = { label: 40 } as const;
export const settingsLimits = { footer: 200, maxRateBps: 10000 } as const;
export const paymentLimits = { reference: 120 } as const;
export const joinCodePolicy = {
  minLength: 4,
  maxLength: 12,
  digits: 6,
} as const;
export const paperWidths = ["58", "80"] as const;
export const themes = ["forest", "caramel"] as const;
export const themeLabels: Record<(typeof themes)[number], string> = {
  forest: "Forest — hijau artisan",
  caramel: "Caramel — hangat",
};
export const imageFormatLabel = (format: string) =>
  format === "webp" ? "WebP" : format.toUpperCase();
export const imageFormatLabels =
  imageUploadPolicy.formats.map(imageFormatLabel);
export const imageSizeLabel = `${imageUploadPolicy.maxBytes / (1024 * 1024)} MB`;
export const imagePixelLabel = `${imageUploadPolicy.maxPixels / 1_000_000} megapiksel`;
export const joinCodeHours = sessionLifetimes.joinCode / 3600_000;
