import fs from "node:fs";
import path from "node:path";
import { resampleRgba, MAX_RAJUK_TILE_FETCHES } from "./mouzaRasterExport.service";

const src = fs.readFileSync(path.join(__dirname, "mouzaRasterExport.service.ts"), "utf8");

describe("mouza satellite backdrop", () => {
  it("requests the satellite image before the RAJUK tile fan-out", () => {
    const satStart = src.indexOf("satellitePromise = fetchSatelliteBackdrop(");
    const satAwait = src.indexOf("await satellitePromise");
    const tiles = src.indexOf("mapPool(jobs, CONCURRENCY");
    expect(satStart).toBeGreaterThan(0);
    expect(satAwait).toBeGreaterThan(satStart);
    expect(tiles).toBeGreaterThan(satAwait);
  });

  it("caps the RAJUK tile fan-out to stay under the Workers subrequest limit", () => {
    // Leave headroom under the 50 external-subrequest Free-plan limit for plots, tokens, access and satellite.
    expect(MAX_RAJUK_TILE_FETCHES).toBeLessThanOrEqual(40);
    // Badda RS JL 038 combined at z17: 20 tiles touch the mouza x 2 layers = 40 fetches.
    expect(src).toContain("keptTiles.size * layerKeys.length > MAX_RAJUK_TILE_FETCHES");
    expect(src).toContain("if (!keptTiles.has(`${tx}/${ty}`)) continue;");
  });

  it("classifies the Workers subrequest-limit error", () => {
    expect(src).toContain('/too many subrequests/i.test(msg)');
    expect(src).toContain('fail("subrequest-limit")');
  });

  it("bilinearly resamples RGBA and keeps solid colours", () => {
    const sw = 2, sh = 2;
    const s = new Uint8Array(sw * sh * 4);
    for (let i = 0; i < sw * sh; i++) { s[i * 4] = 10; s[i * 4 + 1] = 20; s[i * 4 + 2] = 30; s[i * 4 + 3] = 255; }
    const out = resampleRgba(s, sw, sh, 5, 3);
    expect(out.length).toBe(5 * 3 * 4);
    for (let i = 0; i < 15; i++) expect([out[i * 4], out[i * 4 + 1], out[i * 4 + 2], out[i * 4 + 3]]).toEqual([10, 20, 30, 255]);
  });

  it("interpolates between pixels when upscaling", () => {
    const s = new Uint8Array([0, 0, 0, 255, 100, 100, 100, 255]);
    const out = resampleRgba(s, 2, 1, 4, 1);
    const reds = [0, 1, 2, 3].map((x) => out[x * 4]);
    expect(reds[0]).toBe(0);
    expect(reds[3]).toBe(100);
    expect(reds[1]).toBeGreaterThan(0);
    expect(reds[2]).toBeLessThan(100);
  });
});
