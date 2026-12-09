import {
  rolePermissions,
  type invitationAccessSchema,
  type z,
} from "@dineflow/contracts";
import type { Prisma } from "../generated/prisma/client";
import { ensure } from "../core/commands";
export async function validateAccessSettings(
  tx: Prisma.TransactionClient,
  outletId: string,
  role: string,
  input: z.infer<typeof invitationAccessSchema>,
) {
  ensure(
    role !== "OWNER" ||
      (!input.customPermissions && input.accountScope === "ALL"),
    "Owner selalu memiliki akses penuh",
  );
  const defaults = rolePermissions(role);
  ensure(
    !input.customPermissions ||
      input.permissions.every((p) => defaults.includes(p)),
    "Izin melebihi peran anggota. Ubah peran terlebih dahulu",
  );
  ensure(
    (await tx.financialAccount.count({
      where: {
        id: { in: input.accountIds },
        outletId,
        type: { not: "COUNTERPART" },
      },
    })) === input.accountIds.length,
    "Pilih akun keuangan dari outlet aktif",
  );
}
