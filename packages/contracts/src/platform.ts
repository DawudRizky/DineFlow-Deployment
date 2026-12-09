import type { PageInfo } from "./pagination";
import { z } from "zod";
import { roles } from "./workflow";
export const platformLoginSchema = z.object({ email: z.string().trim().email().max(200), password: z.string().min(1).max(200) }).strict();
export const provisionAccountSchema = z.object({
    email: z.string().trim().email().max(200), name: z.string().trim().min(1).max(80),
    role: z.enum(roles), outletId: z.string().uuid().optional(),
    business: z.object({ name: z.string().trim().min(1).max(100), outletName: z.string().trim().min(1).max(100), slug: z.string().min(3).max(60).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/) }).strict().optional(),
}).strict().refine(v => !!v.outletId !== !!v.business, "Pilih outlet atau buat bisnis baru").refine(v => !v.business || v.role === "OWNER", "Bisnis baru memerlukan owner");
export const accountRequestSchema = z.object({ email: z.string().trim().email().max(200), name: z.string().trim().min(1).max(80), role: z.enum(roles) }).strict();
export const accountStatusSchema = z.object({ active: z.boolean(), reason: z.string().trim().min(5).max(500) }).strict();
export const accountActivationSchema = z.object({ token: z.string().regex(/^[a-zA-Z0-9_-]{43}$/), password: z.string().min(12).max(200) }).strict();
export const platformPageSchema = z.object({ page: z.coerce.number().int().min(1).max(Number.MAX_SAFE_INTEGER).default(1), search: z.string().trim().max(100).default(""), status: z.enum(["ALL", "ACTIVE", "PENDING", "INACTIVE"]).default("ALL") });
export interface PlatformIdentity {
    id: string;
    name: string;
    email: string;
}
export interface ActivationDelivery {
    createdAt: string;
    emailRequestedAt: string | null;
    expiresAt: string;
    consumedAt: string | null;
    revokedAt: string | null;
    deliveredAt: string | null;
    attempts: number;
    nextAttemptAt: string;
    lastErrorCode: string | null;
}
export interface PlatformAccount {
    id: string;
    email: string;
    name: string;
    active: boolean;
    activationPending: boolean;
    createdAt: string | null;
    lastLoginAt: string | null;
    memberships: {
        role: string;
        active: boolean;
        outlet: {
            id: string;
            name: string;
            organization: {
                name: string;
            };
        };
    }[];
}
export interface PlatformAccountList extends PageInfo {
    items: Omit<PlatformAccount, "memberships">[];
}
export interface PlatformStats {
    accounts: number;
    active: number;
    pending: number;
    inactive: number;
    requests: number;
}
export interface PlatformOutlet {
    id: string;
    name: string;
    organization: {
        name: string;
    };
}
export interface PlatformRequest {
    id: string;
    name: string;
    email: string;
    role: string;
    outletId: string;
    status: string;
    createdAt: string;
    reason: string | null;
}
