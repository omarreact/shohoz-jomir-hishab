import { buildExportCacheKey, isCacheableExport, readCachedExport, writeCachedExport } from "./mouzaExportCache";

describe("mouza export cache", () => {
  it("normalises the cache key and ignores cache-busting params", () => {
    const a = buildExportCacheKey("https://x.test", { mouza: " Badda ", jl: "038", format: "png", layers: "combined", maxDim: 2048, satellite: true });
    const b = buildExportCacheKey("https://x.test", { mouza: "badda", jl: "038", format: "png", layers: "combined", maxDim: 2048, satellite: true });
    expect(a).toBe(b);
    expect(a).not.toBe(buildExportCacheKey("https://x.test", { mouza: "badda", jl: "039", format: "png", layers: "combined", maxDim: 2048, satellite: true }));
    expect(a).not.toBe(buildExportCacheKey("https://x.test", { mouza: "badda", jl: "038", format: "png", layers: "combined", maxDim: 2048, satellite: false }));
  });

  it("never caches degraded or failed exports", () => {
    expect(isCacheableExport(new Headers({ "X-LandBD-Satellite": "ok", "X-LandBD-Tiles-Blocked": "0" }), 200)).toBe(true);
    expect(isCacheableExport(new Headers({ "X-LandBD-Satellite": "unavailable" }), 200)).toBe(false);
    expect(isCacheableExport(new Headers({ "X-LandBD-Satellite": "ok", "X-LandBD-Tiles-Blocked": "3" }), 200)).toBe(false);
    expect(isCacheableExport(new Headers(), 503)).toBe(false);
  });

  it("is a no-op when the Workers Cache API is unavailable (node)", async () => {
    await expect(readCachedExport("https://x.test/k")).resolves.toBeNull();
    await expect(writeCachedExport("https://x.test/k", new Response("x", { status: 200 }))).resolves.toBeUndefined();
  });

  it("reads and writes through caches.default when present", async () => {
    const store = new Map<string, Response>();
    (globalThis as unknown as { caches: unknown }).caches = {
      default: {
        match: async (r: Request) => store.get(r.url)?.clone(),
        put: async (r: Request, res: Response) => void store.set(r.url, res),
      },
    };
    try {
      const key = "https://x.test/__landbd-cache/mouza-export?a=1";
      const ok = new Response("png-bytes", { status: 200, headers: { "X-LandBD-Satellite": "ok", "X-LandBD-Tiles-Blocked": "0" } });
      await writeCachedExport(key, ok);
      const hit = await readCachedExport(key);
      expect(hit?.headers.get("X-LandBD-Cache")).toBe("hit");
      expect(await hit?.text()).toBe("png-bytes");
      const bad = new Response("x", { status: 200, headers: { "X-LandBD-Satellite": "unavailable" } });
      await writeCachedExport("https://x.test/other", bad);
      expect(store.has("https://x.test/other")).toBe(false);
    } finally {
      delete (globalThis as unknown as { caches?: unknown }).caches;
    }
  });
});
