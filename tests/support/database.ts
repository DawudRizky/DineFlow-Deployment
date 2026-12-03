export function testDatabaseUrl() {
  const url =
    process.env.TEST_DATABASE_URL ??
    "postgresql://dineflow:local-development-only@localhost:55439/dineflow_test";
  if (!new URL(url).pathname.endsWith("_test"))
    throw new Error("Use a dedicated _test database");
  return url;
}
