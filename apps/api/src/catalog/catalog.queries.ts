import type { Prisma } from "@prisma/client";
export const menuDetails = {
  groups: { include: { options: true } },
} as const satisfies Prisma.MenuItemInclude;
