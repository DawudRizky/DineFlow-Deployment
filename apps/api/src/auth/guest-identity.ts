import type { Prisma } from "../generated/prisma/client";
import { hash } from "../core/commands";

/** Shared by HTTP, socket and join reuse; expiry is exclusive. */
export async function resolveGuest(
  db: Pick<Prisma.TransactionClient, "guest">,
  raw?: string,
  now = new Date(),
) {
  if (!raw) return null;
  const guest = await db.guest.findUnique({
    where: { tokenHash: hash(raw) },
    include: { session: true },
  });
  return guest && guest.expiresAt > now ? guest : null;
}
