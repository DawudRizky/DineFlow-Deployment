export function testDatabaseUrl() {
  const url =
    process.env.TEST_DATABASE_URL ??
    "postgresql://dineflow:local-development-only@127.0.0.1:55439/dineflow_test";
  if (!new URL(url).pathname.endsWith("_test"))
    throw new Error("Use a dedicated _test database");
  return url;
}

export function browserDatabaseUrl() {
  const url = process.env.BROWSER_TEST_DATABASE_URL ??
    "postgresql://dineflow:local-development-only@127.0.0.1:55439/dineflow";
  const parsed = new URL(url);
  if (!["postgres:", "postgresql:"].includes(parsed.protocol) ||
      !["localhost", "127.0.0.1"].includes(parsed.hostname) ||
      (parsed.pathname !== "/dineflow" && !parsed.pathname.endsWith("_test"))) {
    throw new Error("Use a local browser test database");
  }
  return url;
}
