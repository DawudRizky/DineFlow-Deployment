import type { PrismaClient } from "../../apps/api/src/generated/prisma/client";
import { hashPassword } from "../../apps/api/src/auth/passwords";
import { registerSchema } from "../../packages/contracts/src";
// Explicit fixture provisioning, never an application endpoint or runtime bypass.
export async function ownerFixture(db: PrismaClient, body: unknown) {
    const input = registerSchema.parse(body);
    if (!input.email.endsWith("@test.local"))
        throw new Error("Only synthetic test accounts are allowed");
    const passwordHash = await hashPassword(input.password);
    await db.$transaction(async (tx) => {
        const organization = await tx.organization.create({ data: { name: input.name, businessType: input.businessType, modules: [] } });
        const outlet = await tx.outlet.create({ data: { organizationId: organization.id, name: input.outletName, slug: input.slug } });
        await tx.onboardingState.create({ data: { outletId: outlet.id } });
        await tx.user.create({ data: { name: input.userName, email: input.email.toLowerCase(), passwordHash, outletId: outlet.id, role: "OWNER" } });
    });
    return { email: input.email, password: input.password };
}
export async function availableAccountFixture(db: PrismaClient, email: string, password: string) {
    if (!email.endsWith("@test.local"))
        throw new Error("Only synthetic fixture accounts are allowed");
    if (await db.user.findUnique({ where: { email } }))
        return;
    const { randomUUID } = await import("node:crypto");
    await ownerFixture(db, { email, password, userName: "Pre-provisioned member", name: "DATA UJI Account", outletName: "Fixture", slug: `fixture-${randomUUID()}`, businessType: "GENERAL" });
    const user = await db.user.findUniqueOrThrow({ where: { email } });
    await db.membership.deleteMany({ where: { userId: user.id } });
}
