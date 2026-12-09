import type { Prisma } from "../generated/prisma/client";
import { ensure } from "../core/commands";

/** Branding and homepage assets are public, but may only be assigned by their business. */
export async function requireBusinessImages(
  tx: Prisma.TransactionClient,
  organizationId: string,
  values: readonly (string | null)[],
) {
  const keys = [...new Set(values.filter((key): key is string => !!key))];
  if (!keys.length) return;
  const outlets = await tx.outlet.findMany({ where: { organizationId }, select: { id: true } });
  const owned = await tx.audit.findMany({
    where: { action: "image.upload", entityId: { in: keys }, outletId: { in: outlets.map(outlet => outlet.id) } },
    select: { entityId: true },
  });
  ensure(keys.every(key => owned.some(upload => upload.entityId === key)), "Gunakan gambar yang diunggah untuk bisnis ini");
}
