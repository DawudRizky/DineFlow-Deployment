import { Injectable, ForbiddenException } from "@nestjs/common";
import {
  brandingSchema,
  businessSchema,
  roles,
  z,
  accessSettingsSchema,
  effectiveAccess,
} from "@dineflow/contracts";
import { requireOutletOwner } from "./owner-access";
import { validateAccessSettings } from "./access-settings";
import type { Prisma } from "@prisma/client";
import { Database } from "../core/database";
import { Commands, audit, ensure, hash } from "../core/commands";
import { Identity } from "../auth/auth";
import { authCookies } from "../auth/identity-policy";
import type { Request } from "express";
@Injectable()
export class WorkspacesService {
  constructor(
    private readonly db: Database,
    private readonly commands: Commands,
  ) {}
  async access(user: Identity) {
    return this.db.$transaction(async (tx) => {
      await requireOutletOwner(tx, user);
      const members = await tx.membership.findMany({
        where: { outletId: user.outletId },
        include: { user: { select: { id: true, name: true, email: true } } },
        orderBy: { user: { name: "asc" } },
      });
      const accounts = await tx.financialAccount.findMany({
        where: { outletId: user.outletId, type: { not: "COUNTERPART" } },
        select: { id: true, name: true, active: true },
        orderBy: { name: "asc" },
      });
      return {
        members: members.map((m) => ({
          id: m.id,
          role: m.role,
          active: m.active,
          user: m.user,
          customPermissions: m.customPermissions,
          ...effectiveAccess(m),
          revision: m.accessRevision,
        })),
        accounts,
      };
    });
  }
  async saveAccess(
    user: Identity,
    id: string,
    input: z.infer<typeof accessSettingsSchema>,
  ) {
    return this.db.serial(async (tx) => {
      await requireOutletOwner(tx, user);
      const member = await tx.membership.findFirst({
        where: { id, outletId: user.outletId },
        include: { user: { select: { outletId: true } } },
      });
      ensure(member, "Anggota tidak ditemukan");
      ensure(member.role !== "OWNER", "Owner selalu memiliki akses penuh");
      ensure(
        member.accessRevision === input.revision,
        "Pengaturan telah berubah. Muat ulang sebelum menyimpan",
      );
      await validateAccessSettings(tx, user.outletId, member.role, input);
      await tx.membership.update({
        where: { id },
        data: {
          customPermissions: input.customPermissions,
          permissions: input.customPermissions ? input.permissions : [],
          accountScope: input.accountScope,
          accountIds: input.accountIds,
          accessRevision: { increment: 1 },
        },
      });
      await tx.staffSession.deleteMany({
        where: {
          userId: member.userId,
          OR: [
            { outletId: user.outletId },
            ...(member.user.outletId === user.outletId
              ? [{ outletId: null }]
              : []),
          ],
        },
      });
      await audit(
        tx,
        user.outletId,
        user.id,
        "membership.access.update",
        id,
        JSON.stringify(input),
      );
      return { ok: true };
    });
  }
  list(user: Identity) {
    return this.db.membership.findMany({
      where: { userId: user.id, active: true },
      select: {
        outletId: true,
        role: true,
        outlet: { include: { organization: true } },
      },
      orderBy: { outlet: { name: "asc" } },
    });
  }
  async switch(user: Identity, outletId: string, req: Request) {
    const m = await this.db.membership.findUnique({
      where: { userId_outletId: { userId: user.id, outletId } },
    });
    if (!m?.active)
      throw new ForbiddenException("Anda tidak memiliki akses ke outlet ini");
    await this.db.staffSession.update({
      where: { tokenHash: hash(req.cookies[authCookies.staff]) },
      data: { outletId },
    });
    return { ok: true };
  }
  create(user: Identity, input: z.infer<typeof businessSchema>, key?: string) {
    return this.commands.run(`${user.id}:workspace`, key, input, async (tx) => {
      const organization = await tx.organization.create({
        data: {
          name: input.name,
          businessType: input.businessType,
          modules: [],
        },
      });
      return this.provisionOutlet(
        tx,
        user,
        organization.id,
        input.outletName,
        input.slug,
      );
    });
  }
  async provisionOutlet(
    tx: Prisma.TransactionClient,
    user: Identity,
    organizationId: string,
    name: string,
    slug: string,
  ) {
    const outlet = await tx.outlet.create({
      data: { organizationId, name, slug },
    });
    await tx.onboardingState.create({ data: { outletId: outlet.id } });
    await tx.membership.create({
      data: { userId: user.id, outletId: outlet.id, role: "OWNER" },
    });
    await audit(tx, outlet.id, user.id, "workspace.create", outlet.id);
    return outlet;
  }
  outlet(user: Identity, input: { name: string; slug: string }, key?: string) {
    return this.commands.run(
      `${user.id}:${user.outletId}:outlet`,
      key,
      input,
      async (tx) => {
        const current = await tx.outlet.findUniqueOrThrow({
          where: { id: user.outletId },
        });
        return this.provisionOutlet(
          tx,
          user,
          current.organizationId,
          input.name,
          input.slug,
        );
      },
    );
  }
  async settings(user: Identity, input: z.infer<typeof brandingSchema>) {
    return this.db.serial(async (tx) => {
      const outlet = await tx.outlet.findUniqueOrThrow({
        where: { id: user.outletId },
      });
      for (const key of [input.logoKey, input.coverKey].filter(Boolean)) {
        ensure(
          await tx.audit.findFirst({
            where: {
              outletId: {
                in: (
                  await tx.outlet.findMany({
                    where: { organizationId: outlet.organizationId },
                    select: { id: true },
                  })
                ).map((o) => o.id),
              },
              action: "image.upload",
              entityId: key!,
            },
          }),
          "Gunakan gambar yang diunggah melalui outlet aktif",
        );
      }
      const result = await tx.organization.update({
        where: { id: outlet.organizationId },
        data: input,
      });
      await audit(tx, outlet.id, user.id, "business.settings", result.id);
      return result;
    });
  }
  members(user: Identity) {
    return this.db.membership.findMany({
      where: { outletId: user.outletId },
      select: {
        id: true,
        role: true,
        active: true,
        user: { select: { id: true, name: true, email: true } },
      },
      orderBy: { user: { name: "asc" } },
    });
  }
  async member(
    user: Identity,
    input: { email: string; role: (typeof roles)[number]; active: boolean },
  ) {
    return this.db.serial(async (tx) => {
      await requireOutletOwner(tx, user);
      const target = await tx.user.findUnique({
        where: { email: input.email.trim().toLowerCase() },
      });
      ensure(
        target?.active,
        "Pengguna harus memiliki akun aktif terlebih dahulu",
      );
      const current = await tx.membership.findUnique({
        where: {
          userId_outletId: { userId: target.id, outletId: user.outletId },
        },
      });
      if (
        current?.active &&
        current.role === "OWNER" &&
        (!input.active || input.role !== "OWNER")
      )
        ensure(
          await tx.membership.count({
            where: {
              outletId: user.outletId,
              active: true,
              role: "OWNER",
              id: { not: current.id },
              user: { active: true },
            },
          }),
          "Owner terakhir tidak dapat dinonaktifkan",
        );
      // Membership revocation never disables the global account or another outlet.

      await tx.invitation.updateMany({
        where: {
          outletId: user.outletId,
          OR: [{ email: target.email }, { createdBy: target.id }],
          acceptedAt: null,
          revokedAt: null,
        },
        data: { revokedAt: new Date(), encryptedToken: null },
      });
      const result = await tx.membership.upsert({
        where: {
          userId_outletId: { userId: target.id, outletId: user.outletId },
        },
        create: {
          userId: target.id,
          outletId: user.outletId,
          role: input.role,
          active: input.active,
        },
        update: { role: input.role, active: input.active },
      });
      if (!input.active)
        await tx.staffSession.deleteMany({
          where: {
            userId: target.id,
            OR: [
              { outletId: user.outletId },
              ...(target.outletId === user.outletId
                ? [{ outletId: null }]
                : []),
            ],
          },
        });
      await audit(tx, user.outletId, user.id, "membership.update", result.id);
      return result;
    });
  }
}
