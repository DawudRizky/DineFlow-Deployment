import { Injectable, OnModuleDestroy } from "@nestjs/common";
import { Prisma, PrismaClient } from "@prisma/client";
import { randomInt } from "node:crypto";
@Injectable()
export class Database extends PrismaClient implements OnModuleDestroy {
  async onModuleDestroy() {
    await this.$disconnect();
  }
  async serial<T>(
    fn: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.$transaction(fn, {
          isolationLevel: "Serializable",
          maxWait: 10000,
          timeout: 15000,
        });
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          (["P2034", "P2002"].includes(error.code) ||
            (error.code === "P2010" &&
              ["40001", "40P01"].includes(String(error.meta?.code)))) &&
          attempt < 9
        ) {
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
