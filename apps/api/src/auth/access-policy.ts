import { ForbiddenException } from "@nestjs/common";
import {
  effectiveAccess,
  type AccessPolicy,
  type Permission,
} from "@dineflow/contracts";
import type { Prisma } from "../generated/prisma/client";
import type { Identity } from "./auth";
export async function currentAccess(
  tx: Pick<Prisma.TransactionClient, "membership">,
  user: Identity,
  permission?: Permission,
) {
  const m = await tx.membership.findUnique({
    where: { userId_outletId: { userId: user.id, outletId: user.outletId } },
    include: { user: { select: { active: true } } },
  });
  if (!m?.active || !m.user.active)
    throw new ForbiddenException("Akses outlet tidak tersedia");
  const policy = effectiveAccess(m);
  if (permission && !policy.permissions.includes(permission))
    throw new ForbiddenException("Izin tindakan ini tidak tersedia");
  return policy;
}
export function assertAccounts(policy: AccessPolicy, ids: string[]) {
  if (
    policy.accountScope === "SELECTED" &&
    ids.some((id) => !policy.accountIds.includes(id))
  )
    throw new ForbiddenException("Akun berada di luar cakupan akses Anda");
}
export const accountFilter = (
  p: AccessPolicy,
): Prisma.FinancialAccountWhereInput =>
  p.accountScope === "ALL" ? {} : { id: { in: p.accountIds } };
export const visibleJournal = (p: AccessPolicy): Prisma.JournalWhereInput =>
  p.accountScope === "ALL"
    ? {}
    : { entries: { some: { accountId: { in: p.accountIds } } } };
export const fullJournal = (p: AccessPolicy): Prisma.JournalWhereInput =>
  p.accountScope === "ALL"
    ? {}
    : {
        entries: {
          none: {
            account: { type: { not: "COUNTERPART" } },
            accountId: { notIn: p.accountIds },
          },
        },
      };
