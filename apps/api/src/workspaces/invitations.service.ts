import { Injectable, UnauthorizedException } from "@nestjs/common";
import type { Request, Response } from "express";
import type { Prisma } from "@prisma/client";
import {
  invitationSchema,
  invitationAccessSchema,
  acceptInvitationSchema,
  z,
} from "@dineflow/contracts";
import { AuthService, Identity } from "../auth/auth";
import { authCookies, normalizeEmail } from "../auth/identity-policy";
import { hashPassword } from "../auth/passwords";
import { appLink, linkKey, sealToken, openToken } from "../auth/link-tokens";
import { Database } from "../core/database";
import { Commands, audit, ensure, hash, token } from "../core/commands";
import { validateAccessSettings } from "./access-settings";
import { requireOutletOwner } from "./owner-access";
@Injectable()
export class InvitationsService {
  constructor(
    private readonly db: Database,
    private readonly commands: Commands,
    private readonly auth: AuthService,
  ) {}
  list(user: Identity) {
    return this.db.invitation.findMany({
      where: { outletId: user.outletId },
      select: {
        id: true,
        email: true,
        role: true,
        createdAt: true,
        expiresAt: true,
        acceptedAt: true,
        revokedAt: true,
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
  }
  async create(
    user: Identity,
    input: z.infer<typeof invitationSchema>,
    key?: string,
  ) {
    linkKey();
    const email = normalizeEmail(input.email);
    const result = await this.commands.run(
      `${user.id}:${user.outletId}:invite`,
      key,
      { ...input, email },
      async (tx) => {
        await requireOutletOwner(tx, user);
        const outlet = await tx.outlet.findUniqueOrThrow({
          where: { id: user.outletId },
        });
        ensure(
          !(await tx.membership.findFirst({
            where: { outletId: user.outletId, active: true, user: { email } },
          })),
          "Pengguna sudah memiliki akses aktif ke outlet ini",
        );
        await tx.invitation.updateMany({
          where: {
            outletId: user.outletId,
            email,
            acceptedAt: null,
            revokedAt: null,
          },
          data: { revokedAt: new Date(), encryptedToken: null },
        });
        if (input.access)
          await validateAccessSettings(tx, outlet.id, input.role, input.access);
        const raw = token();
        const invite = await tx.invitation.create({
          data: {
            organizationId: outlet.organizationId,
            outletId: outlet.id,
            email,
            role: input.role,
            accessPolicy: input.access,
            createdBy: user.id,
            tokenHash: hash(raw),
            encryptedToken: sealToken(raw),
            expiresAt: new Date(Date.now() + 72 * 3600000),
          },
        });
        await audit(tx, outlet.id, user.id, "invitation.create", invite.id);
        return { id: invite.id };
      },
    );
    return this.link(user, result.id);
  }
  async link(user: Identity, id: string) {
    return this.db.serial(async (tx) => {
      await requireOutletOwner(tx, user);
      const invite = await tx.invitation.findFirst({
        where: { id, outletId: user.outletId },
      });
      ensure(
        invite &&
          !invite.acceptedAt &&
          !invite.revokedAt &&
          invite.expiresAt > new Date() &&
          invite.encryptedToken,
        "Undangan tidak aktif; buat undangan baru",
      );
      return {
        id: invite.id,
        url: appLink("/staff/invitation", openToken(invite.encryptedToken)),
        expiresAt: invite.expiresAt,
      };
    });
  }
  async revoke(user: Identity, id: string) {
    return this.db.serial(async (tx) => {
      await requireOutletOwner(tx, user);
      const invite = await tx.invitation.findFirst({
        where: { id, outletId: user.outletId },
      });
      ensure(
        invite && !invite.acceptedAt,
        "Undangan tidak ditemukan atau sudah diterima",
      );
      await tx.invitation.update({
        where: { id },
        data: { revokedAt: new Date(), encryptedToken: null },
      });
      await audit(tx, user.outletId, user.id, "invitation.revoke", id);
      return { ok: true };
    });
  }
  async valid(tx: Prisma.TransactionClient, raw: string) {
    const invite = await tx.invitation.findUnique({
      where: { tokenHash: hash(raw) },
      include: { outlet: { include: { organization: true } } },
    });
    ensure(
      invite &&
        !invite.acceptedAt &&
        !invite.revokedAt &&
        invite.expiresAt > new Date(),
      "Undangan tidak valid, sudah dipakai, dicabut, atau kedaluwarsa",
    );
    const owner = await tx.membership.findUnique({
      where: {
        userId_outletId: {
          userId: invite.createdBy,
          outletId: invite.outletId,
        },
      },
      include: { user: { select: { active: true } } },
    });
    ensure(
      owner?.active && owner.user.active && owner.role === "OWNER",
      "Pengundang tidak lagi memiliki akses owner",
    );
    return invite;
  }
  inspect(raw: string) {
    return this.db.serial(async (tx) => {
      const invite = await this.valid(tx, raw);
      return {
        email: invite.email,
        role: invite.role,
        businessName: invite.outlet.organization.name,
        outletName: invite.outlet.name,
        existingAccount: !!(await tx.user.findUnique({
          where: { email: invite.email },
          select: { id: true },
        })),
      };
    });
  }
  async accept(
    input: z.infer<typeof acceptInvitationSchema>,
    req: Request,
    res: Response,
  ) {
    const target = await this.db.serial((tx) => this.valid(tx, input.token));
    const existing = await this.db.user.findUnique({
      where: { email: target.email },
    });
    const verified =
      existing && input.password
        ? await this.auth.credentials(target.email, input.password)
        : null;
    if (!existing)
      ensure(
        input.name && input.password && input.password.length >= 12,
        "Akun baru memerlukan nama dan kata sandi minimal 12 karakter",
      );
    const passwordHash =
      !existing && input.password ? await hashPassword(input.password) : null;
    const result = await this.db.serial(async (tx) => {
      const invite = await this.valid(tx, input.token);
      let user = await tx.user.findUnique({ where: { email: invite.email } });
      const isNew = !user;
      if (user) {
        const raw = req.cookies?.[authCookies.staff];
        const session = raw
          ? await tx.staffSession.findUnique({
              where: { tokenHash: hash(raw) },
            })
          : null;
        const validProof =
          verified &&
          verified.id === user.id &&
          verified.passwordHash === user.passwordHash &&
          verified.credentialVersion === user.credentialVersion;
        const validSession =
          session &&
          session.userId === user.id &&
          session.expiresAt > new Date() &&
          session.credentialVersion === user.credentialVersion;
        if (!user.active || (input.password ? !validProof : !validSession))
          throw new UnauthorizedException(
            "Gunakan kata sandi atau sesi akun penerima undangan",
          );
        ensure(
          !input.name,
          "Nama akun yang sudah ada tidak diubah melalui undangan",
        );
        ensure(
          !(await tx.membership.findFirst({
            where: { userId: user.id, outletId: invite.outletId, active: true },
          })),
          "Akses outlet sudah aktif; undangan tidak mengubah peran yang sudah ada",
        );
        if (!input.password && session)
          await tx.staffSession.update({
            where: { id: session.id },
            data: { outletId: invite.outletId },
          });
      } else {
        ensure(
          input.name && passwordHash,
          "Isi nama dan kata sandi untuk membuat akun undangan",
        );
        user = await tx.user.create({
          data: {
            email: invite.email,
            name: input.name,
            passwordHash,
            outletId: invite.outletId,
            role: invite.role,
          },
        });
      }
      const access = invite.accessPolicy
        ? invitationAccessSchema.parse(invite.accessPolicy)
        : {
            customPermissions: false,
            permissions: [],
            accountScope: "ALL" as const,
            accountIds: [],
          };
      await validateAccessSettings(tx, invite.outletId, invite.role, access);
      await tx.membership.upsert({
        where: {
          userId_outletId: { userId: user.id, outletId: invite.outletId },
        },
        create: {
          userId: user.id,
          outletId: invite.outletId,
          role: invite.role,
          ...access,
        },
        update: {
          role: invite.role,
          active: true,
          ...access,
          accessRevision: { increment: 1 },
        },
      });
      await tx.invitation.update({
        where: { id: invite.id },
        data: { acceptedAt: new Date(), encryptedToken: null },
      });
      await audit(tx, invite.outletId, user.id, "invitation.accept", invite.id);
      return {
        email: invite.email,
        outletId: invite.outletId,
        passwordLogin: isNew || !!input.password,
      };
    });
    if (result.passwordLogin)
      return this.auth.login(
        result.email,
        input.password!,
        res,
        result.outletId,
      );
    return this.auth.identity(req.cookies[authCookies.staff]);
  }
}
