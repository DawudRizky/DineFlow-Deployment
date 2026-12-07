"use client";
import { imageUploadPolicy, apiPath } from "@dineflow/contracts";
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export async function api<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    key?: string;
    signal?: AbortSignal;
  } = {},
): Promise<T> {
  const res = await fetch(apiPath(path), {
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
