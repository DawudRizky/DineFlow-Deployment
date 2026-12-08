import { test } from "node:test";
import assert from "node:assert/strict";
import {
  defaultHomepage,
  homepageSchema,
  defaultDashboardLayout,
  dashboardLayoutSchema,
  moduleConfigSchema,
  toggleBusinessModule,
  storefrontEnabled,
} from "../packages/contracts/src";
import { routeEnabled, visibleNavigation } from "../apps/web/lib/navigation";
import type { StaffIdentity } from "../packages/contracts/src";

test("homepage templates have unique bounded sections and reject executable content", () => {
  for (const template of ["classic", "compact", "showcase"] as const) {
    const config = defaultHomepage(template);
    assert.equal(config.sections.length, 8);
    assert.equal(new Set(config.sections.map((s) => s.type)).size, 8);
    assert.ok(JSON.stringify(config).length < 4000);
    assert.equal(
      homepageSchema.safeParse({ ...config, html: "<script>" }).success,
      false,
    );
  }
  const config = defaultHomepage();
  config.sections[1].imageKey = "../private/file";
  assert.equal(homepageSchema.safeParse(config).success, false);
  config.sections[1].imageKey = null;
  config.sections[1] = config.sections[0];
  assert.equal(homepageSchema.safeParse(config).success, false);
});

test("storefront is independent of sales; operational modules retain POS dependency", () => {
  assert.deepEqual(toggleBusinessModule([], "STOREFRONT", true), [
    "STOREFRONT",
  ]);
  assert.ok(moduleConfigSchema.safeParse(["STOREFRONT"]).success);
  assert.equal(moduleConfigSchema.safeParse(["QR_ORDERING"]).success, false);
  assert.deepEqual(
    toggleBusinessModule(["POS", "QR_ORDERING", "STOREFRONT"], "POS", false),
    ["STOREFRONT"],
  );
  assert.ok(storefrontEnabled(["QR_ORDERING"]));
  const user = {
    id: "u",
    outletId: "o",
    name: "Owner",
    role: "OWNER",
    organization: { modules: ["STOREFRONT"] },
  } as StaffIdentity;
  assert.ok(routeEnabled(user, "/storefront"));
  assert.ok(routeEnabled(user, "/admin/menu"));
  assert.equal(routeEnabled(user, "/pos"), false);
  assert.equal(routeEnabled(user, "/kitchen"), false);
  assert.equal(
    visibleNavigation({ ...user, role: "CASHIER" }, "/storefront", "admin"),
    false,
  );
});

test("dashboard preferences require every known card exactly once", () => {
  const layout = defaultDashboardLayout();
  layout.reverse();
  layout[0].visible = false;
  assert.ok(dashboardLayoutSchema.safeParse(layout).success);
  assert.equal(dashboardLayoutSchema.safeParse([layout[0]]).success, false);
  layout[1] = layout[0];
  assert.equal(dashboardLayoutSchema.safeParse(layout).success, false);
});
