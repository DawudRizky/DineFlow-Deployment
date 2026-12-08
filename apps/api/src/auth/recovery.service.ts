import { Injectable, OnModuleInit, OnModuleDestroy, ServiceUnavailableException, } from "@nestjs/common";
import nodemailer from "nodemailer";
import type { Prisma } from "@prisma/client";
import { z } from "@dineflow/contracts";
import { Database } from "../core/database";
import { audit, ensure, hash, token } from "../core/commands";
import { normalizeEmail } from "./identity-policy";
import { hashPassword } from "./passwords";
import { appLink, linkKey, sealToken, openToken } from "./link-tokens";
@Injectable()
export class RecoveryService implements OnModuleInit, OnModuleDestroy {
    private timer?: ReturnType<typeof setInterval>;
    private busy = false;
    private lastCleanup = 0;
    constructor(private readonly db: Database) { }
    configuration() {
        try {
            linkKey();
            appLink("/staff/reset-password", "check");
        }
        catch {
            return null;
        }
        const from = z.string().email().safeParse(process.env.SMTP_FROM);
        const port = Number(process.env.SMTP_PORT ?? 587);
        if (!process.env.SMTP_HOST ||
            !from.success ||
            !Number.isInteger(port) ||
            port < 1 ||
            port > 65535)
            return null;
        const secure = process.env.SMTP_SECURE === "true" || port === 465;
        if (Boolean(process.env.SMTP_USER) !== Boolean(process.env.SMTP_PASSWORD))
            return null;
        return {
            from: from.data,
            host: process.env.SMTP_HOST,
            port,
            secure,
            requireTLS: process.env.NODE_ENV === "production" ||
                process.env.SMTP_REQUIRE_TLS !== "false",
            auth: process.env.SMTP_USER
                ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }
                : undefined,
        };
    }
    status() {
        return { available: !!this.configuration() };
    }
    async request(email: string) {
        if (!this.configuration())
            throw new ServiceUnavailableException("Email pemulihan belum diaktifkan. Hubungi owner atau administrator aplikasi");
        const started = Date.now();
        await this.db.serial(async (tx) => {
            const user = await tx.user.findUnique({
                where: { email: normalizeEmail(email) },
            });
            if (!user?.active)
                return;
            const recent = await tx.passwordReset.findFirst({
                where: {
                    userId: user.id,
                    createdAt: { gt: new Date(Date.now() - 60000) },
                },
            });
            if (recent)
                return;
            await tx.passwordReset.updateMany({
                where: { userId: user.id, consumedAt: null, revokedAt: null },
                data: { revokedAt: new Date(), encryptedToken: null },
            });
            const raw = token();
            await tx.passwordReset.create({
                data: {
                    userId: user.id,
                    tokenHash: hash(raw),
                    encryptedToken: sealToken(raw),
                    credentialVersion: user.credentialVersion,
                    expiresAt: new Date(Date.now() + 30 * 60000),
                },
            });
        });
        await new Promise((resolve) => setTimeout(resolve, Math.max(0, 250 - (Date.now() - started))));
        return {
            message: "Jika alamat terdaftar, instruksi pemulihan akan dikirim. Periksa inbox dan folder spam.",
        };
    }
    async reset(raw: string, password: string) {
        const passwordHash = await hashPassword(password);
        return this.db.serial(async (tx) => {
            const reset = await tx.passwordReset.findUnique({
                where: { tokenHash: hash(raw) },
                include: { user: true },
            });
            ensure(reset &&
                !reset.consumedAt &&
                !reset.revokedAt &&
                reset.expiresAt > new Date() &&
                reset.user.active &&
                reset.credentialVersion === reset.user.credentialVersion, "Tautan pemulihan tidak valid, sudah dipakai, atau kedaluwarsa");
            await tx.user.update({
                where: { id: reset.userId },
                data: { passwordHash, credentialVersion: { increment: 1 } },
            });
            await tx.staffSession.deleteMany({ where: { userId: reset.userId } });
            await tx.passwordReset.update({
                where: { id: reset.id },
                data: { consumedAt: new Date(), encryptedToken: null },
            });
            await tx.passwordReset.updateMany({
                where: {
                    userId: reset.userId,
                    id: { not: reset.id },
                    consumedAt: null,
                    revokedAt: null,
                },
                data: { revokedAt: new Date(), encryptedToken: null },
            });
            await audit(tx, reset.user.outletId, reset.userId, "auth.password.reset", reset.userId);
            return { ok: true };
        });
    }
    onModuleInit() {
        this.timer = setInterval(() => void this.deliver(), 1000);
    }
    onModuleDestroy() {
        clearInterval(this.timer);
    }
    private updateJob(kind: "reset" | "activation", id: string, data: Pick<Prisma.PasswordResetUpdateManyMutationInput, "encryptedToken" | "revokedAt" | "deliveredAt" | "attempts" | "nextAttemptAt" | "lastErrorCode" | "deliveryLeaseUntil">, lease?: Date) {
        const where = { id, revokedAt: null, consumedAt: null, deliveredAt: null, ...(lease ? { deliveryLeaseUntil: lease } : {}) };
        return kind === "reset" ? this.db.passwordReset.updateMany({ where, data }) : this.db.accountActivation.updateMany({ where, data });
    }
    async deliver() {
        if (this.busy)
            return;
        this.busy = true;
        let transport: ReturnType<typeof nodemailer.createTransport> | undefined;
        try {
            if (Date.now() - this.lastCleanup > 60000) {
                await this.db.passwordReset.updateMany({
                    where: {
                        expiresAt: { lte: new Date() },
                        encryptedToken: { not: null },
                    },
                    data: { encryptedToken: null },
                });
                await this.db.accountActivation.updateMany({ where: { expiresAt: { lte: new Date() }, encryptedToken: { not: null } }, data: { encryptedToken: null } });
                // Recover a worker crash on the final claimed attempt without retaining
                // a decryptable token or leaving a permanently queued message.
                const abandoned = { deliveredAt: null, revokedAt: null, consumedAt: null, attempts: { gte: 3 }, deliveryLeaseUntil: { lte: new Date() } };
                const failed = { encryptedToken: null, revokedAt: new Date(), deliveryLeaseUntil: null, lastErrorCode: "DELIVERY_FAILED" };
                await this.db.passwordReset.updateMany({ where: abandoned, data: failed });
                await this.db.accountActivation.updateMany({ where: abandoned, data: failed });
                await this.db.invitation.updateMany({
                    where: {
                        expiresAt: { lte: new Date() },
                        encryptedToken: { not: null },
                    },
                    data: { encryptedToken: null },
                });
                this.lastCleanup = Date.now();
            }
            const config = this.configuration();
            if (!config)
                return;
            const now = new Date();
            const eligible = {
                deliveredAt: null,
                revokedAt: null,
                consumedAt: null,
                encryptedToken: { not: null },
                expiresAt: { gt: now },
                nextAttemptAt: { lte: now },
                attempts: { lt: 3 },
                OR: [{ deliveryLeaseUntil: null }, { deliveryLeaseUntil: { lte: now } }],
            };
            const [resets, activations] = await Promise.all([
                this.db.passwordReset.findMany({
                    where: eligible,
                    orderBy: { createdAt: "asc" },
                    take: 3,
                }), this.db.accountActivation.findMany({ where: eligible, orderBy: { createdAt: "asc" }, take: 3 })
            ]);
            const pending = [...resets.map(r => ({ ...r, kind: "reset" as const })), ...activations.map(r => ({ ...r, kind: "activation" as const }))].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime()).slice(0, 3);
            if (!pending.length)
                return;
            const { from, ...smtp } = config;
            transport = nodemailer.createTransport({
                ...smtp,
                connectionTimeout: 10000,
                greetingTimeout: 10000,
                socketTimeout: 15000,
                disableFileAccess: true,
                disableUrlAccess: true,
                logger: false,
                debug: false,
            });
            for (const reset of pending) {
                const lease = new Date(Date.now() + 90000);
                const claim = { where: { ...eligible, id: reset.id }, data: { deliveryLeaseUntil: lease, attempts: { increment: 1 } } };
                const claimed = reset.kind === "reset" ? await this.db.passwordReset.updateMany(claim) : await this.db.accountActivation.updateMany(claim);
                if (!claimed.count)
                    continue;
                const user = await this.db.user.findUnique({ where: { id: reset.userId }, select: { email: true, active: true, activationPending: true, credentialVersion: true } });
                if (reset.expiresAt <= new Date() || !user || (reset.kind === "activation" ? !user.activationPending : !user.active) ||
                    reset.credentialVersion !== user.credentialVersion) {
                    await this.updateJob(reset.kind, reset.id, { revokedAt: new Date(), encryptedToken: null, deliveryLeaseUntil: null }, lease);
                    continue;
                }
                try {
                    const link = appLink(reset.kind === "activation" ? "/staff/activate" : "/staff/reset-password", openToken(reset.encryptedToken!));
                    const sent = await transport.sendMail({
                        from,
                        to: user.email,
                        subject: `${process.env.PLATFORM_NAME || "Flowbase"}: ${reset.kind === "activation" ? "aktivasi akun" : "pemulihan kata sandi"}`,
                        text: reset.kind === "activation" ? `Administrator platform telah membuat akun untuk Anda. Tentukan kata sandi melalui tautan berikut dalam 24 jam:\n${link}\n\nTautan hanya dapat dipakai sekali. Jika Anda tidak mengenali akun ini, abaikan pesan dan hubungi pengelola platform.` : `Gunakan tautan berikut dalam 30 menit untuk mengganti kata sandi:\n${link}\n\nJika Anda tidak meminta pemulihan, abaikan pesan ini. Tautan hanya dapat dipakai sekali.`,
                    });
                    if (!sent.accepted?.length)
                        throw new Error("SMTP rejected");
                    await this.updateJob(reset.kind, reset.id, {
                        deliveredAt: new Date(),
                        encryptedToken: null,
                        lastErrorCode: null,
                        deliveryLeaseUntil: null,
                    }, lease);
                }
                catch {
                    await this.updateJob(reset.kind, reset.id, {
                        deliveryLeaseUntil: null,
                        nextAttemptAt: new Date(Date.now() + 60000),
                        lastErrorCode: "DELIVERY_FAILED",
                        ...(reset.attempts >= 2
                            ? { encryptedToken: null, revokedAt: new Date() }
                            : {}),
                    }, lease);
                }
            }
        }
        catch {
            /* The queue remains retryable; never log message bodies or credentials. */
        }
        finally {
            transport?.close();
            this.busy = false;
        }
    }
}
