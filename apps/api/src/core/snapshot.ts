import type { Prisma } from "@prisma/client";

/** Preserve existing JSON wire semantics (including Date -> ISO string). */
export const jsonSnapshot = (value: unknown): Prisma.InputJsonValue =>
  JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
