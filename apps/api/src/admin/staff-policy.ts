import type { Prisma, User } from "../generated/prisma/client";
import { ensure } from "../core/commands";

// Caller must invoke this inside the same serializable transaction as its update.
export async function ensureOwnerRemains(
  tx: Prisma.TransactionClient,
  current: Pick<User, "id" | "outletId" | "role" | "active">,
  next: { role?: string; active?: boolean },
) {
  if (current.role !== "OWNER" || !current.active) return;
  if (
    (next.role ?? current.role) === "OWNER" &&
    (next.active ?? current.active)
  )
    return;
  const otherOwners = await tx.membership.count({
    where: {
      outletId: current.outletId,
      role: "OWNER",
      active: true,
      userId: { not: current.id },
      user: { active: true },
    },
  });
  ensure(otherOwners > 0, "Owner terakhir harus tetap aktif");
}
