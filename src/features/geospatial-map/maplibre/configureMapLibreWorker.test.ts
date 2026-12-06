import { readFileSync } from "node:fs";
import path from "node:path";

jest.mock("maplibre-gl", () => ({ setWorkerUrl: jest.fn() }), { virtual: true });

import { MAPLIBRE_VENDOR_VERSION, MAPLIBRE_WORKER_PATH } from "./configureMapLibreWorker";

const root = process.cwd();
const vendorDir = path.join(root, "public", "vendor", "maplibre-gl", MAPLIBRE_VENDOR_VERSION);
const packageDir = path.join(root, "node_modules", "maplibre-gl");

describe("MapLibre worker vendoring", () => {
  it("matches the installed maplibre-gl version", () => {
    const pkg = JSON.parse(readFileSync(path.join(packageDir, "package.json"), "utf8"));
    expect(pkg.version).toBe(MAPLIBRE_VENDOR_VERSION);
  });

  it.each(["maplibre-gl-worker.mjs", "maplibre-gl-shared.mjs"])("ships an identical %s", (file) => {
    const vendored = readFileSync(path.join(vendorDir, file));
    const installed = readFileSync(path.join(packageDir, "dist", file));
    expect(vendored.equals(installed)).toBe(true);
  });

  it("serves the worker next to its shared chunk", () => {
    expect(MAPLIBRE_WORKER_PATH).toBe(`/vendor/maplibre-gl/${MAPLIBRE_VENDOR_VERSION}/maplibre-gl-worker.mjs`);
    const worker = readFileSync(path.join(vendorDir, "maplibre-gl-worker.mjs"), "utf8");
    expect(worker).toContain('from"./maplibre-gl-shared.mjs"');
  });
});
