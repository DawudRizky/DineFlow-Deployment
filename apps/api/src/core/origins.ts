import { z } from "zod";

// HTTP mutations and socket connections share the exact same explicit allowlist.
export function isTrustedOrigin(origin: string | undefined): boolean {
  if (!origin) return false;
  const configured = [
    process.env.APP_ORIGIN,
    ...(process.env.TRUSTED_ORIGINS ?? "").split(","),
  ];
  return configured
    .filter((value): value is string => !!value?.trim())
    .map((value) => {
      const url = new URL(z.string().url().parse(value.trim()));
      if (process.env.NODE_ENV === "production" && url.protocol !== "https:")
        throw new Error("Production origins require HTTPS");
      return url.origin;
    })
    .includes(origin);
}
