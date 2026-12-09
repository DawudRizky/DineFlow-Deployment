import { mailConfiguration } from "./mail-configuration";
import { Injectable, ServiceUnavailableException } from "@nestjs/common";
import { Database } from "../core/database";
import { audit, ensure, hash, token } from "../core/commands";
import { normalizeEmail } from "./identity-policy";
import { hashPassword } from "./passwords";
import { sealToken } from "./link-tokens";
@Injectable()
export class RecoveryService {
    constructor(private readonly db: Database) { }
    configuration() { return mailConfiguration(); }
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
}
