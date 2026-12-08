import fs from "node:fs";
import path from "node:path";
import { MAP_PAGE_MOBILE_TITLES, mapPageMobileTitle } from "./MobileAppHeader";

const ROOT = path.resolve(__dirname, "../../..");
const TITLE_FILES: Record<string, string> = {
  "/geospatial-map": "app/(immersive)/geospatial-map/page.tsx",
  "/mouza-map": "app/(immersive)/mouza-map/page.tsx",
  "/orthophoto": "app/(immersive)/orthophoto/page.tsx",
  "/rajuk-test": "app/(immersive)/rajuk-test/layout.tsx",
};

describe("mobile header titles for map pages", () => {
  it.each(MAP_PAGE_MOBILE_TITLES)("%s header matches the page's own title", (route, title) => {
    const src = fs.readFileSync(path.join(ROOT, TITLE_FILES[route]), "utf8");
    const pageTitle = src.match(/title:\s*"([^"]+)"/)?.[1];
    expect(pageTitle).toBe(`${title} | LandBD`);
  });

  it("resolves sub-routes and ignores other pages", () => {
    expect(mapPageMobileTitle("/rajuk-test/x")).toBe("রাজউক প্লট যাচাই");
    expect(mapPageMobileTitle("/blog")).toBeNull();
    expect(mapPageMobileTitle("/geospatial-map-old")).toBeNull();
  });
});
