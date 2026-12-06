import type {
  CircleLayerSpecification,
  FillLayerSpecification,
  LineLayerSpecification,
  RasterLayerSpecification,
  SymbolLayerSpecification,
} from "maplibre-gl";
import {
  PLOT_CASING_EXTRA_PX,
  PLOT_CASING_OPACITY,
  PLOT_FILL_OPACITY,
  PLOT_LINE_COLORS,
  SELECTED_LINE_EXTRA_PX,
  plotLineWidthExpression,
} from "./plotLineStyle";
import {
  RASTER_LAYERS,
  RASTER_SOURCES,
  VECTOR_LAYERS,
  VECTOR_SOURCES,
  type BasemapKey,
  type MapRasterKey,
} from "./types";

export const VECTOR_LAYER_STYLES = {
  rsBoundaryFill: {
    id: VECTOR_LAYERS.rsBoundaryFill,
    type: "fill",
    source: VECTOR_SOURCES.rsBoundary,
    paint: { "fill-color": PLOT_LINE_COLORS.casing, "fill-opacity": PLOT_FILL_OPACITY },
  } satisfies FillLayerSpecification,
  rsBoundaryCasing: {
    id: VECTOR_LAYERS.rsBoundaryCasing,
    type: "line",
    source: VECTOR_SOURCES.rsBoundary,
    layout: { "line-join": "round", "line-cap": "round" },
    paint: {
      "line-color": PLOT_LINE_COLORS.casing,
      "line-width": plotLineWidthExpression(PLOT_CASING_EXTRA_PX) as unknown as number,
      "line-opacity": PLOT_CASING_OPACITY,
    },
  } satisfies LineLayerSpecification,
  rsBoundaryLine: {
    id: VECTOR_LAYERS.rsBoundaryLine,
    type: "line",
    source: VECTOR_SOURCES.rsBoundary,
    layout: { "line-join": "round", "line-cap": "round" },
    paint: { "line-color": "#181e1d", "line-width": plotLineWidthExpression() as unknown as number, "line-opacity": 1 },
  } satisfies LineLayerSpecification,
  msBoundaryFill: {
    id: VECTOR_LAYERS.msBoundaryFill,
    type: "fill",
    source: VECTOR_SOURCES.msBoundary,
    paint: { "fill-color": PLOT_LINE_COLORS.casing, "fill-opacity": PLOT_FILL_OPACITY },
  } satisfies FillLayerSpecification,
  msBoundaryCasing: {
    id: VECTOR_LAYERS.msBoundaryCasing,
    type: "line",
    source: VECTOR_SOURCES.msBoundary,
    layout: { "line-join": "round", "line-cap": "round" },
    paint: {
      "line-color": PLOT_LINE_COLORS.casing,
      "line-width": plotLineWidthExpression(PLOT_CASING_EXTRA_PX) as unknown as number,
      "line-opacity": PLOT_CASING_OPACITY,
    },
  } satisfies LineLayerSpecification,
  msBoundaryLine: {
    id: VECTOR_LAYERS.msBoundaryLine,
    type: "line",
    source: VECTOR_SOURCES.msBoundary,
    layout: { "line-join": "round", "line-cap": "round" },
    paint: { "line-color": "#dc2626", "line-width": plotLineWidthExpression() as unknown as number, "line-opacity": 1 },
  } satisfies LineLayerSpecification,
  rsPlotLabels: {
    id: VECTOR_LAYERS.rsPlotLabels,
    type: "symbol",
    source: VECTOR_SOURCES.rsBoundary,
    minzoom: 17,
    layout: {
      "text-field": ["coalesce", ["get", "label"], ["get", "rs_plot_no"], ["concat", "RS-", ["to-string", ["get", "plot_no"]]], ""],
      "text-size": 12,
      "text-anchor": "center",
      "text-allow-overlap": false,
      "symbol-placement": "point",
    },
    paint: { "text-color": "#161e1b", "text-halo-color": "#ffffff", "text-halo-width": 1.8, "text-halo-blur": 0.15 },
  } satisfies SymbolLayerSpecification,
  msPlotLabels: {
    id: VECTOR_LAYERS.msPlotLabels,
    type: "symbol",
    source: VECTOR_SOURCES.msBoundary,
    minzoom: 17,
    layout: {
      "text-field": ["coalesce", ["get", "label"], ["get", "ms_plot_no"], ["concat", "MS-", ["to-string", ["get", "plot_no"]]], ""],
      "text-size": 12,
      "text-anchor": "center",
      "text-allow-overlap": false,
      "symbol-placement": "point",
    },
    paint: { "text-color": "#b91c1c", "text-halo-color": "#ffffff", "text-halo-width": 1.8, "text-halo-blur": 0.15 },
  } satisfies SymbolLayerSpecification,
  selectedPlotFill: {
    id: VECTOR_LAYERS.selectedPlotFill,
    type: "fill",
    source: VECTOR_SOURCES.selectedPlot,
    paint: { "fill-color": ["case", ["==", ["get", "_layer_source"], "ms"], "#fecaca", "#cbd5e1"], "fill-opacity": 0.12 },
  } satisfies FillLayerSpecification,
  selectedPlotCasing: {
    id: VECTOR_LAYERS.selectedPlotCasing,
    type: "line",
    source: VECTOR_SOURCES.selectedPlot,
    layout: { "line-join": "round", "line-cap": "round" },
    paint: {
      "line-color": PLOT_LINE_COLORS.casing,
      "line-width": plotLineWidthExpression(PLOT_CASING_EXTRA_PX + SELECTED_LINE_EXTRA_PX) as unknown as number,
      "line-opacity": 0.95,
    },
  } satisfies LineLayerSpecification,
  selectedPlotLine: {
    id: VECTOR_LAYERS.selectedPlotLine,
    type: "line",
    source: VECTOR_SOURCES.selectedPlot,
    layout: { "line-join": "round", "line-cap": "round" },
    paint: {
      "line-color": ["case", ["==", ["get", "_layer_source"], "ms"], "#dc2626", "#181e1d"],
      "line-width": plotLineWidthExpression(SELECTED_LINE_EXTRA_PX) as unknown as number,
      "line-opacity": 1,
    },
  } satisfies LineLayerSpecification,
  locationPoint: {
    id: VECTOR_LAYERS.locationPoint,
    type: "circle",
    source: VECTOR_SOURCES.location,
    paint: { "circle-color": "#2563eb", "circle-radius": 6, "circle-opacity": 0.9, "circle-stroke-color": "#ffffff", "circle-stroke-width": 2 },
  } satisfies CircleLayerSpecification,
  accuracyFill: {
    id: VECTOR_LAYERS.accuracyFill,
    type: "fill",
    source: VECTOR_SOURCES.accuracy,
    paint: { "fill-color": "#2563eb", "fill-opacity": 0.08, "fill-outline-color": "#2563eb" },
  } satisfies FillLayerSpecification,
  accuracyLine: {
    id: VECTOR_LAYERS.accuracyLine,
    type: "line",
    source: VECTOR_SOURCES.accuracy,
    paint: { "line-color": "#2563eb", "line-width": 1.5, "line-opacity": 0.55 },
  } satisfies LineLayerSpecification,
} as const;

