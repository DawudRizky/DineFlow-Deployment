import { Injectable, OnModuleInit, OnModuleDestroy } from "@nestjs/common";
import nodemailer from "nodemailer";
import type { Prisma, Feedback } from "../generated/prisma/client";
import { Database } from "../core/database";
import { appLink, openToken } from "./link-tokens";
import { mailConfiguration } from "./mail-configuration";
@Injectable()
export class AccountMailWorker implements OnModuleInit, OnModuleDestroy {
    private timer?: ReturnType<typeof setTimeout>;
    private running = false;
    private busy = false;
    private lastCleanup = 0;
    constructor(private readonly db: Database) { }
    onModuleInit() {
        this.running = true;
        this.schedule(1000);
    }
    onModuleDestroy() {
        this.running = false;
        clearTimeout(this.timer);
    }
    private schedule(delay: number) {
        if (!this.running) return;
        this.timer = setTimeout(async () => {
            const hadWork = await this.deliver();
            this.schedule(hadWork ? 1000 : Math.min(delay * 2, 4000));
        }, delay);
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
                await this.db.captchaRedemption.deleteMany({where:{expiresAt:{lt:new Date(Date.now()-60*60*1000)}}});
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
                await this.db.feedback.updateMany({ where: { deliveredAt: null, failedAt: null, attempts: { gte: 3 }, deliveryLeaseUntil: { lte: new Date() } }, data: { failedAt: new Date(), deliveryLeaseUntil: null, lastErrorCode: "DELIVERY_FAILED" } });
                await this.db.invitation.updateMany({
                    where: {
                        expiresAt: { lte: new Date() },
                        encryptedToken: { not: null },
                    },
                    data: { encryptedToken: null },
                });
                this.lastCleanup = Date.now();
            }
            const config = mailConfiguration();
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
            const feedbackEligible = { deliveredAt: null, failedAt: null, attempts: { lt: 3 }, nextAttemptAt: { lte: now }, OR: [{ deliveryLeaseUntil: null }, { deliveryLeaseUntil: { lte: now } }] };
            const [resets, activations, feedback] = await Promise.all([
                this.db.passwordReset.findMany({
                    where: eligible,
                    orderBy: { createdAt: "asc" },
                    take: 3,
                }), this.db.accountActivation.findMany({ where: eligible, orderBy: { createdAt: "asc" }, take: 3 }),
                this.db.feedback.findMany({ where: feedbackEligible, orderBy: { createdAt: "asc" }, take: 3 })
            ]);
            const critical = [...resets.map(r => ({ ...r, kind: "reset" as const })), ...activations.map(r => ({ ...r, kind: "activation" as const }))].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime()).slice(0, feedback.length ? 2 : 3);
            const pending = [...critical, ...feedback.slice(0, 3 - critical.length).map(r => ({ ...r, kind: "feedback" as const }))];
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
                if (reset.kind === "feedback") {
                    await this.deliverFeedback(transport, from, reset, feedbackEligible);
                    continue;
                }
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
            return true;
        }
        catch {
            /* The queue remains retryable; never log message bodies or credentials. */
        }
        finally {
            transport?.close();
            this.busy = false;
        }
    }
    private async deliverFeedback(transport: ReturnType<typeof nodemailer.createTransport>, from: string, feedback: Feedback, eligible: Prisma.FeedbackWhereInput) {
        const lease = new Date(Date.now() + 90000);
        const claim = await this.db.feedback.updateMany({ where: { ...eligible, id: feedback.id }, data: { deliveryLeaseUntil: lease, attempts: { increment: 1 } } });
        if (!claim.count)
            return;
        const where = { id: feedback.id, deliveryLeaseUntil: lease, deliveredAt: null, failedAt: null };
        try {
            const sent = await transport.sendMail({ from, to: feedback.recipient, replyTo: feedback.senderEmail,
                subject: `${process.env.PLATFORM_NAME || "Flowbase"}: feedback ${feedback.category} — ${feedback.subject}`,
                text: `Feedback ${feedback.id}\nKategori: ${feedback.category}\nPengirim (diisi pengunjung): ${feedback.senderName} <${feedback.senderEmail}>\nKonteks: ${feedback.businessName} / ${feedback.outletName}\n\n${feedback.message}` });
            if (!sent.accepted?.length)
                throw new Error("SMTP rejected");
            await this.db.feedback.updateMany({ where, data: { deliveredAt: new Date(), lastErrorCode: null, deliveryLeaseUntil: null } });
        }
        catch {
            await this.db.feedback.updateMany({ where, data: { lastErrorCode: "DELIVERY_FAILED", deliveryLeaseUntil: null, nextAttemptAt: new Date(Date.now() + 60000), ...(feedback.attempts >= 2 ? { failedAt: new Date() } : {}) } });
        }
    }
}
