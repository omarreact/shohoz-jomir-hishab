import type {
  GeoJSONSourceSpecification,
  RasterLayerSpecification,
  RasterSourceSpecification,
  SourceSpecification,
} from "maplibre-gl";
import {
  DEFAULT_WAYBACK_RELEASE,
  WAYBACK_MAX_NATIVE_ZOOM,
  waybackAttribution,
  waybackTileUrl,
  WAYBACK_TILE_SIZE,
  type WaybackRelease,
} from "../wayback/waybackReleases";

import {
  OSM_MAX_NATIVE_ZOOM,
  WORLD_IMAGERY_ATTRIBUTION,
  WORLD_IMAGERY_MAX_NATIVE_ZOOM,
  WORLD_IMAGERY_TILE_URL,
} from "./basemapZoom";
export type BasemapKey = "osm" | "light" | "satellite" | "sentinel2016" | "wayback";
export type MapRasterKey = "dap" | "rs" | "ms" | "flood" | "boundary" | "transport";
export type VectorKey = "rsBoundary" | "msBoundary" | "selectedPlot" | "location" | "accuracy" | "rsPlotLabels" | "msPlotLabels";

/** MapLibre/GeoJSON coordinate order: [longitude, latitude]. */
export type LngLatTuple = [longitude: number, latitude: number];

export const RASTER_SOURCES = {
  basemapOsm: "basemap-osm",
  basemapLight: "basemap-light",
  basemapSatellite: "basemap-satellite",
  basemapSentinel2016: "basemap-sentinel-2016",
  basemapWayback: "basemap-wayback",
  dap: "raster-dap",
  rs: "raster-rs",
  ms: "raster-ms",
  flood: "raster-flood",
  boundary: "raster-boundary",
  transport: "raster-transport",
} as const;

export const VECTOR_SOURCES = {
  rsBoundary: "vector-rs-boundary",
  msBoundary: "vector-ms-boundary",
  selectedPlot: "vector-selected-plot",
  location: "vector-location",
  accuracy: "vector-accuracy",
} as const;

export const RASTER_LAYERS = {
  basemapOsm: "basemap-osm-layer",
  basemapLight: "basemap-light-layer",
  basemapSatellite: "basemap-satellite-layer",
  basemapSentinel2016: "basemap-sentinel-2016-layer",
  basemapWayback: "basemap-wayback-layer",
  dap: "raster-dap-layer",
  rs: "raster-rs-layer",
  ms: "raster-ms-layer",
  flood: "raster-flood-layer",
  boundary: "raster-boundary-layer",
  transport: "raster-transport-layer",
} as const;

/** Centralized IDs keep the basemap controller and raster registry in sync. */
export const BASEMAP_SOURCE_IDS: Record<BasemapKey, string> = {
  osm: RASTER_SOURCES.basemapOsm,
  light: RASTER_SOURCES.basemapLight,
  satellite: RASTER_SOURCES.basemapSatellite,
  sentinel2016: RASTER_SOURCES.basemapSentinel2016,
  wayback: RASTER_SOURCES.basemapWayback,
};

export const BASEMAP_LAYER_IDS: Record<BasemapKey, string> = {
  osm: RASTER_LAYERS.basemapOsm,
  light: RASTER_LAYERS.basemapLight,
  satellite: RASTER_LAYERS.basemapSatellite,
  sentinel2016: RASTER_LAYERS.basemapSentinel2016,
  wayback: RASTER_LAYERS.basemapWayback,
};

export const VECTOR_LAYERS = {
  rsBoundaryFill: "vector-rs-boundary-fill",
  rsBoundaryCasing: "vector-rs-boundary-casing",
  rsBoundaryLine: "vector-rs-boundary-line",
  msBoundaryCasing: "vector-ms-boundary-casing",
  msBoundaryFill: "vector-ms-boundary-fill",
  msBoundaryLine: "vector-ms-boundary-line",
  selectedPlotFill: "vector-selected-plot-fill",
  selectedPlotCasing: "vector-selected-plot-casing",
  selectedPlotLine: "vector-selected-plot-line",
  locationPoint: "vector-location-point",
  rsPlotLabels: "vector-rs-plot-labels",
  msPlotLabels: "vector-ms-plot-labels",
  accuracyFill: "vector-accuracy-fill",
  accuracyLine: "vector-accuracy-line",
} as const;

export type MapSourceId =
  | (typeof RASTER_SOURCES)[keyof typeof RASTER_SOURCES]
  | (typeof VECTOR_SOURCES)[keyof typeof VECTOR_SOURCES];

export type MapLayerId =
  | (typeof RASTER_LAYERS)[keyof typeof RASTER_LAYERS]
  | (typeof VECTOR_LAYERS)[keyof typeof VECTOR_LAYERS];

