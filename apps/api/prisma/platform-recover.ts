import { PrismaClient } from "@prisma/client";
import { z } from "@dineflow/contracts";
import { hashPassword } from "../src/auth/passwords";
import { sealToken } from "../src/auth/link-tokens";
const db = new PrismaClient();
async function main() {
    const input = z.object({ email: z.string().email(), password: z.string().min(16).max(200), secret: z.string().regex(/^[A-Z2-7]{32,64}$/), reason: z.string().trim().min(10).max(500) }).parse({ email: process.env.PLATFORM_ADMIN_EMAIL, password: process.env.PLATFORM_ADMIN_PASSWORD, secret: process.env.PLATFORM_ADMIN_TOTP_SECRET, reason: process.env.PLATFORM_RECOVERY_REASON });
    const passwordHash = await hashPassword(input.password), encryptedTotpSecret = sealToken(input.secret);
    await db.$transaction(async (tx) => {
        const admin = await tx.platformAdmin.update({ where: { email: input.email.toLowerCase() }, data: { passwordHash, encryptedTotpSecret, active: true, lastTotpStep: BigInt(-1), credentialVersion: { increment: 1 } } });
        await tx.platformAdminSession.deleteMany({ where: { adminId: admin.id } });
        await tx.platformAudit.create({ data: { actorId: admin.id, action: "platform.host_recovery", entityId: admin.id, reason: input.reason } });
    });
    console.log("Platform credentials rotated and sessions revoked. Remove recovery secrets from environment.");
}
void main().catch(() => { console.error("Platform recovery failed; verify host authorization, configuration and account availability."); process.exitCode = 1; }).finally(() => db.$disconnect());
