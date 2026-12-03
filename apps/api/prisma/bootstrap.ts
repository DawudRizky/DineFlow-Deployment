import { normalizeEmail } from "../src/auth/identity-policy";
import { hashPassword } from "../src/auth/passwords";
import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
async function main() {
  const { OWNER_EMAIL, OWNER_PASSWORD, OUTLET_NAME, OUTLET_SLUG } = process.env;
  if (
    !OWNER_EMAIL ||
    !OWNER_PASSWORD ||
    OWNER_PASSWORD.length < 16 ||
    !OUTLET_NAME ||
    !OUTLET_SLUG
  )
    throw new Error(
      "Set OWNER_EMAIL, OWNER_PASSWORD (16+), OUTLET_NAME, OUTLET_SLUG",
    );
  if (await db.user.count())
    throw new Error("Bootstrap only allowed on empty installation");
  await db.$transaction(async (tx) => {
    const org = await tx.organization.create({ data: { name: OUTLET_NAME } });
    const outlet = await tx.outlet.create({
      data: { organizationId: org.id, name: OUTLET_NAME, slug: OUTLET_SLUG },
    });
    await tx.user.create({
      data: {
        outletId: outlet.id,
        email: normalizeEmail(OWNER_EMAIL),
        name: "Owner",
        role: "OWNER",
        passwordHash: await hashPassword(OWNER_PASSWORD),
      },
    });
  });
  console.log("Owner created. Remove bootstrap secrets from environment.");
}
main().finally(() => db.$disconnect());
