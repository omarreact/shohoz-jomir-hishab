import { plotLineWidthExpression } from "./plotLineStyle";
import {
  BASEMAP_SOURCE_DEFINITIONS,
  BASEMAP_SOURCE_IDS,
  BASEMAP_LAYER_IDS,
} from "./types";
import { FREE_IMAGERY_OPTIONS, PUBLIC_BASEMAP_KEYS, PUBLIC_LAYER_OPACITY, ADVANCED_LAYER_OPACITY } from "./mapConstants";
import { BASEMAP_RASTER_LAYERS, VECTOR_LAYER_STYLES } from "./layers";

describe("LandBD publicly usable imagery", () => {
  it("registers every selectable basemap with stable source and layer IDs", () => {
    for (const key of PUBLIC_BASEMAP_KEYS) {
      expect(BASEMAP_SOURCE_DEFINITIONS[key]).toBeDefined();
      expect(BASEMAP_SOURCE_IDS[key]).toBeTruthy();
      expect(BASEMAP_LAYER_IDS[key]).toBeTruthy();
    }
  });

  it("offers Esri Wayback with the release tile URL, attribution and a date-free default", () => {
    const wayback = BASEMAP_SOURCE_DEFINITIONS.wayback;
    expect(wayback.tiles?.[0]).toMatch(
      /^https:\/\/wayback\.maptiles\.arcgis\.com\/arcgis\/rest\/services\/World_Imagery\/WMTS\/1\.0\.0\/default028mm\/MapServer\/tile\/\d+\/\{z\}\/\{y\}\/\{x\}$/,
    );
    expect(wayback.attribution).toContain("Esri, Maxar, Earthstar Geographics");
    expect(PUBLIC_BASEMAP_KEYS).toContain("wayback");
    expect(BASEMAP_LAYER_IDS.wayback).toBe("basemap-wayback-layer");
    expect(BASEMAP_RASTER_LAYERS.wayback.source).toBe(BASEMAP_SOURCE_IDS.wayback);
  });

  it("registers no NASA satellite basemap keys", () => {
    const keys = Object.keys(BASEMAP_SOURCE_DEFINITIONS).sort();
    expect(keys).toEqual(["light", "osm", "satellite", "sentinel2016", "wayback"]);
  });

  it("limits EOxCloudless free commercial integration to 2016", () => {
    expect(BASEMAP_SOURCE_DEFINITIONS.sentinel2016.tiles?.[0]).toContain("/s2cloudless_3857/");
    expect(BASEMAP_SOURCE_DEFINITIONS.sentinel2016.attribution).toContain("EOxCloudless");
    expect(FREE_IMAGERY_OPTIONS.some((item) => item.key === "sentinel2016")).toBe(true);
    expect(FREE_IMAGERY_OPTIONS).toHaveLength(1);
  });

  it("keeps satellite imagery legible below RS/MS cadastral raster tiles", () => {
    expect(PUBLIC_LAYER_OPACITY.rs).toBeGreaterThan(0);
    expect(PUBLIC_LAYER_OPACITY.rs).toBeLessThan(1);
    expect(PUBLIC_LAYER_OPACITY.ms).toBeGreaterThan(0);
    expect(PUBLIC_LAYER_OPACITY.ms).toBeLessThan(1);
  });
  it("keeps the high-resolution satellite image visible beneath cadastral overlays", () => {
    // RAJUK survey tiles are transparent PNGs with 1px lines, so a high opacity
    // keeps those lines dark while the satellite image stays visible between them.
    expect(PUBLIC_LAYER_OPACITY.rs).toBe(0.9);
    expect(PUBLIC_LAYER_OPACITY.ms).toBe(0.85);
    expect(ADVANCED_LAYER_OPACITY.rs).toBe(0.9);
    expect(ADVANCED_LAYER_OPACITY.ms).toBe(0.85);

    expect(BASEMAP_RASTER_LAYERS.satellite.paint?.["raster-contrast"]).toBe(0.08);
    expect(BASEMAP_RASTER_LAYERS.satellite.paint?.["raster-saturation"]).toBe(0.05);

    // Plot lines are zoom-scaled (about 2px at zoom 16); see plotLineStyle.test.ts.
    expect(VECTOR_LAYER_STYLES.rsBoundaryLine.paint["line-width"]).toEqual(plotLineWidthExpression());
    expect(VECTOR_LAYER_STYLES.msBoundaryLine.paint["line-width"]).toEqual(plotLineWidthExpression());
    expect(VECTOR_LAYER_STYLES.selectedPlotFill.paint["fill-opacity"]).toBeLessThanOrEqual(0.15);
  });

});
