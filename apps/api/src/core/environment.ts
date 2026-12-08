type Environment = Record<string, string | undefined>;
export function storageConfiguration(env: Environment) {
  const provider = env.ASSET_STORAGE_PROVIDER || "local";
  const directory = env.UPLOAD_DIR || "./uploads";
  if (provider === "local") return { provider: "local" as const, directory };
  const fail = (field: string): never => {
    throw new Error(`Invalid storage configuration: ${field}`);
  };
  if (provider !== "s3") return fail("ASSET_STORAGE_PROVIDER");
  let endpoint: URL;
  try {
    endpoint = new URL(env.S3_ENDPOINT ?? "");
  } catch {
    return fail("S3_ENDPOINT");
  }
  if (
    !["http:", "https:"].includes(endpoint.protocol) ||
    endpoint.username ||
    endpoint.password ||
    endpoint.search ||
    endpoint.hash ||
    endpoint.pathname !== "/"
  )
    fail("S3_ENDPOINT");
  const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(
    endpoint.hostname,
  );
  if (
    endpoint.protocol !== "https:" &&
    !loopback &&
    !(endpoint.hostname === "silo" && env.S3_ALLOW_INSECURE_INTERNAL === "true")
  )
    fail("S3_ENDPOINT HTTPS or explicit private silo network");
  const bucket = env.S3_PUBLIC_BUCKET ?? "";
  if (!/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(bucket))
    fail("S3_PUBLIC_BUCKET");
  const accessKeyId = env.S3_ACCESS_KEY_ID ?? "",
    secretAccessKey = env.S3_SECRET_ACCESS_KEY ?? "";
  if (
    !/^[a-zA-Z0-9_-]{3,128}$/.test(accessKeyId) ||
    secretAccessKey.length < 16 ||
    /CHANGE_ME|REPLACE_WITH|change-me|minioadmin/i.test(secretAccessKey)
  )
    fail("S3 credentials");
  if (env.NODE_ENV === "production" && secretAccessKey.length < 32)
    fail("S3_SECRET_ACCESS_KEY");
  const region = env.S3_REGION || "us-east-1";
  if (!/^[a-z0-9-]{1,64}$/.test(region)) fail("S3_REGION");
  if (
    env.S3_LOCAL_FALLBACK &&
    !["true", "false"].includes(env.S3_LOCAL_FALLBACK)
  )
    fail("S3_LOCAL_FALLBACK");
  return {
    provider: "s3" as const,
    directory,
    endpoint: endpoint.origin,
    bucket,
    region,
    accessKeyId,
    secretAccessKey,
    localFallback: env.S3_LOCAL_FALLBACK === "true",
  };
}
export function runtimeConfiguration(env: Environment) {
  storageConfiguration(env);
  function fail(field: string): never {
    throw new Error(`Invalid configuration: ${field}`);
  }
  let database: URL, origin: URL;
  try {
    database = new URL(env.DATABASE_URL ?? "");
  } catch {
    return fail("DATABASE_URL");
  }
  try {
    origin = new URL(env.APP_ORIGIN ?? "");
  } catch {
    return fail("APP_ORIGIN");
  }
  if (
    !["postgres:", "postgresql:"].includes(database.protocol) ||
    !database.hostname ||
    database.pathname.length < 2
  )
    fail("DATABASE_URL");
  if (
    !["http:", "https:"].includes(origin.protocol) ||
    origin.origin !== env.APP_ORIGIN ||
    origin.username ||
    origin.password
  )
    fail("APP_ORIGIN");
  const port = Number(env.PORT ?? 3001);
  if (!Number.isInteger(port) || port < 1 || port > 65535) fail("PORT");
  const hops = env.TRUST_PROXY_HOPS ?? "0";
  if (!["0", "1"].includes(hops)) fail("TRUST_PROXY_HOPS (0 or 1 only)");
  if (env.NODE_ENV === "production") {
    let password: string;
    try {
      password = decodeURIComponent(database.password);
    } catch {
      return fail("DATABASE_URL password");
    }
    if (
      origin.protocol !== "https:" ||
      /\.example$|\.invalid$/.test(origin.hostname)
    )
      fail("APP_ORIGIN HTTPS");
    if (
      password.length < 24 ||
      /CHANGE_ME|REPLACE_WITH|local-development-only/i.test(password)
    )
      fail("DATABASE_URL password");
    if (
      !/^[a-f0-9]{64}$/i.test(env.LINK_TOKEN_KEY ?? "") ||
      /^(.)\1+$/.test(env.LINK_TOKEN_KEY ?? "")
    )
      fail("LINK_TOKEN_KEY");
    if (
      env.SMTP_HOST &&
      (!env.SMTP_FROM || Boolean(env.SMTP_USER) !== Boolean(env.SMTP_PASSWORD))
    )
      fail("SMTP configuration");
  }
  return { port, trustProxy: hops === "1" ? 1 : (false as const) };
}
