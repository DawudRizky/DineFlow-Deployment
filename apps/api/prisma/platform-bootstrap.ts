import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/auth/passwords";
import { z } from "@dineflow/contracts";
import { sealToken } from "../src/auth/link-tokens";
const db = new PrismaClient();
async function main() {
    const input = z.object({
        email: z.string().trim().email().max(200),
        name: z.string().trim().min(1).max(80),
        password: z.string().min(16).max(200),
        totpSecret: z.string().regex(/^[A-Z2-7]{32,64}$/),
    }).safeParse({ email: process.env.PLATFORM_ADMIN_EMAIL,
        name: process.env.PLATFORM_ADMIN_NAME,
        password: process.env.PLATFORM_ADMIN_PASSWORD, totpSecret: process.env.PLATFORM_ADMIN_TOTP_SECRET });
    if (!input.success)
        throw new Error("Set valid PLATFORM_ADMIN_EMAIL, PLATFORM_ADMIN_NAME and PLATFORM_ADMIN_PASSWORD (16+ characters)");
    const passwordHash = await hashPassword(input.data.password);
    await db.$transaction(async (tx) => {
        // Serialize simultaneous bootstrap attempts without creating an outlet dummy.
        await tx.$executeRaw `SELECT pg_advisory_xact_lock(61473682)`;
        if (await tx.platformAdmin.count())
            throw new Error("Platform admin bootstrap has already completed");
        const admin = await tx.platformAdmin.create({ data: { email: input.data.email.toLowerCase(), name: input.data.name, passwordHash, encryptedTotpSecret: sealToken(input.data.totpSecret) } });
        await tx.platformAudit.create({ data: { actorId: admin.id, action: "platform.bootstrap", entityId: admin.id } });
    });
    console.log("Platform administrator created. Remove bootstrap credentials from the environment.");
}
void main().catch(() => {
    console.error("Platform bootstrap failed; verify configuration, database availability and whether bootstrap already completed.");
    process.exitCode = 1;
}).finally(() => db.$disconnect());
