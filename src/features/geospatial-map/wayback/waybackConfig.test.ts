import fixture from "./waybackConfig.fixture.json";
import { loadWaybackReleases, resetWaybackCacheForTests } from "./waybackConfig";
import { FALLBACK_WAYBACK_RELEASES, WAYBACK_CONFIG_URL, sortReleases } from "./waybackReleases";

const okFetch = jest.fn(async () => ({ ok: true, status: 200, json: async () => fixture }) as unknown as Response);

describe("loadWaybackReleases", () => {
  beforeEach(() => {
    resetWaybackCacheForTests();
    okFetch.mockClear();
  });

  it("fetches the real config URL once and caches it in memory", async () => {
    const first = await loadWaybackReleases(okFetch as unknown as typeof fetch);
    const second = await loadWaybackReleases(okFetch as unknown as typeof fetch);
    expect(first.source).toBe("network");
    expect(first.releases[0]).toEqual({
      releaseNumber: 3692,
      date: "2026-11-18",
      tileUrl:
        "https://wayback.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/WMTS/1.0.0/default028mm/MapServer/tile/3692/{z}/{y}/{x}",
    });
    expect(second.source).toBe("network");
    expect(okFetch).toHaveBeenCalledTimes(1);
    expect((okFetch.mock.calls[0] as unknown[])[0]).toBe(WAYBACK_CONFIG_URL);
  });

  it("falls back to the bundled list when the fetch fails", async () => {
    const failing = jest.fn(async () => {
      throw new Error("offline");
    });
    const result = await loadWaybackReleases(failing as unknown as typeof fetch);
    expect(result.source).toBe("fallback");
    expect(result.releases).toEqual(sortReleases(FALLBACK_WAYBACK_RELEASES));
  });

  it("falls back on a non-OK response or an empty config", async () => {
    const bad = jest.fn(async () => ({ ok: false, status: 503, json: async () => ({}) }) as unknown as Response);
    expect((await loadWaybackReleases(bad as unknown as typeof fetch)).source).toBe("fallback");
    resetWaybackCacheForTests();
    const empty = jest.fn(async () => ({ ok: true, status: 200, json: async () => ({}) }) as unknown as Response);
    expect((await loadWaybackReleases(empty as unknown as typeof fetch)).source).toBe("fallback");
  });
});