export type MapLibreRasterSource = RasterSourceSpecification;
export type MapLibreGeoJsonSource = GeoJSONSourceSpecification;
export type MapLibreSource = SourceSpecification;
export type MapLibreRasterLayer = RasterLayerSpecification;

export const EMPTY_FEATURE_COLLECTION = {
  type: "FeatureCollection" as const,
  features: [],
};

/** Existing Leaflet map extent, retained as [south, west], [north, east]. */
export const DAP_BOUNDS: [[number, number], [number, number]] = [
  [23.5527, 90.2079],
  [24.1033, 90.6041],
];

/** Historical map center in MapLibre/GeoJSON order: [longitude, latitude]. */
export const RAJUK_START_CENTER: LngLatTuple = [90.4125, 23.8103];
export const RAJUK_START_ZOOM = 12;

export const HISTORIC_2003_CENTER: LngLatTuple = [90.48911986, 23.82810618];
export const HISTORIC_2003_ZOOM = 14;
/**
 * Dag boundaries are drawn as vectors only from this zoom. Below it the RAJUK
 * raster tiles show survey lines; above it a viewport holds few enough plots
 * for the vector query to return every one of them.
 */
export const MIN_ZOOM_FOR_VECTOR = 16;
/** Max plots per viewport request (server cap is 800). Truncated sets are not drawn. */
export const VECTOR_PLOT_LIMIT = 800;
export const GIS_REQUEST_TIMEOUT_MS = 15_000;
export const GIS_TIMEOUT_MESSAGE = "নেটওয়ার্ক ধীরগতির কারণে অনুরোধ বাতিল হয়েছে";

const transparentTile =
  "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

/** Esri Wayback raster source for one release (swapped in place via setTiles when the date changes). */
export function waybackSourceDefinition(
  release: WaybackRelease,
  maxzoom: number = WAYBACK_MAX_NATIVE_ZOOM,
): RasterSourceSpecification {
  return {
    type: "raster",
    tiles: [waybackTileUrl(release)],
    tileSize: WAYBACK_TILE_SIZE,
    attribution: waybackAttribution(release),
    maxzoom,
  };
}

export const BASEMAP_SOURCE_DEFINITIONS: Record<BasemapKey, RasterSourceSpecification> = {
  osm: {
    type: "raster",
    tiles: [
      "https://a.tile.openstreetmap.org/{z}/{x}/{y}.png",
      "https://b.tile.openstreetmap.org/{z}/{x}/{y}.png",
      "https://c.tile.openstreetmap.org/{z}/{x}/{y}.png",
    ],
    tileSize: 256,
    attribution: "© OpenStreetMap contributors",
    maxzoom: OSM_MAX_NATIVE_ZOOM,
  },
  light: {
    type: "raster",
    tiles: [
      "https://a.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png",
      "https://b.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png",
      "https://c.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png",
    ],
    tileSize: 256,
    attribution: "© OpenStreetMap © CARTO",
    maxzoom: 21,
  },
  satellite: {
    type: "raster",
    tiles: [WORLD_IMAGERY_TILE_URL],
    tileSize: 256,
    attribution: WORLD_IMAGERY_ATTRIBUTION,
    maxzoom: WORLD_IMAGERY_MAX_NATIVE_ZOOM,
  },
  sentinel2016: {
    type: "raster",
    tiles: [
      "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/GoogleMapsCompatible/{z}/{y}/{x}.jpg",
    ],
    tileSize: 256,
    attribution: '© <a href="https://cloudless.eox.at" target="_blank" rel="noopener noreferrer">EOxCloudless</a> by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016 & 2017)',
    // CC BY 4.0; the later EOxCloudless free vintages are non-commercial only.
    maxzoom: 13,
  },
  wayback: waybackSourceDefinition(DEFAULT_WAYBACK_RELEASE),
};

export const RAJUK_RASTER_SOURCE_DEFINITIONS: Record<MapRasterKey, RasterSourceSpecification> = {
  dap: { type: "raster", tiles: ["/api/rajuk/tile/dap/{z}/{y}/{x}"], tileSize: 256, maxzoom: 21 },
  rs: { type: "raster", tiles: ["/api/rajuk/tile/rs/{z}/{y}/{x}"], tileSize: 256, maxzoom: 21 },
  ms: { type: "raster", tiles: ["/api/rajuk/tile/ms/{z}/{y}/{x}"], tileSize: 256, maxzoom: 21 },
  flood: { type: "raster", tiles: ["/api/rajuk/tile/flood/{z}/{y}/{x}"], tileSize: 256, maxzoom: 21 },
  boundary: { type: "raster", tiles: ["/api/rajuk/tile/boundary/{z}/{y}/{x}"], tileSize: 256, maxzoom: 21 },
  transport: { type: "raster", tiles: ["/api/rajuk/tile/transport/{z}/{y}/{x}"], tileSize: 256, maxzoom: 21 },
};

export const TRANSPARENT_TILE_URL = transparentTile;
