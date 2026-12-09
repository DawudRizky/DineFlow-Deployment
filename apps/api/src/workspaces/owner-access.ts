import type { Prisma } from "../generated/prisma/client";
import { ForbiddenException } from "@nestjs/common";
import type { Identity } from "../auth/auth";
export async function requireOutletOwner(
  tx: Prisma.TransactionClient,
  user: Identity,
) {
  const membership = await tx.membership.findUnique({
    where: { userId_outletId: { userId: user.id, outletId: user.outletId } },
    include: { user: { select: { active: true } } },
  });
  if (
    !membership?.active ||
    !membership.user.active ||
    membership.role !== "OWNER"
  )
    throw new ForbiddenException(
      "Akses owner tidak lagi tersedia untuk outlet ini",
    );
}