export const BASEMAP_RASTER_LAYERS: Record<BasemapKey, RasterLayerSpecification> = {
  osm: { id: RASTER_LAYERS.basemapOsm, type: "raster", source: RASTER_SOURCES.basemapOsm, paint: { "raster-opacity": 1 } },
  light: { id: RASTER_LAYERS.basemapLight, type: "raster", source: RASTER_SOURCES.basemapLight, paint: { "raster-opacity": 1 } },
  satellite: { id: RASTER_LAYERS.basemapSatellite, type: "raster", source: RASTER_SOURCES.basemapSatellite, paint: { "raster-opacity": 1, "raster-contrast": 0.08, "raster-saturation": 0.05 } },
  wayback: { id: RASTER_LAYERS.basemapWayback, type: "raster", source: RASTER_SOURCES.basemapWayback, paint: { "raster-opacity": 1 } },
  sentinel2016: { id: RASTER_LAYERS.basemapSentinel2016, type: "raster", source: RASTER_SOURCES.basemapSentinel2016, paint: { "raster-opacity": 1 } },
};

export const RAJUK_RASTER_LAYERS: Record<MapRasterKey, RasterLayerSpecification> = {
  dap: { id: RASTER_LAYERS.dap, type: "raster", source: RASTER_SOURCES.dap, paint: { "raster-opacity": 0.78 } },
  rs: { id: RASTER_LAYERS.rs, type: "raster", source: RASTER_SOURCES.rs, paint: { "raster-opacity": 0.78 } },
  ms: { id: RASTER_LAYERS.ms, type: "raster", source: RASTER_SOURCES.ms, paint: { "raster-opacity": 0.72 } },
  flood: { id: RASTER_LAYERS.flood, type: "raster", source: RASTER_SOURCES.flood, paint: { "raster-opacity": 0.78 } },
  boundary: { id: RASTER_LAYERS.boundary, type: "raster", source: RASTER_SOURCES.boundary, paint: { "raster-opacity": 0.78 } },
  transport: { id: RASTER_LAYERS.transport, type: "raster", source: RASTER_SOURCES.transport, paint: { "raster-opacity": 0.78 } },
};
