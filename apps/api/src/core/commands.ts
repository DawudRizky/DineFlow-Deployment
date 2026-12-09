import { jsonSnapshot } from "./snapshot";
import {
  BadRequestException,
  ConflictException,
  Injectable,
} from "@nestjs/common";
import { Prisma } from "../generated/prisma/client";
import { createHash, randomBytes } from "node:crypto";
import { Database } from "./database";
export const token = () => randomBytes(32).toString("base64url");
export const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");
export const number = (prefix: string) =>
  `${prefix}-${new Date().toISOString().slice(0, 10).replaceAll("-", "")}-${randomBytes(6).toString("hex").toUpperCase()}`;
export function ensure(condition: unknown, message: string): asserts condition {
  if (!condition) throw new ConflictException(message);
}
export async function audit(
  tx: Pick<Prisma.TransactionClient, "audit">,
  outletId: string,
  actorId: string,
  action: string,
  entityId: string,
  reason?: string,
) {
  await tx.audit.create({
    data: { outletId, actorId, action, entityId, reason },
  });
}
export async function event(
  tx: Prisma.TransactionClient,
  outletId: string,
  type: string,
  entityId: string,
  guestId?: string | null,
) {
  await tx.outbox.create({ data: { outletId, type, entityId, guestId } });
}
@Injectable()
export class Commands {
  constructor(private readonly db: Database) {}
  async run<T>(
    scope: string,
    key: string | undefined,
    body: unknown,
    fn: (tx: Prisma.TransactionClient) => Promise<T>,
    authorize?: (tx: Prisma.TransactionClient) => Promise<unknown>,
  ): Promise<T> {
    if (!key || key.length < 16 || key.length > 100)
      throw new BadRequestException("Idempotency-Key wajib, 16–100 karakter");
    const requestHash = hash(JSON.stringify(body));
    return this.db.serial(async (tx) => {
      await authorize?.(tx);
      // Claim the key before reading: avoids a read-then-insert predicate race
      // across independent keys in small PostgreSQL tables under SERIALIZABLE.
      // The placeholder remains invisible until the complete command commits.
      const claimed = await tx.$queryRaw<
        { id: string }[]
      >`INSERT INTO "Idempotency" ("id","scope","key","requestHash","result","createdAt") VALUES (gen_random_uuid(),${scope},${key},${requestHash},'{}'::jsonb,CURRENT_TIMESTAMP) ON CONFLICT ("scope","key") DO NOTHING RETURNING "id"`;
      if (!claimed.length) {
        const previous = await tx.idempotency.findUniqueOrThrow({
          where: { scope_key: { scope, key } },
        });
        ensure(
          previous.requestHash === requestHash,
          "Kunci retry digunakan untuk isi berbeda",
        );
        return previous.result as T;
      }
      const value = await fn(tx);
      const result = jsonSnapshot(value);
      await tx.idempotency.update({
        where: { id: claimed[0].id },
        data: { result },
      });
      return value;
    });
  }
}
