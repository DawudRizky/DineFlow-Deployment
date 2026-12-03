import type { Prisma } from "@prisma/client";
export const orderDetails = {
  lines: true,
  ticket: true,
  correctionTicket: true,
} as const satisfies Prisma.OrderInclude;
