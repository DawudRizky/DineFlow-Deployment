import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { ServiceUnavailableException } from "@nestjs/common";
export function linkKey() {
  const value = process.env.LINK_TOKEN_KEY ?? "";
  if (!/^[a-f0-9]{64}$/i.test(value))
    throw new ServiceUnavailableException(
      "Tautan aman belum dikonfigurasi oleh administrator",
    );
  return Buffer.from(value, "hex");
}
export function sealToken(raw: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", linkKey(), iv);
  const body = Buffer.concat([cipher.update(raw, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64url");
}
export function openToken(value: string) {
  const data = Buffer.from(value, "base64url");
  const cipher = createDecipheriv(
    "aes-256-gcm",
    linkKey(),
    data.subarray(0, 12),
  );
  cipher.setAuthTag(data.subarray(12, 28));
  return Buffer.concat([
    cipher.update(data.subarray(28)),
    cipher.final(),
  ]).toString("utf8");
}
export function appLink(path: string, raw: string) {
  const origin = process.env.APP_ORIGIN ?? "";
  const url = new URL(origin);
  if (
    url.origin !== origin ||
    (process.env.NODE_ENV === "production" && url.protocol !== "https:")
  )
    throw new ServiceUnavailableException(
      "Alamat aplikasi belum dikonfigurasi",
    );
  return `${origin}${path}#token=${raw}`;
}
