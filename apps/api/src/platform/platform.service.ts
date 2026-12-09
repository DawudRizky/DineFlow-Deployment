import { Injectable, UnauthorizedException, ForbiddenException, ServiceUnavailableException } from "@nestjs/common";
import type { Request, Response } from "express";
import type { Prisma } from "../generated/prisma/client";
import { z, provisionAccountSchema, platformLoginSchema, platformPageSchema, accountStatusSchema, accountActivationSchema, accountRequestSchema } from "@dineflow/contracts";
import { Database } from "../core/database";
import { Commands, ensure, hash, token, audit } from "../core/commands";
import { hashPassword, verifyPassword } from "../auth/passwords";
import { cookieOptions } from "../auth/auth";
import { appLink, openToken, sealToken } from "../auth/link-tokens";
import { requireOutletOwner } from "../workspaces/owner-access";
import type { Identity } from "../auth/auth";
import { verifyTotp } from "./totp";
import { RecoveryService } from "../auth/recovery.service";
export const platformCookie = "platform_admin";
const sessionMs = 4 * 60 * 60 * 1000;
type Actor = {
    id: string;
    name: string;
    email: string;
    sessionId: string;
    expiresAt: Date;
};
@Injectable()
export class PlatformService {
    constructor(private readonly db: Database, private readonly commands: Commands, private readonly recovery: RecoveryService) { }
    async identity(raw?: string): Promise<Actor> {
        if (!raw)
            throw new UnauthorizedException("Silakan login superadmin");
        const s = await this.db.platformAdminSession.findUnique({ where: { tokenHash: hash(raw) }, include: { admin: true } });
        if (!s || !s.admin.active || s.expiresAt <= new Date() || s.credentialVersion !== s.admin.credentialVersion)
            throw new UnauthorizedException("Sesi superadmin tidak valid");
        return { id: s.admin.id, name: s.admin.name, email: s.admin.email, sessionId: s.id, expiresAt: s.expiresAt };
    }
    async actor(req: Request, write = false) {
        const actor = await this.identity(req.cookies?.[platformCookie]);
        if (write && actor.expiresAt.getTime() - (sessionMs - 15 * 60 * 1000) < Date.now())
            throw new UnauthorizedException("Login ulang superadmin sebelum tindakan sensitif");
        return actor;
    }
    async login(input: z.infer<typeof platformLoginSchema>, res: Response) {
        const admin = await this.db.platformAdmin.findUnique({ where: { email: input.email.toLowerCase() } });
        const valid = admin ? await verifyPassword(admin.passwordHash, input.password) : await hashPassword(input.password).then(() => false);
        if (!admin?.active || !valid)
            throw new UnauthorizedException("Kredensial superadmin tidak valid");
        const step = verifyTotp(openToken(admin.encryptedTotpSecret), input.code);
        if (step === null)
            throw new UnauthorizedException("Kredensial superadmin tidak valid");
        const raw = token();
        await this.db.serial(async (tx) => {
            const updated = await tx.platformAdmin.updateMany({ where: { id: admin.id, active: true, credentialVersion: admin.credentialVersion, passwordHash: admin.passwordHash, lastTotpStep: { lt: BigInt(step) } }, data: { lastTotpStep: BigInt(step), lastLoginAt: new Date() } });
            if (updated.count !== 1)
                throw new UnauthorizedException("Kode sudah dipakai atau kredensial berubah");
            await tx.platformAdminSession.create({ data: { adminId: admin.id, credentialVersion: admin.credentialVersion, tokenHash: hash(raw), expiresAt: new Date(Date.now() + sessionMs) } });
            await this.log(tx, admin.id, "platform.login", admin.id);
        });
        res.cookie(platformCookie, raw, { ...cookieOptions(), maxAge: sessionMs });
        return { id: admin.id, name: admin.name, email: admin.email };
    }
    async logout(req: Request, res: Response) {
        const raw = req.cookies?.[platformCookie];
        if (raw)
            await this.db.platformAdminSession.deleteMany({ where: { tokenHash: hash(raw) } });
        res.clearCookie(platformCookie, cookieOptions());
        return { ok: true };
    }
    private log(tx: Prisma.TransactionClient, actorId: string, action: string, entityId: string, reason?: string) {
        return tx.platformAudit.create({ data: { actorId, action, entityId, reason } });
    }
    private async authorize(tx: Prisma.TransactionClient, actor: Actor) {
        const s = await tx.platformAdminSession.findUnique({ where: { id: actor.sessionId }, include: { admin: true } });
        if (!s?.admin.active || s.expiresAt <= new Date() || s.admin.credentialVersion !== s.credentialVersion)
            throw new UnauthorizedException("Sesi superadmin berubah");
    }
    async stats(req: Request) {
        await this.actor(req);
        const [accounts, active, pending, inactive, requests] = await this.db.$transaction([
            this.db.user.count(), this.db.user.count({ where: { active: true, activationPending: false } }), this.db.user.count({ where: { activationPending: true } }), this.db.user.count({ where: { active: false, activationPending: false } }), this.db.accountRequest.count({ where: { status: "PENDING" } }),
        ]);
        return { accounts, active, pending, inactive, requests };
    }
    async accounts(req: Request, query: z.infer<typeof platformPageSchema>) {
        await this.actor(req);
        const where: Prisma.UserWhereInput = {
            ...(query.search ? { OR: [{ email: { contains: query.search, mode: "insensitive" } }, { name: { contains: query.search, mode: "insensitive" } }] } : {}),
            ...(query.status === "PENDING" ? { activationPending: true } : query.status === "ACTIVE" ? { active: true, activationPending: false } : query.status === "INACTIVE" ? { active: false, activationPending: false } : {}),
        };
        const items = await this.db.user.findMany({ where, skip: (query.page - 1) * 25, take: 26, orderBy: { id: "asc" }, select: { id: true, email: true, name: true, active: true, activationPending: true, createdAt: true, lastLoginAt: true } });
        return { items: items.slice(0, 25), hasMore: items.length > 25 };
    }
    async detail(req: Request, id: string) {
        await this.actor(req);
        const user = await this.db.user.findUniqueOrThrow({ where: { id }, select: { id: true, email: true, name: true, active: true, activationPending: true, createdAt: true, lastLoginAt: true, memberships: { select: { role: true, active: true, outlet: { select: { id: true, name: true, organization: { select: { name: true } } } } } }, sessions: { where: { expiresAt: { gt: new Date() } }, select: { id: true, expiresAt: true, outletId: true }, take: 50 }, } });
        const delivery = await this.db.accountActivation.findFirst({ where: { userId: id }, orderBy: { createdAt: "desc" }, select: { createdAt: true, emailRequestedAt: true, expiresAt: true, consumedAt: true, revokedAt: true, deliveredAt: true, attempts: true, nextAttemptAt: true, lastErrorCode: true } });
        return { ...user, activationDelivery: delivery };
    }
    async outlets(req: Request, query: z.infer<typeof platformPageSchema>) {
        await this.actor(req);
        const items = await this.db.outlet.findMany({ where: { ...(query.search ? { OR: [{ name: { contains: query.search, mode: "insensitive" } }, { organization: { name: { contains: query.search, mode: "insensitive" } } }] } : {}) }, select: { id: true, name: true, organization: { select: { name: true } } }, orderBy: { id: "asc" }, skip: (query.page - 1) * 25, take: 26 });
        return { items: items.slice(0, 25), hasMore: items.length > 25 };
    }
    async provision(req: Request, input: z.infer<typeof provisionAccountSchema>, key?: string) {
        const actor = await this.actor(req, true);
        const passwordHash = await hashPassword(token());
        return this.commands.run(`${actor.id}:platform-account`, key, input, async (tx) => {
            const id = await this.createAccount(tx, actor.id, input, passwordHash);
            return { id };
        }, tx => this.authorize(tx, actor));
    }
    private async createAccount(tx: Prisma.TransactionClient, actorId: string, input: z.infer<typeof provisionAccountSchema>, passwordHash: string) {
        const email = input.email.toLowerCase();
        ensure(!(await tx.user.findUnique({ where: { email } })), "Email sudah memiliki akun. Atur akses melalui membership");
        let outletId = input.outletId;
        if (input.business) {
            const organization = await tx.organization.create({ data: { name: input.business.name, modules: [] } });
            const outlet = await tx.outlet.create({ data: { organizationId: organization.id, name: input.business.outletName, slug: input.business.slug } });
            await tx.onboardingState.create({ data: { outletId: outlet.id } });
            outletId = outlet.id;
        }
        ensure(outletId && await tx.outlet.findUnique({ where: { id: outletId } }), "Outlet tidak tersedia");
        const user = await tx.user.create({ data: { email, name: input.name, passwordHash, outletId, role: input.role, active: false, activationPending: true, createdAt: new Date() } });
        // The existing database trigger establishes the default membership; upsert
        // keeps explicit role assignment correct on installations with that trigger.
        await tx.membership.upsert({ where: { userId_outletId: { userId: user.id, outletId } }, create: { userId: user.id, outletId, role: input.role }, update: { role: input.role, active: true } });
        await this.log(tx, actorId, "account.create", user.id);
        if (this.recovery.status().available) {
            await this.issueActivation(tx, user.id, user.credentialVersion, true);
            await this.log(tx, actorId, "account.activation_email_queued", user.id);
        }
        return user.id;
    }
    private async issueActivation(tx: Prisma.TransactionClient, id: string, credentialVersion: number, email: boolean) {
        const raw = token(), url = appLink("/staff/activate", raw);
        await tx.accountActivation.updateMany({ where: { userId: id, consumedAt: null, revokedAt: null }, data: { revokedAt: new Date(), encryptedToken: null } });
        await tx.accountActivation.create({ data: { userId: id, tokenHash: hash(raw), credentialVersion, expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), ...(email ? { encryptedToken: sealToken(raw), emailRequestedAt: new Date() } : {}) } });
        return url;
    }
    async activationEmail(req: Request, id: string) {
        const actor = await this.actor(req, true);
        if (!this.recovery.status().available)
            throw new ServiceUnavailableException("SMTP belum tersedia. Gunakan tautan aktivasi manual.");
        await this.db.serial(async (tx) => {
            await this.authorize(tx, actor);
            const user = await tx.user.findUniqueOrThrow({ where: { id } });
            ensure(user.activationPending, "Akun sudah diaktivasi");
            const recent = await tx.accountActivation.findFirst({ where: { userId: id, emailRequestedAt: { gt: new Date(Date.now() - 60000) }, consumedAt: null, revokedAt: null, expiresAt: { gt: new Date() } } });
            if (recent)
                return;
            await this.issueActivation(tx, id, user.credentialVersion, true);
            await this.log(tx, actor.id, "account.activation_email_queued", id);
        });
        return { queued: true };
    }
    async mailStatus(req: Request) { await this.actor(req); return this.recovery.status(); }
    async activationLink(req: Request, id: string) {
        const actor = await this.actor(req, true);
        const url = await this.db.serial(async (tx) => {
            await this.authorize(tx, actor);
            const user = await tx.user.findUniqueOrThrow({ where: { id } });
            ensure(user.activationPending, "Akun sudah diaktivasi; gunakan pemulihan password");
            const link = await this.issueActivation(tx, id, user.credentialVersion, false);
            await this.log(tx, actor.id, "account.activation_link", id);
            return link;
        });
        return { url, expiresInHours: 24 };
    }
    async activate(input: z.infer<typeof accountActivationSchema>) {
        const passwordHash = await hashPassword(input.password);
        await this.db.serial(async (tx) => {
            const activation = await tx.accountActivation.findUnique({ where: { tokenHash: hash(input.token) } });
            if (!activation || activation.consumedAt || activation.revokedAt || activation.expiresAt <= new Date())
                throw new ForbiddenException("Tautan aktivasi tidak berlaku");
            const user = await tx.user.findUnique({ where: { id: activation.userId } });
            ensure(user?.activationPending && user.credentialVersion === activation.credentialVersion, "Aktivasi sudah tidak berlaku");
            await tx.user.update({ where: { id: user.id }, data: { passwordHash, active: true, activationPending: false, credentialVersion: { increment: 1 } } });
            await tx.accountActivation.update({ where: { id: activation.id }, data: { consumedAt: new Date(), encryptedToken: null } });
            await tx.staffSession.deleteMany({ where: { userId: user.id } });
            await this.log(tx, user.id, "account.activate", user.id);
        });
        return { ok: true };
    }
    async status(req: Request, id: string, input: z.infer<typeof accountStatusSchema>) {
        const actor = await this.actor(req, true);
        await this.db.serial(async (tx) => {
            await this.authorize(tx, actor);
            const user = await tx.user.findUniqueOrThrow({ where: { id } });
            ensure(!user.activationPending, "Akun menunggu aktivasi; gunakan tautan aktivasi");
            if (!input.active) {
                const owners = await tx.membership.findMany({ where: { userId: id, active: true, role: "OWNER" } });
                for (const owner of owners)
                    ensure(await tx.membership.count({ where: { outletId: owner.outletId, role: "OWNER", active: true, userId: { not: id }, user: { active: true } } }), "Owner terakhir outlet tidak dapat dinonaktifkan");
            }
            await tx.user.update({ where: { id }, data: { active: input.active, credentialVersion: { increment: 1 } } });
            await tx.staffSession.deleteMany({ where: { userId: id } });
            await tx.passwordReset.updateMany({ where: { userId: id, consumedAt: null }, data: { revokedAt: new Date(), encryptedToken: null } });
            await this.log(tx, actor.id, input.active ? "account.enable" : "account.disable", id, input.reason);
        });
        return { ok: true };
    }
    async passwordRecovery(req: Request, id: string) {
        const actor = await this.actor(req, true);
        const user = await this.db.user.findUniqueOrThrow({ where: { id } });
        ensure(user.active && !user.activationPending, "Akun harus aktif untuk pemulihan password");
        await this.recovery.request(user.email);
        await this.db.serial(async (tx) => { await this.authorize(tx, actor); await this.log(tx, actor.id, "account.password_recovery_request", id); });
        return { queued: true };
    }
    async revoke(req: Request, id: string) {
        const actor = await this.actor(req, true);
        await this.db.serial(async (tx) => {
            await this.authorize(tx, actor);
            await tx.user.update({ where: { id }, data: { credentialVersion: { increment: 1 } } });
            await tx.staffSession.deleteMany({ where: { userId: id } });
            await tx.passwordReset.updateMany({ where: { userId: id, consumedAt: null }, data: { revokedAt: new Date(), encryptedToken: null } });
            await tx.accountActivation.deleteMany({ where: { userId: id, consumedAt: null } });
            await this.log(tx, actor.id, "account.sessions_revoke", id);
        });
        return { ok: true };
    }
    async requestAccount(user: Identity, input: z.infer<typeof accountRequestSchema>) {
        return this.db.serial(async (tx) => {
            await requireOutletOwner(tx, user);
            const email = input.email.toLowerCase();
            ensure(!(await tx.user.findUnique({ where: { email } })), "Akun sudah tersedia; undang akun tersebut ke outlet");
            const existing = await tx.accountRequest.findUnique({ where: { outletId_email: { outletId: user.outletId, email } } });
            if (existing)
                return existing;
            const request = await tx.accountRequest.create({ data: { ...input, email, outletId: user.outletId, requestedBy: user.id } });
            await audit(tx, user.outletId, user.id, "account.request", request.id);
            return request;
        });
    }
    async ownerRequests(user: Identity) {
        return this.db.serial(async (tx) => { await requireOutletOwner(tx, user); return tx.accountRequest.findMany({ where: { outletId: user.outletId }, orderBy: { createdAt: "desc" }, take: 50 }); });
    }
    async requests(req: Request, page: number) {
        await this.actor(req);
        const items = await this.db.accountRequest.findMany({ where: { status: "PENDING" }, take: 26, skip: (page - 1) * 25, orderBy: { createdAt: "asc" } });
        return { items: items.slice(0, 25), hasMore: items.length > 25 };
    }
    async review(req: Request, id: string, approved: boolean, reason: string) {
        const actor = await this.actor(req, true), passwordHash = approved ? await hashPassword(token()) : "";
        return this.db.serial(async (tx) => {
            await this.authorize(tx, actor);
            const request = await tx.accountRequest.findUniqueOrThrow({ where: { id } });
            ensure(request.status === "PENDING", "Permintaan sudah diproses");
            if (approved) {
                const owner = await tx.membership.findUnique({ where: { userId_outletId: { userId: request.requestedBy, outletId: request.outletId } }, include: { user: true } });
                ensure(owner?.active && owner.role === "OWNER" && owner.user.active, "Owner pengaju sudah tidak berwenang");
            }
            const accountId = approved ? await this.createAccount(tx, actor.id, provisionAccountSchema.parse({ email: request.email, name: request.name, role: request.role, outletId: request.outletId }), passwordHash) : null;
            await tx.accountRequest.update({ where: { id }, data: { status: approved ? "APPROVED" : "REJECTED", reason, reviewedBy: actor.id } });
            await this.log(tx, actor.id, approved ? "account.request_approve" : "account.request_reject", id, reason);
            return { accountId };
        });
    }
    async logs(req: Request, page: number) {
        await this.actor(req);
        const items = await this.db.platformAudit.findMany({ orderBy: { createdAt: "desc" }, skip: (page - 1) * 25, take: 26 });
        return { items: items.slice(0, 25), hasMore: items.length > 25 };
    }
}
