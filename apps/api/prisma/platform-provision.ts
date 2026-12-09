import { Database } from "../src/core/database";
import { hashPassword } from "../src/auth/passwords";
import { z } from "@dineflow/contracts";
import { sealToken } from "../src/auth/link-tokens";
import { randomBytes } from "node:crypto";
export async function provisionPlatformAdmin(db: Database, preserveExisting = false) {
    const input = z.object({
        email: z.string().trim().email().max(200),
        name: z.string().trim().min(1).max(80),
        password: z.string().min(16).max(200),
    }).safeParse({ email: process.env.PLATFORM_ADMIN_EMAIL,
        name: process.env.PLATFORM_ADMIN_NAME,
        password: process.env.PLATFORM_ADMIN_PASSWORD });
    if (!input.success)
        throw new Error("Set valid PLATFORM_ADMIN_EMAIL, PLATFORM_ADMIN_NAME and PLATFORM_ADMIN_PASSWORD (16+ characters)");
    const passwordHash = await hashPassword(input.data.password);
    return db.$transaction(async (tx) => {
        // Serialize simultaneous bootstrap attempts without creating an outlet dummy.
        await tx.$executeRaw `SELECT pg_advisory_xact_lock(61473682)`;
        if (await tx.platformAdmin.count()) {
            if (preserveExisting) {
                const existing = await tx.platformAdmin.findUnique({ where: { email: input.data.email.toLowerCase() } });
                if (existing) return false;
            }
            throw new Error("Platform admin bootstrap has already completed");
        }
        const admin = await tx.platformAdmin.create({ data: { email: input.data.email.toLowerCase(), name: input.data.name, passwordHash, encryptedTotpSecret: sealToken(randomBytes(32).toString("hex")) } });
        await tx.platformAudit.create({ data: { actorId: admin.id, action: "platform.bootstrap", entityId: admin.id } });
        return true;
    });
}
