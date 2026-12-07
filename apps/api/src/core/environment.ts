type Environment = Record<string, string | undefined>;
export function runtimeConfiguration(env: Environment) {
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
