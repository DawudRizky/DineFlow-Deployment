import { pageInfo, type PagedResult } from "@dineflow/contracts";
import type { Prisma } from "../generated/prisma/client";
import type { Database } from "./database";

/** Count and rows use the same database snapshot; fetch only one bounded page. */
export function readPage<T>(db: Database, requestedPage: number,
  count: (tx: Prisma.TransactionClient) => Promise<number>,
  read: (tx: Prisma.TransactionClient, window: { skip: number; take: number }) => Promise<T[]>,
): Promise<PagedResult<T>> {
  return db.$transaction(async tx => {
    const info = pageInfo(await count(tx), requestedPage);
    const items = await read(tx, { skip: (info.page - 1) * info.pageSize, take: info.pageSize });
    return { ...info, items };
  }, { isolationLevel: "RepeatableRead" });
}
