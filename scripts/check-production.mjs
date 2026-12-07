/* global console */
import { runtimeConfiguration } from "../apps/api/src/core/environment.ts";
import { X509Certificate, createPrivateKey } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { URL } from "node:url";
try {
  const env = process.env;
  if (
    !env.DATABASE_URL &&
    !/^[A-Za-z0-9_-]{24,}$/.test(env.POSTGRES_PASSWORD ?? "")
  )
    throw new Error("POSTGRES_PASSWORD must be a long URL-safe secret");
  runtimeConfiguration({
    ...env,
    NODE_ENV: "production",
    DATABASE_URL:
      env.DATABASE_URL ??
      `postgresql://dineflow:${env.POSTGRES_PASSWORD}@postgres/dineflow`,
  });
  let tls = "external: verify at the TLS edge before rollout";
  if (env.TLS_DIR) {
    const cert = new X509Certificate(
      await readFile(join(env.TLS_DIR, "fullchain.pem")),
    );
    const key = createPrivateKey(
      await readFile(join(env.TLS_DIR, "privkey.pem")),
    );
    const host = new URL(env.APP_ORIGIN).hostname;
    if (
      !cert.checkHost(host) ||
      !cert.checkPrivateKey(key) ||
      Date.parse(cert.validFrom) > Date.now() ||
      Date.parse(cert.validTo) <= Date.now()
    )
      throw new Error("TLS certificate hostname, dates or key mismatch");
    if (
      cert.subject === cert.issuer &&
      !(
        process.argv.includes("--allow-local-self-signed") &&
        host === "localhost"
      )
    )
      throw new Error(
        "Self-signed TLS is allowed only for explicit localhost rehearsal",
      );
    tls =
      "certificate hostname, dates and key verified (trust chain still requires live validation)";
  }
  console.log(
    JSON.stringify({
      configuration: "valid",
      tls,
      smtp: env.SMTP_HOST ? "configured: run mail:verify" : "not configured",
    }),
  );
} catch (error) {
  console.error(
    error instanceof Error ? error.message : "Configuration validation failed",
  );
  process.exitCode = 1;
}
