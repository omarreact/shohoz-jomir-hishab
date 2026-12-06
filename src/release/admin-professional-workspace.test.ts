import fs from "node:fs";
import path from "node:path";
import { ADMIN_ROUTE_REGISTRY } from "../shared/routing/route-registry";

const source = fs.readFileSync(path.join(process.cwd(), "app/(control)/admin/layout.tsx"), "utf8");
const dashboard = fs.readFileSync(path.join(process.cwd(), "app/(control)/admin/page.tsx"), "utf8");

describe("LandBD professional admin workspace", () => {
  it("retains every registered admin navigation route and groups each once", () => {
    const groups = source.split("const NAV_GROUPS = [")[1]?.split("] as const;")[0] ?? "";
    const routes = [...groups.matchAll(/"(\/admin[^"]*)"/g)].map(match => match[1]);
    expect(routes.sort()).toEqual(ADMIN_ROUTE_REGISTRY.map(route => route.path).sort());
    expect(new Set(routes).size).toBe(routes.length);
  });
  it("retains authorization, responsive navigation and labeled controls", () => {
    expect(source).toContain("getAdminNavigationRoles");
    expect(source).toContain("isStaffRole");
    expect(source).toContain('router.replace("/403")');
    expect(source).toContain('aria-controls="admin-module-grid"');
    expect(source).toContain('aria-expanded={showAllModules}');
    expect(source).toContain('aria-current={selected ? "page" : undefined}');
    expect(source).toContain("lg:grid-cols-[16rem_minmax(0,1fr)]");
    expect(source).toContain('htmlFor="admin-module-query"');
  });
  it("uses the canonical GIS route and limits commerce summary to admins", () => {
    expect(dashboard).toContain('href="/geospatial-map"');
    expect(dashboard).not.toContain('href="/dap-map"');
    expect(dashboard).toContain("{admin && <CommerceKpis />}");
  });
});
