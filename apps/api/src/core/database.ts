import type { OnModuleDestroy } from "@nestjs/common";
import { Prisma, PrismaClient } from "../generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { randomInt } from "node:crypto";
import { performance } from "node:perf_hooks";
import { recordSerialAttempt } from "./performance";

function isRetryableTransactionError(error: unknown) {
  let sqlState: unknown;
  let adapterError: unknown;
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2034" || error.code === "P2002") return true;
    if (error.code !== "P2010") return false;
    adapterError = error.meta?.driverAdapterError;
    sqlState = error.meta?.code;
  } else if (error instanceof Error && error.name === "DriverAdapterError") {
    adapterError = error;
  }
  // The adapter may throw directly or attach the original SQLSTATE to P2010.
  if (adapterError && typeof adapterError === "object" && "cause" in adapterError) {
    const { cause } = adapterError;
    if (cause && typeof cause === "object" && "originalCode" in cause)
      sqlState = cause.originalCode;
  }
  return sqlState === "40001" || sqlState === "40P01";
}

export class Database extends PrismaClient implements OnModuleDestroy {
  constructor(connectionString = process.env.DATABASE_URL) {
    if (!connectionString) throw new Error("DATABASE_URL is required");
    const params = new URL(connectionString).searchParams;
    const max = Number(params.get("connection_limit") ?? 10);
    const connectSeconds = Number(params.get("connect_timeout") ?? 5);
    if (!Number.isSafeInteger(max) || max < 1 ||
        !Number.isSafeInteger(connectSeconds) || connectSeconds < 0) {
      throw new Error("Invalid PostgreSQL connection limit or timeout");
    }
    super({
      adapter: new PrismaPg({
        connectionString,
        max,
        connectionTimeoutMillis: connectSeconds * 1000,
        idleTimeoutMillis: 300000,
      }),
    });
  }
  async onModuleDestroy() {
    await this.$disconnect();
  }
  async serial<T>(
    fn: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      const start = performance.now();
      try {
        return await this.$transaction(fn, {
          isolationLevel: "Serializable",
          maxWait: 10000,
          timeout: 15000,
        }).finally(() => recordSerialAttempt(performance.now() - start));
      } catch (error) {
        if (attempt < 9 && isRetryableTransactionError(error)) {
          await new Promise((resolve) =>
            setTimeout(
              resolve,
              Math.min(15 * 2 ** attempt, 250) + randomInt(0, 40),
            ),
          );
          continue;
        }
        throw error;
      }
    }
  }
}
