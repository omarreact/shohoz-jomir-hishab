import {
  DEFAULT_SURVEY_LAYER,
  SURVEY_LAYER_OPTIONS,
  applySurveyLayer,
  surveyLayerFromVisibility,
  canToggleRasterLayer,
  defaultRasterLayerVisibility,
  hideAvailableRasterLayers,
  setRasterLayerVisibility,
  shouldShowSurveyBoundary,
} from "./layerControlPolicy";
import {
  ADVANCED_LAYER_VISIBILITY,
  PUBLIC_LAYER_VISIBILITY,
  type LayerKey,
} from "./mapConstants";

describe("GIS layer checkbox access and visibility", () => {
  it("allows anonymous visitors to toggle only already-public RS and MS rasters", () => {
    const allowed = (Object.keys(PUBLIC_LAYER_VISIBILITY) as LayerKey[]).filter((key) =>
      canToggleRasterLayer(key, false),
    );
    expect(allowed).toEqual(["rs", "ms"]);
    expect(canToggleRasterLayer("dap", true)).toBe(true);
    expect(canToggleRasterLayer("flood", true)).toBe(true);
  });

  it("unchecks RS/MS independently without mutating state or advancing privileges", () => {
    const start = { ...defaultRasterLayerVisibility(false), ms: true };
    const next = setRasterLayerVisibility(start, "rs", false, false);
    expect(next.rs).toBe(false);
    expect(next.ms).toBe(true);
    expect(start.rs).toBe(true);
    expect(setRasterLayerVisibility(next, "dap", true, false)).toBe(next);
  });

  it("hides only permitted public layers when visitor presses all off", () => {
    const start = { ...PUBLIC_LAYER_VISIBILITY, ms: true, dap: true, flood: true };
    const next = hideAvailableRasterLayers(start, false);
    expect(next.rs).toBe(false);
    expect(next.ms).toBe(false);
    expect(next.dap).toBe(true);
    expect(next.flood).toBe(true);
    expect(start.rs).toBe(true);
  });

  it("allows an authenticated visitor to hide all raster overlays", () => {
    const next = hideAvailableRasterLayers(defaultRasterLayerVisibility(true), true);
    expect(Object.values(next).every((visible) => visible === false)).toBe(true);
    expect(defaultRasterLayerVisibility(true)).toEqual(ADVANCED_LAYER_VISIBILITY);
  });

  it("restores default public and authenticated layer presets without shared references", () => {
    expect(defaultRasterLayerVisibility(false)).toEqual(PUBLIC_LAYER_VISIBILITY);
    expect(defaultRasterLayerVisibility(false)).not.toBe(PUBLIC_LAYER_VISIBILITY);
    expect(defaultRasterLayerVisibility(true)).toEqual(ADVANCED_LAYER_VISIBILITY);
  });

  it("never shows RS/MS vector boundaries after its raster layer is unchecked", () => {
    expect(shouldShowSurveyBoundary(false, true)).toBe(false);
    expect(shouldShowSurveyBoundary(true, false)).toBe(false);
    expect(shouldShowSurveyBoundary(true, true)).toBe(true);
  });

  it("opens on RS only and keeps every other overlay off by default", () => {
    expect(DEFAULT_SURVEY_LAYER).toBe("rs");
    for (const isAdvanced of [false, true]) {
      const visible = defaultRasterLayerVisibility(isAdvanced);
      expect(visible).toEqual({ dap: false, rs: true, ms: false, flood: false, boundary: false, transport: false });
    }
    expect(surveyLayerFromVisibility(defaultRasterLayerVisibility(false))).toBe("rs");
  });

  it("offers only RS / MS / RS + MS in the জরিপ স্তর control", () => {
    expect(SURVEY_LAYER_OPTIONS.map((option) => option.label)).toEqual(["RS", "MS", "RS + MS"]);
    const start = defaultRasterLayerVisibility(true);
    expect(applySurveyLayer(start, "ms")).toEqual({ ...start, rs: false, ms: true });
    expect(applySurveyLayer(start, "all")).toEqual({ ...start, rs: true, ms: true });
    expect(applySurveyLayer({ ...start, flood: true }, "rs")).toEqual({ ...start, flood: true, rs: true, ms: false });
    expect(surveyLayerFromVisibility({ rs: false, ms: true })).toBe("ms");
    expect(surveyLayerFromVisibility({ rs: true, ms: true })).toBe("all");
    expect(surveyLayerFromVisibility({ rs: false, ms: false })).toBeNull();
  });
});
