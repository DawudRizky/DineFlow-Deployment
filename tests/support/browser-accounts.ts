import { PrismaClient } from "@prisma/client";
import type { APIRequestContext } from "@playwright/test";
import { ownerFixture, availableAccountFixture } from "./accounts";
export async function availableBrowserAccount(email: string, password: string) {
    const db = new PrismaClient({ datasources: { db: { url: "postgresql://dineflow:local-development-only@localhost:55439/dineflow" } } });
    try {
        await availableAccountFixture(db, email, password);
    }
    finally {
        await db.$disconnect();
    }
}
export async function registerFixture(request: APIRequestContext, options: {
    data: unknown;
    headers?: Record<string, string>;
}) {
    const db = new PrismaClient({ datasources: { db: { url: "postgresql://dineflow:local-development-only@localhost:55439/dineflow" } } });
    try {
        const credentials = await ownerFixture(db, options.data);
        return request.post("/api/v1/auth/login", { headers: { Origin: "http://localhost:3000" }, data: credentials });
    }
    finally {
        await db.$disconnect();
    }
}
