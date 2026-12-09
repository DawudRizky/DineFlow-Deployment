"use client";
import { imageUploadPolicy, apiPath } from "@dineflow/contracts";
import { resourceCache } from "./resource-cache";
import type { StaffIdentity } from "@dineflow/contracts";
export { resourceCache } from "./resource-cache";
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
async function transport<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    key?: string;
    signal?: AbortSignal;
  } = {},
): Promise<T> {
  const res = await fetch(apiPath(path), {
    cache: "no-store",
    method: options.method ?? "GET",
    credentials: "same-origin",
    signal: options.signal,
    headers: {
      ...(options.body instanceof FormData
        ? {}
        : { "Content-Type": "application/json" }),
      ...(options.key ? { "Idempotency-Key": options.key } : {}),
    },
    ...(options.body !== undefined
      ? {
          body:
            options.body instanceof FormData
              ? options.body
              : JSON.stringify(options.body),
        }
      : {}),
  });
  let data;
  try {
    data = await res.json();
  } catch {
    throw new ApiError(
      res.status,
      "Server belum tersedia. Coba lagi dalam beberapa saat.",
    );
  }
  if (!res.ok) {
    // Guest sessions are independent of staff sessions. Resetting subscribers
    // here for a guest 401 cancels the very hook that must display its error.
    if ((res.status === 401 || res.status === 403) &&
      (path === "/auth/me" || protectedPath(path))) {
      resourceCache.clear(false, res.status === 401);
      if (res.status === 401) window.location.assign("/staff/login");
    }
    const detail = data.error?.detail;
    throw new ApiError(
      res.status,
      typeof detail === "string"
        ? detail
        : (detail?.message ?? "Permintaan gagal"),
    );
  }
  return data;
}
const protectedPath = (path: string) => /^\/(finance|admin|pos|kitchen|workspaces|business|onboarding|storefront)(\/|\?|$)/.test(path);
export async function api<T>(path: string, options: {
  method?: string; body?: unknown; key?: string; signal?: AbortSignal; fresh?: boolean;
} = {}): Promise<T> {
  // Platform sessions are independent of staff/tenant scopes and never retained.
  // Public feedback also has no effect on tenant projections or draft forms.
  if (path === "/platform" || path.startsWith("/platform/") || path.startsWith("/public/feedback")) return transport<T>(path, options);
  const write = (options.method ?? "GET") !== "GET";
  if (write) {
    // Uploading an unattached asset does not change any displayed business data.
    if (path === "/admin/uploads") return transport<T>(path, options);
    const boundary = /^\/auth\/(login|logout|password\/reset)$/.test(path) || path === "/workspaces/switch";
    resourceCache.clear(false, boundary);
    try { return await transport<T>(path, options); }
    finally {
      resourceCache.clear(!boundary, true, boundary);
      if (boundary)
        securityChannel?.postMessage("changed");
    }
  }
  if (options.signal) return transport<T>(path, options);
  if (path === "/auth/me") {
    const identity = await resourceCache.read<StaffIdentity>(path, 5000,
      () => transport<StaffIdentity>(path, options), options.fresh);
    resourceCache.setScope(JSON.stringify([identity.id, identity.organizationId,
      identity.outletId, identity.role, identity.permissions?.slice().sort(),
      identity.accountScope, identity.accountIds?.slice().sort(), identity.organization]));
    return identity as T;
  }
  if (!protectedPath(path)) return transport<T>(path, options);
  await api<StaffIdentity>("/auth/me");
  // Downloads, tokens, invitation links and evidence always reach the server.
  const ttl = /export|evidence|invit|token/.test(path) ? 0
    : path === "/workspaces" || path === "/finance/categories" ? 30000 : 5000;
  return resourceCache.read(path, ttl, () => transport<T>(path, options), options.fresh);
}
const securityChannel = typeof window !== "undefined" && typeof BroadcastChannel !== "undefined"
  ? new BroadcastChannel("flowbase-session") : null;
if (securityChannel) securityChannel.onmessage = () => {
  if (window.location.pathname.startsWith("/superadmin")) {
    resourceCache.clear(false, false);
    return;
  }
  resourceCache.clear(false);
  window.location.assign("/workspaces");
};
if (typeof window !== "undefined") window.addEventListener("pageshow", event => {
  if (event.persisted) { resourceCache.clear(false); window.location.reload(); }
});
export const mutate = <T>(
  path: string,
  body: unknown = {},
  key = crypto.randomUUID(),
) => api<T>(path, { method: "POST", body, key });

export async function uploadImage(file: File): Promise<string> {
  const form = new FormData();
  form.set(imageUploadPolicy.field, file);
  return (
    await api<{ key: string }>("/admin/uploads", { method: "POST", body: form })
  ).key;
}
