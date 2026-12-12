import {
  FALLBACK_SETTLEMENT_LAYERS,
  intersectBounds,
  isSettlementTileTemplate,
  layerTileUrl,
  loadSettlementLayers,
  parseCatalogIds,
  parseTileJson,
} from "./settlementCatalog";
import { bestExportZoom, fitsExport, tileRange } from "./xyz";

const catalog = {
  tiles: {
    Orthophoto: { content_type: "image/png", name: "Purbachal_Tiles_New" },
    Patira_2003_Satellite: { content_type: "image/png" },
    parcels: { content_type: "application/x-protobuf" },
    "bad id/../x": { content_type: "image/png" },
  },
};
const ortho = {
  tilejson: "3.0.0",
  tiles: ["https://tiles.settlement.gov.bd/Orthophoto/{z}/{x}/{y}"],
  bounds: [90.4704, 23.811, 90.4996, 23.8483],
  minzoom: 12,
  maxzoom: 22,
  description: "Purbachal_Tiles_New",
};

describe("settlement catalogue parsing", () => {
  it("keeps only raster sets with safe ids", () => {
    expect(parseCatalogIds(catalog)).toEqual(["Orthophoto", "Patira_2003_Satellite"]);
    expect(parseCatalogIds(null)).toEqual([]);
  });

  it("parses a TileJSON into a Bangla-named layer", () => {
    const layer = parseTileJson("Orthophoto", ortho);
    expect(layer).toMatchObject({ id: "Orthophoto", name: "পূর্বাচল অর্থোফটো", minzoom: 12, maxzoom: 22 });
    expect(layer && layerTileUrl(layer, { z: 17, x: 98480, y: 56598 })).toBe(
      "https://tiles.settlement.gov.bd/Orthophoto/17/98480/56598",
    );
  });

  it("rejects templates on other hosts or for other layers, and bad bounds", () => {
    expect(parseTileJson("Orthophoto", { ...ortho, tiles: ["https://evil.example/Orthophoto/{z}/{x}/{y}"] })).toBeNull();
    expect(parseTileJson("Orthophoto", { ...ortho, tiles: ["https://tiles.settlement.gov.bd/Other/{z}/{x}/{y}"] })).toBeNull();
    expect(parseTileJson("Orthophoto", { ...ortho, bounds: [91, 23, 90, 24] })).toBeNull();
    expect(isSettlementTileTemplate("https://tiles.settlement.gov.bd/X/{z}/{x}/{y}", "X")).toBe(true);
  });

  it("loads the live catalogue and falls back to the snapshot when it fails", async () => {
    const ok = jest.fn(async (url: string) => ({
      ok: true,
      json: async () => (url.endsWith("/catalog") ? catalog : url.endsWith("/Orthophoto") ? ortho : { tiles: [] }),
    })) as unknown as typeof fetch;
    const live = await loadSettlementLayers(ok);
    expect(live.source).toBe("network");
    expect(live.layers.map((l) => l.id)).toEqual(["Orthophoto"]);

    const down = jest.fn(async () => { throw new Error("offline"); }) as unknown as typeof fetch;
    const fallback = await loadSettlementLayers(down);
    expect(fallback.source).toBe("fallback");
    expect(fallback.layers).toHaveLength(FALLBACK_SETTLEMENT_LAYERS.length);
  });
});

describe("export extent helpers", () => {
  it("intersects boxes", () => {
    expect(intersectBounds([0, 0, 2, 2], [1, 1, 3, 3])).toEqual([1, 1, 2, 2]);
    expect(intersectBounds([0, 0, 1, 1], [2, 2, 3, 3])).toBeNull();
  });

  it("picks the highest zoom whose tile range fits one canvas", () => {
    const b = { west: 90.48, south: 23.82, east: 90.49, north: 23.83 };
    const z = bestExportZoom(b, 12, 22);
    expect(z).not.toBeNull();
    expect(fitsExport(tileRange(b, z!))).toBe(true);
    if (z! < 22) expect(fitsExport(tileRange(b, z! + 1))).toBe(false);
    expect(bestExportZoom({ west: 80, south: 10, east: 100, north: 30 }, 12, 22)).toBeNull();
  });
});
