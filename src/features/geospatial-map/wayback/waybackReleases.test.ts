import fixture from "./waybackConfig.fixture.json";
import {
  FALLBACK_WAYBACK_RELEASES,
  WAYBACK_ATTRIBUTION,
  buildQuickPicks,
  formatWaybackDateBn,
  latestRelease,
  nearestRelease,
  nearestReleaseToYear,
  parseWaybackConfig,
  sortReleases,
  waybackTileUrl,
  wmtsItemUrlToXyz,
} from "./waybackReleases";

const BASE =
  "https://wayback.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/WMTS/1.0.0/default028mm/MapServer/tile";

describe("parseWaybackConfig", () => {
  it("parses release numbers and dates from a real-shaped config, newest first", () => {
    const releases = parseWaybackConfig(fixture);
    expect(releases.map(({ releaseNumber, date }) => ({ releaseNumber, date }))).toEqual([
      { releaseNumber: 3692, date: "2026-11-18" },
      { releaseNumber: 4905, date: "2022-06-29" },
      { releaseNumber: 18289, date: "2020-07-01" },
      { releaseNumber: 11334, date: "2018-06-27" },
      { releaseNumber: 13240, date: "2016-07-06" },
      { releaseNumber: 3026, date: "2014-07-02" },
    ]);
  });

  it("skips malformed entries and returns [] for unusable input", () => {
    expect(
      parseWaybackConfig({
        "1": { itemTitle: "World Imagery (Wayback 2020-02-30)" },
        abc: { itemTitle: "World Imagery (Wayback 2020-01-01)" },
        "2": { itemTitle: "no date here" },
        "3": null,
        "4": { itemTitle: "World Imagery (Wayback 2021-03-04)" },
      }),
    ).toEqual([{ releaseNumber: 4, date: "2021-03-04" }]);
    expect(parseWaybackConfig(null)).toEqual([]);
    expect(parseWaybackConfig([])).toEqual([]);
    expect(parseWaybackConfig("x")).toEqual([]);
  });
});

describe("quick-pick selection", () => {
  const releases = parseWaybackConfig(fixture);

  it("finds the release nearest to a year and to a date", () => {
    expect(nearestReleaseToYear(releases, 2014)?.releaseNumber).toBe(3026);
    expect(nearestReleaseToYear(releases, 2016)?.releaseNumber).toBe(13240);
    expect(nearestReleaseToYear(releases, 2019)?.releaseNumber).toBe(18289);
    expect(nearestReleaseToYear(releases, 2024)?.releaseNumber).toBe(4905);
    expect(nearestRelease(releases, "2030-01-01")?.releaseNumber).toBe(3692);
    expect(nearestRelease([], "2020-01-01")).toBeNull();
  });

  it("builds chips for 2014/2016/2018/2020/2022 and the latest with Bangla labels", () => {
    const picks = buildQuickPicks(releases);
    expect(picks.map((pick) => pick.label)).toEqual(["২০১৪", "২০১৬", "২০১৮", "২০২০", "২০২২", "সর্বশেষ"]);
    expect(picks.map((pick) => pick.release.releaseNumber)).toEqual([3026, 13240, 11334, 18289, 4905, 3692]);
    expect(picks[picks.length - 1].id).toBe("latest");
  });

  it("drops chips that point at the same release as an earlier chip", () => {
    const sparse = [
      { releaseNumber: 9, date: "2026-01-01" },
      { releaseNumber: 5, date: "2019-01-01" },
    ];
    const picks = buildQuickPicks(sparse);
    expect(picks.map((pick) => pick.release.releaseNumber)).toEqual([5, 9]);
    expect(picks.map((pick) => pick.id)).toEqual(["2014", "latest"]);
  });

  it("returns the latest release regardless of input order", () => {
    expect(latestRelease([...releases].reverse())?.releaseNumber).toBe(3692);
    expect(sortReleases([...releases].reverse())[0].date).toBe("2026-11-18");
  });
});

describe("tile URL, labels and fallback list", () => {
  it("substitutes the release number into the Esri Wayback tile template", () => {
    expect(waybackTileUrl(3692)).toBe(
      "https://wayback.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/WMTS/1.0.0/default028mm/MapServer/tile/3692/{z}/{y}/{x}",
    );
    expect(WAYBACK_ATTRIBUTION).toBe("Esri, Maxar, Earthstar Geographics");
  });

  it("formats dates in Bangla", () => {
    expect(formatWaybackDateBn("2026-11-18")).toBe("১৮ নভেম্বর ২০২৬");
    expect(formatWaybackDateBn("2014-07-02")).toBe("২ জুলাই ২০১৪");
  });

  it("bundles a valid, newest-first fallback list that yields all quick picks", () => {
    expect(sortReleases(FALLBACK_WAYBACK_RELEASES)).toEqual([...FALLBACK_WAYBACK_RELEASES]);
    expect(buildQuickPicks(FALLBACK_WAYBACK_RELEASES)).toHaveLength(6);
  });
});

describe("wmtsItemUrlToXyz ({level}/{row}/{col} -> {z}/{y}/{x})", () => {
  it("replaces the WMTS tokens with XYZ tokens", () => {
    expect(wmtsItemUrlToXyz(`${BASE}/3026/{level}/{row}/{col}`)).toBe(`${BASE}/3026/{z}/{y}/{x}`);
  });

  it("fills to the same tile as Esri's level/row/col for Dhaka", () => {
    const xyz = wmtsItemUrlToXyz(`${BASE}/3692/{level}/{row}/{col}`)!;
    const tile = xyz.replace("{z}", "17").replace("{y}", "56610").replace("{x}", "98449");
    expect(tile).toBe(`${BASE}/3692/17/56610/98449`);
  });

  it("rejects other hosts, missing or duplicated tokens and non-strings", () => {
    expect(wmtsItemUrlToXyz("https://example.com/tile/1/{level}/{row}/{col}")).toBeNull();
    expect(wmtsItemUrlToXyz(`${BASE}/1/{level}/{row}`)).toBeNull();
    expect(wmtsItemUrlToXyz(`${BASE}/1/{level}/{row}/{col}/{col}`)).toBeNull();
    expect(wmtsItemUrlToXyz(undefined)).toBeNull();
  });

  it("parseWaybackConfig keeps the converted itemURL for every release", () => {
    for (const release of parseWaybackConfig(fixture)) {
      expect(release.tileUrl).toBe(`${BASE}/${release.releaseNumber}/{z}/{y}/{x}`);
      expect(waybackTileUrl(release)).toBe(release.tileUrl);
    }
  });

  it("uses the itemURL as given, not a rebuilt template", () => {
    const [release] = parseWaybackConfig({
      "999": { itemTitle: "World Imagery (Wayback 2020-01-01)", itemURL: `${BASE}/12345/{level}/{row}/{col}` },
    });
    expect(waybackTileUrl(release)).toBe(`${BASE}/12345/{z}/{y}/{x}`);
  });

  it("falls back to the official template when itemURL is missing or untrusted", () => {
    const [release] = parseWaybackConfig({
      "777": { itemTitle: "World Imagery (Wayback 2020-01-01)", itemURL: "https://evil.example/{level}/{row}/{col}" },
    });
    expect(release.tileUrl).toBeUndefined();
    expect(waybackTileUrl(release)).toBe(`${BASE}/777/{z}/{y}/{x}`);
  });
});
