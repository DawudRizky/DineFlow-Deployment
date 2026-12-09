import type { Prisma } from "../generated/prisma/client";
export const menuDetails = {
  groups: { include: { options: true } },
} as const satisfies Prisma.MenuItemInclude;
