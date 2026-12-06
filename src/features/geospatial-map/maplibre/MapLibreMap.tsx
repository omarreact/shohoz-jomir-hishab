"use client";

import "maplibre-gl/dist/maplibre-gl.css";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import * as maplibregl from "maplibre-gl";
import { configureMapLibreWorker } from "./configureMapLibreWorker";
import type { Map as MapLibreInstance, RasterTileSource } from "maplibre-gl";
import type { FeatureCollection, Geometry } from "geojson";
import type { RajukPlotFeature } from "@/src/types/rajuk-runtime";
import { useAuth } from "@/src/modules/auth/hooks/useAuth";
import { logger } from "@/src/shared/utils/logger";
import { sendPlotToFaraez, sendPlotToKhatiyan } from "@/src/modules/khatiyan/gis-bridge";
import { useLiveLocationTracking } from "@/src/features/geospatial-map/hooks/useLiveLocationTracking";
import {
  BASEMAP_SOURCE_DEFINITIONS,
  BASEMAP_SOURCE_IDS,
  BASEMAP_LAYER_IDS,
  EMPTY_FEATURE_COLLECTION,
  RAJUK_START_CENTER,
  RAJUK_START_ZOOM,
  MIN_ZOOM_FOR_VECTOR,
  VECTOR_PLOT_LIMIT,
  RAJUK_RASTER_SOURCE_DEFINITIONS,
  RASTER_LAYERS,
  RASTER_SOURCES,
  VECTOR_LAYERS,
  VECTOR_SOURCES,
  waybackSourceDefinition,
  type BasemapKey,
  type MapRasterKey,
} from "./types";
import { BASEMAP_RASTER_LAYERS, RAJUK_RASTER_LAYERS, VECTOR_LAYER_STYLES } from "./layers";
import {
  detailRows,
  featuresToFc,
  fetchWithTimeout,
  isMsFeature,
  sanitizeRajukFeatures,
  updateSourceData,
} from "./mapUtils";
import {
  ADVANCED_LAYER_OPACITY,
  ADVANCED_LAYER_VISIBILITY,
  PUBLIC_BASEMAP_KEYS,
  PUBLIC_LAYER_OPACITY,
  PUBLIC_LAYER_VISIBILITY,
  type LayerKey,
  type Tab,
} from "./mapConstants";
import {
  DEFAULT_WAYBACK_RELEASE,
  WAYBACK_FALLBACK_NATIVE_ZOOM,
  WAYBACK_MAX_NATIVE_ZOOM,
  waybackTileUrl,
  type WaybackRelease,
} from "../wayback/waybackReleases";
import MapLibreMapView from "./MapLibreMapView";
import type { PlotSearchOptions } from "./RajukPlotFinder";
import { bindMapViewport } from "./mapViewport";
import {
  applySurveyLayer,
  shouldShowSurveyBoundary,
  surveyLayerFromVisibility,
  type SurveyLayer,
} from "./layerControlPolicy";

const EMPTY_GEOJSON = EMPTY_FEATURE_COLLECTION as FeatureCollection<Geometry>;

function featureCenter(feature: RajukPlotFeature): [number, number] | null {
  const points = feature.geometry?.rings?.flat() ?? [];
  if (!points.length) return null;
  let west = Number.POSITIVE_INFINITY;
  let east = Number.NEGATIVE_INFINITY;
  let south = Number.POSITIVE_INFINITY;
  let north = Number.NEGATIVE_INFINITY;
  for (const [lng, lat] of points) {
    if (!Number.isFinite(lng) || !Number.isFinite(lat)) continue;
    west = Math.min(west, lng);
    east = Math.max(east, lng);
    south = Math.min(south, lat);
    north = Math.max(north, lat);
  }
  if (![west, east, south, north].every(Number.isFinite)) return null;
  return [(west + east) / 2, (south + north) / 2];
}

function buildDagPopupContent(feature: RajukPlotFeature): HTMLElement {
  const kind = isMsFeature(feature) ? "ms" : "rs";
  const rows = detailRows(feature, kind);
  const section = document.createElement("section");
  section.className = "landbd-dag-popup-card";
  section.setAttribute("aria-label", "নির্বাচিত দাগের তথ্য");

  const title = document.createElement("h2");
  title.className = "landbd-dag-popup-title";
  const rawNumber = rows[0]?.[1] && rows[0][1] !== "—" ? rows[0][1] : "তথ্য পাওয়া যায়নি";
  const number = String(rawNumber).replace(/^(?:RS|MS)-/i, "");
  title.textContent = (kind === "ms" ? "MS দাগ " : "RS দাগ ") + number;
  section.appendChild(title);

  const list = document.createElement("dl");
  list.className = "landbd-dag-popup-list";
  for (const [label, value] of rows) {
    const row = document.createElement("div");
    row.className = "landbd-dag-popup-row";
    const term = document.createElement("dt");
    term.textContent = label;
    const description = document.createElement("dd");
    description.textContent = value === "—" ? "তথ্য পাওয়া যায়নি" : value;
    row.append(term, description);
    list.appendChild(row);
  }
  section.appendChild(list);

  const note = document.createElement("p");
  note.className = "landbd-dag-popup-note";
  note.textContent = "উৎসে পাওয়া GIS তথ্য; অনুপস্থিত মান অনুমান করা হয়নি।";
  section.appendChild(note);
  return section;
}

/** Re-create the Wayback source/layer (same position, same visibility) with a new native max zoom. */
function rebuildWaybackSource(map: MapLibreInstance, release: WaybackRelease, maxzoom: number) {
  const sourceId = BASEMAP_SOURCE_IDS.wayback;
  const layerId = BASEMAP_LAYER_IDS.wayback;
  if (!map.getSource(sourceId)) return;
  const visibility = map.getLayer(layerId) ? map.getLayoutProperty(layerId, "visibility") ?? "visible" : "none";
  const style = map.getStyle();
  const order = style?.layers?.map((layer) => layer.id) ?? [];
  const index = order.indexOf(layerId);
  const beforeId = index >= 0 ? order[index + 1] : undefined;
  if (map.getLayer(layerId)) map.removeLayer(layerId);
  map.removeSource(sourceId);
  map.addSource(sourceId, waybackSourceDefinition(release, maxzoom));
  if (index >= 0) {
    map.addLayer({ ...BASEMAP_RASTER_LAYERS.wayback, layout: { visibility } }, beforeId && map.getLayer(beforeId) ? beforeId : undefined);
  }
}

export default function MapLibreMap() {
  const router = useRouter();
  const { isLoggedIn, loading: authLoading } = useAuth();
  const isAdvanced = isLoggedIn;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreInstance | null>(null);
  const popupRef = useRef<maplibregl.Popup | null>(null);
  const extentTimerRef = useRef<number | null>(null);
  const extentControllerRef = useRef<AbortController | null>(null);
  const identifyControllerRef = useRef<AbortController | null>(null);
  const extentRequestIdRef = useRef(0);
  const identifyRequestIdRef = useRef(0);
  const mapReadyRef = useRef(false);

  const [tab, setTab] = useState<Tab>("search");
  const [panelOpen, setPanelOpen] = useState(false);
  const [layers, setLayers] = useState<Record<LayerKey, boolean>>(PUBLIC_LAYER_VISIBILITY);
  const [opacity, setOpacity] = useState<Record<LayerKey, number>>(PUBLIC_LAYER_OPACITY);
  const layersRef = useRef<Record<LayerKey, boolean>>(PUBLIC_LAYER_VISIBILITY);
  const loadExtentRef = useRef<(() => void) | null>(null);
  const [showRsBoundary, setShowRsBoundary] = useState(true);
  const [showMsBoundary, setShowMsBoundary] = useState(true);
  const [basemap, setBasemap] = useState<BasemapKey>("satellite");
  const [waybackRelease, setWaybackRelease] = useState<WaybackRelease>(DEFAULT_WAYBACK_RELEASE);
  const waybackReleaseRef = useRef<WaybackRelease>(DEFAULT_WAYBACK_RELEASE);
  useEffect(() => {
    waybackReleaseRef.current = waybackRelease;
  }, [waybackRelease]);
  const waybackNativeZoomRef = useRef<number>(WAYBACK_MAX_NATIVE_ZOOM);
  const [plotNo, setPlotNo] = useState("");
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<RajukPlotFeature[]>([]);
  const [selected, setSelected] = useState<RajukPlotFeature | null>(null);
  const [toast, setToast] = useState("");
  const [mapReady, setMapReady] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);
  const [vectorStatus, setVectorStatus] = useState("");
  const [routingCalculator, setRoutingCalculator] = useState<"khatiyan" | "faraez" | null>(null);


  const notify = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 4000);
  }, []);

  const { jumpToCurrentLocation, locating } = useLiveLocationTracking({
    mapRef,
    mapReady,
    notify,
  });

  const clearPlotSelection = useCallback(() => {
    setSelected(null);
    const map = mapRef.current;
    if (map) updateSourceData(map, VECTOR_SOURCES.selectedPlot, EMPTY_GEOJSON);
  }, []);

  const showPlotPopup = useCallback((feature: RajukPlotFeature, coordinate?: [number, number]) => {
    const map = mapRef.current;
    if (!map || !mapReadyRef.current) return;

    const previousPopup = popupRef.current;
    popupRef.current = null;
    previousPopup?.remove();
    const anchor = coordinate ?? featureCenter(feature);
    if (!anchor) return;

    const popup = new maplibregl.Popup({
      closeButton: true,
      closeOnClick: false,
      maxWidth: "360px",
      className: "landbd-dag-popup",
      offset: 14,
    })
      .setLngLat(anchor)
      .setDOMContent(buildDagPopupContent(feature))
      .addTo(map);

    popup.on("close", () => {
      if (popupRef.current !== popup) return;
      popupRef.current = null;
      clearPlotSelection();
    });
    popupRef.current = popup;
  }, [clearPlotSelection]);

  useEffect(() => {
    if (authLoading) return;
    setLayers(isAdvanced ? { ...ADVANCED_LAYER_VISIBILITY } : { ...PUBLIC_LAYER_VISIBILITY });
    setOpacity(isAdvanced ? { ...ADVANCED_LAYER_OPACITY } : { ...PUBLIC_LAYER_OPACITY });
    setShowRsBoundary(true);
    setShowMsBoundary(true);
    if (!isAdvanced) {
      setBasemap((current) => (PUBLIC_BASEMAP_KEYS.includes(current) ? current : "satellite"));
    }
  }, [authLoading, isAdvanced]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    let map: MapLibreInstance;
    try {
      configureMapLibreWorker();
      if (typeof window.WebGL2RenderingContext === "undefined") {
        setInitError("এই ব্রাউজারে GIS মানচিত্র চালাতে WebGL2 সমর্থন প্রয়োজন।");
        return;
      }
      map = new maplibregl.Map({
      container: containerRef.current,
      style: {
        version: 8,
        glyphs: "https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf",
        sources: {},
        layers: [],
      },
      center: RAJUK_START_CENTER,
      zoom: RAJUK_START_ZOOM,
      minZoom: 8,
      maxZoom: 21,
      renderWorldCopies: false,
      canvasContextAttributes: { preserveDrawingBuffer: true },
      });
    } catch (error) {
      logger.error("MapLibre GIS initialization failed", error);
      setInitError("GIS মানচিত্র চালু করা যায়নি। WebGL2 সমর্থিত ব্রাউজারে আবার চেষ্টা করুন।");
      return;
    }
    mapRef.current = map;
    const handleMapError = (event: { error?: unknown }) => {
      const detail = event.error instanceof Error ? event.error.message : String(event.error ?? "");
      if (!/webgl2|webgl/i.test(detail)) return;
      logger.error("MapLibre WebGL initialization failed", event.error);
      setInitError("এই ব্রাউজারে জিআইএস মানচিত্র চালাতে WebGL2 সমর্থন প্রয়োজন।");
    };
    map.on("error", handleMapError);
    const unbindViewport = bindMapViewport(map, containerRef.current!, (error) => {
      logger.error("MapLibre viewport resize failed", error);
      setInitError("এই ব্রাউজারে জিআইএস মানচিত্র চালাতে WebGL2 সমর্থন প্রয়োজন।");
    });

    const addSources = () => {
      map.resize();
      (["satellite", "light"] as BasemapKey[]).forEach((key) => {
        const sourceId = BASEMAP_SOURCE_IDS[key];
        if (!map.getSource(sourceId)) map.addSource(sourceId, BASEMAP_SOURCE_DEFINITIONS[key]);
      });
      (Object.keys(RAJUK_RASTER_SOURCE_DEFINITIONS) as MapRasterKey[]).forEach((key) => {
        if (!map.getSource(RASTER_SOURCES[key])) map.addSource(RASTER_SOURCES[key], RAJUK_RASTER_SOURCE_DEFINITIONS[key]);
      });
      Object.values(VECTOR_SOURCES).forEach((sourceId) => {
        if (!map.getSource(sourceId)) map.addSource(sourceId, { type: "geojson", data: EMPTY_GEOJSON });
      });
    };

    const addLayers = () => {
      (["satellite", "light"] as BasemapKey[]).forEach((key) => {
        const layer = BASEMAP_RASTER_LAYERS[key];
        if (!map.getLayer(layer.id))
          map.addLayer({
            ...layer,
            layout: { visibility: layer.id === RASTER_LAYERS.basemapSatellite ? "visible" : "none" },
          });
      });
      Object.values(RAJUK_RASTER_LAYERS).forEach((layer) => {
        if (!map.getLayer(layer.id))
          map.addLayer({
            ...layer,
            layout: { visibility: "none" },
          });
      });
      [
        // Light casings go under every dark core line so plot lines never lose
        // their halo to a neighbouring layer.
        VECTOR_LAYER_STYLES.rsBoundaryFill,
        VECTOR_LAYER_STYLES.msBoundaryFill,
        VECTOR_LAYER_STYLES.rsBoundaryCasing,
        VECTOR_LAYER_STYLES.msBoundaryCasing,
        VECTOR_LAYER_STYLES.rsBoundaryLine,
        VECTOR_LAYER_STYLES.msBoundaryLine,
        VECTOR_LAYER_STYLES.rsPlotLabels,
        VECTOR_LAYER_STYLES.msPlotLabels,
        VECTOR_LAYER_STYLES.selectedPlotFill,
        VECTOR_LAYER_STYLES.selectedPlotCasing,
        VECTOR_LAYER_STYLES.selectedPlotLine,
        VECTOR_LAYER_STYLES.accuracyFill,
        VECTOR_LAYER_STYLES.accuracyLine,
        VECTOR_LAYER_STYLES.locationPoint,
      ].forEach((layer) => {
        if (!map.getLayer(layer.id)) map.addLayer(layer as maplibregl.LayerSpecification);
      });
    };

    const handleClick = (event: maplibregl.MapMouseEvent) => {
      identifyControllerRef.current?.abort();
      popupRef.current?.remove();
      clearPlotSelection();

      const controller = new AbortController();
      identifyControllerRef.current = controller;
      const requestId = ++identifyRequestIdRef.current;
      const { lat, lng } = event.lngLat;

      void (async () => {
        try {
          const params = new URLSearchParams({
            action: "identify",
            lat: String(lat),
            lng: String(lng),
          });
          const response = await fetchWithTimeout(`/api/rajuk/query?${params.toString()}`, {}, controller.signal);
          const data = (await response.json().catch(() => null)) as { features?: RajukPlotFeature[]; error?: string } | null;
          if (!response.ok) throw new Error(data?.error || "দাগ শনাক্ত করা যায়নি");
          if (controller.signal.aborted || requestId !== identifyRequestIdRef.current || !mapReadyRef.current) return;

          const found = sanitizeRajukFeatures(Array.isArray(data?.features) ? data.features : []);
          const feature = found[0] ?? null;
          if (!feature) {
            notify("এই অবস্থানে কোনো দাগ পাওয়া যায়নি");
            return;
          }

          setSelected(feature);
          updateSourceData(
            map,
            VECTOR_SOURCES.selectedPlot,
            featuresToFc([feature]) as FeatureCollection<Geometry>,
          );
          showPlotPopup(feature, [lng, lat]);
        } catch (error) {
          if (controller.signal.aborted || requestId !== identifyRequestIdRef.current) return;
          logger.warn("RAJUK identify failed", error);
          notify(error instanceof Error ? error.message : "দাগ শনাক্ত করা যায়নি");
        }
      })();
    };

    loadExtentRef.current = () => void loadExtent();
    const handleMove = () => {
      if (extentTimerRef.current) window.clearTimeout(extentTimerRef.current);
      extentTimerRef.current = window.setTimeout(() => void loadExtent(), 300);
    };

    map.once("load", () => {
      try {
        addSources();
        addLayers();
        mapReadyRef.current = true;
        setMapReady(true);
        void loadExtent();
      } catch (error) {
        logger.error("MapLibre initialization failed", error);
        setInitError(error instanceof Error ? error.message : "Map initialization failed");
      }
    });

    map.on("click", handleClick);
    map.on("moveend", handleMove);
    map.on("zoomend", handleMove);

    return () => {
      mapReadyRef.current = false;
      loadExtentRef.current = null;
      if (extentTimerRef.current) window.clearTimeout(extentTimerRef.current);
      extentTimerRef.current = null;
      extentControllerRef.current?.abort();
      identifyControllerRef.current?.abort();
      popupRef.current?.remove();
      popupRef.current = null;
      extentRequestIdRef.current += 1;
      identifyRequestIdRef.current += 1;
      unbindViewport();
      map.off("error", handleMapError);
      map.off("click", handleClick);
      map.off("moveend", handleMove);
      map.off("zoomend", handleMove);
      try {
        updateSourceData(map, VECTOR_SOURCES.rsBoundary, EMPTY_GEOJSON);
        updateSourceData(map, VECTOR_SOURCES.msBoundary, EMPTY_GEOJSON);
        updateSourceData(map, VECTOR_SOURCES.selectedPlot, EMPTY_GEOJSON);
        updateSourceData(map, VECTOR_SOURCES.location, EMPTY_GEOJSON);
        updateSourceData(map, VECTOR_SOURCES.accuracy, EMPTY_GEOJSON);
      } catch {
        /* map may already be partially torn down */
      }
      map.remove();
      mapRef.current = null;
    };

    async function loadExtent() {
      if (!mapReadyRef.current || map.getZoom() < MIN_ZOOM_FOR_VECTOR) {
        setVectorStatus(map.getZoom() < MIN_ZOOM_FOR_VECTOR ? `গাঢ় দাগের সীমানা দেখতে জুম ${MIN_ZOOM_FOR_VECTOR}+ করুন` : "");
        if (map.getZoom() < MIN_ZOOM_FOR_VECTOR) {
          updateSourceData(map, VECTOR_SOURCES.rsBoundary, EMPTY_GEOJSON);
          updateSourceData(map, VECTOR_SOURCES.msBoundary, EMPTY_GEOJSON);
        }
        return;
      }

      extentControllerRef.current?.abort();
      const controller = new AbortController();
      extentControllerRef.current = controller;
      const requestId = ++extentRequestIdRef.current;
      const bounds = map.getBounds();
      const wantRs = layersRef.current.rs;
      const wantMs = layersRef.current.ms;
      const clearKind = (kind: "rs" | "ms") =>
        updateSourceData(map, kind === "rs" ? VECTOR_SOURCES.rsBoundary : VECTOR_SOURCES.msBoundary, EMPTY_GEOJSON);
      if (!wantRs) clearKind("rs");
      if (!wantMs) clearKind("ms");
      if (!wantRs && !wantMs) {
        setVectorStatus("");
        return;
      }
      const query = (kind: "rs" | "ms") => {
        const params = new URLSearchParams({
          action: "extent",
          kind,
          xmin: String(bounds.getWest()),
          ymin: String(bounds.getSouth()),
          xmax: String(bounds.getEast()),
          ymax: String(bounds.getNorth()),
          limit: String(VECTOR_PLOT_LIMIT),
        });
        return fetchWithTimeout(`/api/rajuk/query?${params.toString()}`, {}, controller.signal).then(async (response) => {
          if (!response.ok)
            throw new Error((await response.json().catch(() => null))?.error || `RAJUK ${kind.toUpperCase()} request failed`);
          return (await response.json()) as { features?: RajukPlotFeature[] };
        });
      };

      setVectorStatus("দাগের সীমানা লোড হচ্ছে…");
      try {
        const empty = { features: [] as RajukPlotFeature[] };
        const [rs, ms] = await Promise.all([wantRs ? query("rs") : empty, wantMs ? query("ms") : empty]);
        if (controller.signal.aborted || requestId !== extentRequestIdRef.current || !mapReadyRef.current) return;
        const rsFeatures = sanitizeRajukFeatures(Array.isArray(rs.features) ? rs.features : []);
        const msFeatures = sanitizeRajukFeatures(Array.isArray(ms.features) ? ms.features : []);
        // A capped result would draw thick lines on only some plots of the view.
        // Keep the complete raster tiles instead and ask for a closer zoom.
        const rsTruncated = rsFeatures.length >= VECTOR_PLOT_LIMIT;
        const msTruncated = msFeatures.length >= VECTOR_PLOT_LIMIT;
        updateSourceData(map, VECTOR_SOURCES.rsBoundary, featuresToFc(rsTruncated ? [] : rsFeatures) as FeatureCollection<Geometry>);
        updateSourceData(map, VECTOR_SOURCES.msBoundary, featuresToFc(msTruncated ? [] : msFeatures) as FeatureCollection<Geometry>);
        setVectorStatus(
          rsTruncated || msTruncated
            ? "এই এলাকায় অনেক দাগ আছে; গাঢ় সীমানা দেখতে আরও জুম করুন"
            : `${rsFeatures.length + msFeatures.length}টি দাগ লোড হয়েছে`,
        );
      } catch (error) {
        if (controller.signal.aborted || requestId !== extentRequestIdRef.current) return;
        logger.warn("RAJUK extent load failed", error);
        setVectorStatus(error instanceof Error ? error.message : "দাগের সীমানা লোড করা যায়নি");
      }
    }
  }, [clearPlotSelection, notify, showPlotPopup]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const sourceId = BASEMAP_SOURCE_IDS[basemap];
    const layerId = BASEMAP_LAYER_IDS[basemap];
    if (!map.getSource(sourceId)) {
      map.addSource(
        sourceId,
        basemap === "wayback" ? waybackSourceDefinition(waybackRelease, waybackNativeZoomRef.current) : BASEMAP_SOURCE_DEFINITIONS[basemap],
      );
    }
    if (!map.getLayer(layerId)) {
      const beforeId = map.getLayer(RASTER_LAYERS.dap)
        ? RASTER_LAYERS.dap
        : map.getLayer(VECTOR_LAYERS.rsBoundaryFill)
          ? VECTOR_LAYERS.rsBoundaryFill
          : undefined;
      map.addLayer(
        {
          ...BASEMAP_RASTER_LAYERS[basemap],
          layout: { visibility: "visible" },
        },
        beforeId,
      );
    }

    (Object.entries(BASEMAP_LAYER_IDS) as Array<[BasemapKey, string]>).forEach(([key, candidateLayerId]) => {
      if (map.getLayer(candidateLayerId)) {
        map.setLayoutProperty(candidateLayerId, "visibility", key === basemap ? "visible" : "none");
      }
    });
    // Historical sources are registered lazily. Selected parcel, zoom, bearing
    // and RS/MS overlays stay untouched during basemap/year changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- release changes are handled by the effect below
  }, [basemap, mapReady]);

  // Changing the Wayback date swaps the tile URL on the existing source in place:
  // no map reload, and the layer keeps its position beneath the RAJUK overlays.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const source = map.getSource(BASEMAP_SOURCE_IDS.wayback) as RasterTileSource | undefined;
    if (!source || typeof source.setTiles !== "function") return;
    if (waybackNativeZoomRef.current !== WAYBACK_MAX_NATIVE_ZOOM) {
      // A new date gets a fresh chance at full resolution.
      rebuildWaybackSource(map, waybackRelease, WAYBACK_MAX_NATIVE_ZOOM);
      waybackNativeZoomRef.current = WAYBACK_MAX_NATIVE_ZOOM;
      return;
    }
    const url = waybackTileUrl(waybackRelease.releaseNumber);
    if (source.tiles?.[0] === url) return;
    source.setTiles([url]);
  }, [waybackRelease, mapReady]);

  // Older/rural Wayback releases stop at level 17 and answer 404 deeper down.
  // On the first failed Wayback tile, rebuild the source capped at that level so
  // MapLibre over-zooms real imagery instead of leaving blank squares.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const onError = (event: object) => {
      if ((event as { sourceId?: string }).sourceId !== BASEMAP_SOURCE_IDS.wayback) return;
      if (waybackNativeZoomRef.current === WAYBACK_FALLBACK_NATIVE_ZOOM) return;
      waybackNativeZoomRef.current = WAYBACK_FALLBACK_NATIVE_ZOOM;
      rebuildWaybackSource(map, waybackReleaseRef.current, WAYBACK_FALLBACK_NATIVE_ZOOM);
    };
    map.on("error", onError);
    return () => {
      map.off("error", onError);
    };
  }, [mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    (Object.keys(layers) as LayerKey[]).forEach((key) => {
      const layerId = RASTER_LAYERS[key];
      if (map.getLayer(layerId)) {
        map.setLayoutProperty(layerId, "visibility", layers[key] ? "visible" : "none");
        map.setPaintProperty(layerId, "raster-opacity", opacity[key]);
      }
    });
    // Hiding the RS/MS raster group must also hide its vector boundaries and labels.
    const rsBoundariesVisible = shouldShowSurveyBoundary(layers.rs, showRsBoundary);
    const msBoundariesVisible = shouldShowSurveyBoundary(layers.ms, showMsBoundary);
    if (map.getLayer(VECTOR_LAYERS.rsBoundaryFill))
      map.setLayoutProperty(VECTOR_LAYERS.rsBoundaryFill, "visibility", rsBoundariesVisible ? "visible" : "none");
    if (map.getLayer(VECTOR_LAYERS.rsBoundaryCasing))
      map.setLayoutProperty(VECTOR_LAYERS.rsBoundaryCasing, "visibility", rsBoundariesVisible ? "visible" : "none");
    if (map.getLayer(VECTOR_LAYERS.rsBoundaryLine))
      map.setLayoutProperty(VECTOR_LAYERS.rsBoundaryLine, "visibility", rsBoundariesVisible ? "visible" : "none");
    if (map.getLayer(VECTOR_LAYERS.rsPlotLabels))
      map.setLayoutProperty(VECTOR_LAYERS.rsPlotLabels, "visibility", rsBoundariesVisible ? "visible" : "none");
    if (map.getLayer(VECTOR_LAYERS.msBoundaryFill))
      map.setLayoutProperty(VECTOR_LAYERS.msBoundaryFill, "visibility", msBoundariesVisible ? "visible" : "none");
    if (map.getLayer(VECTOR_LAYERS.msBoundaryCasing))
      map.setLayoutProperty(VECTOR_LAYERS.msBoundaryCasing, "visibility", msBoundariesVisible ? "visible" : "none");
    if (map.getLayer(VECTOR_LAYERS.msBoundaryLine))
      map.setLayoutProperty(VECTOR_LAYERS.msBoundaryLine, "visibility", msBoundariesVisible ? "visible" : "none");
    if (map.getLayer(VECTOR_LAYERS.msPlotLabels))
      map.setLayoutProperty(VECTOR_LAYERS.msPlotLabels, "visibility", msBoundariesVisible ? "visible" : "none");
  }, [layers, opacity, showRsBoundary, showMsBoundary, mapReady]);

  // Fetch (or drop) RS/MS dag lines whenever the survey layer choice changes.
  useEffect(() => {
    layersRef.current = layers;
    if (mapReady) loadExtentRef.current?.();
  }, [layers.rs, layers.ms, mapReady]); // eslint-disable-line react-hooks/exhaustive-deps

  const surveyLayer = surveyLayerFromVisibility(layers);
  const changeSurveyLayer = useCallback((next: SurveyLayer) => {
    setLayers((current) => applySurveyLayer(current, next));
  }, []);

  const searchPlots = useCallback(async (options?: PlotSearchOptions) => {
    const raw = plotNo.trim().replace(/[০-৯]/g, (digit) => String(digit.charCodeAt(0) - 0x09e6));
    if (!raw) return notify("দাগ নম্বর লিখুন");
    const numeric = Number(raw);
    if (!Number.isInteger(numeric) || numeric < 0) return notify("দাগ নম্বর সঠিক নয়");
    setSearching(true);
    try {
      const params = new URLSearchParams({
        action: "plots",
        plot_no: String(numeric),
        kind: options?.kind ?? "all",
        limit: "50",
      });
      if (options?.mouza) params.set("mouza", options.mouza);
      if (options?.jl) params.set("jl", options.jl);
      if (options?.upazila) params.set("upazila", options.upazila);
      const response = await fetchWithTimeout(`/api/rajuk/query?${params.toString()}`);
      if (!response.ok) throw new Error((await response.json().catch(() => null))?.error || "দাগ খোঁজা যায়নি");
      const data = (await response.json()) as { features?: RajukPlotFeature[] };
      const found = sanitizeRajukFeatures(Array.isArray(data.features) ? data.features : []);
      popupRef.current?.remove();
      popupRef.current = null;
      setResults(found);
      setSelected(null);
      setTab("search");
      setPanelOpen(true);
      if (mapRef.current) {
        updateSourceData(mapRef.current, VECTOR_SOURCES.selectedPlot, EMPTY_GEOJSON);
      }
      if (found.length && mapRef.current) {
        const bounds = new maplibregl.LngLatBounds();
        for (const feature of found) {
          for (const ring of feature.geometry?.rings ?? []) {
            for (const [lng, lat] of ring) bounds.extend([lng, lat]);
          }
        }
        if (!bounds.isEmpty()) {
          mapRef.current.fitBounds(bounds, { padding: 60, maxZoom: 19, duration: 700 });
        }
      }
    } catch (error) {
      notify(error instanceof Error ? error.message : "দাগ খোঁজা যায়নি");
    } finally {
      setSearching(false);
    }
  }, [notify, plotNo]);

  const validateAndRoute = useCallback(
    async (calculator: "khatiyan" | "faraez", feature: RajukPlotFeature) => {
      setRoutingCalculator(calculator);
      try {
        const response = await fetchWithTimeout("/api/rajuk/query", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "adapt-for-khatiyan", feature, shapeAreaUnit: "square-feet" }),
        });
        const data = (await response.json().catch(() => null)) as {
          plot?: Parameters<typeof sendPlotToKhatiyan>[0];
          provenance?: unknown;
          error?: string;
        } | null;
        if (!response.ok || !data?.plot) throw new Error(data?.error || "RAJUK প্লট যাচাই ব্যর্থ হয়েছে");
        if (calculator === "khatiyan") sendPlotToKhatiyan(data.plot);
        else sendPlotToFaraez(data.plot);
        router.push(calculator === "khatiyan" ? "/khatiyan" : "/faraez");
      } catch (error) {
        notify(error instanceof Error ? error.message : "প্লট যাচাই ব্যর্থ হয়েছে");
      } finally {
        setRoutingCalculator(null);
      }
    },
    [notify, router],
  );

  const selectResult = useCallback((feature: RajukPlotFeature) => {
    setSelected(feature);
    const map = mapRef.current;
    if (map) {
      updateSourceData(map, VECTOR_SOURCES.selectedPlot, featuresToFc([feature]) as FeatureCollection<Geometry>);
      const rings = feature.geometry?.rings ?? [];
      if (rings.length) {
        const bounds = new maplibregl.LngLatBounds();
        rings.flat().forEach(([lng, lat]) => bounds.extend([lng, lat]));
        map.fitBounds(bounds, { padding: 80, maxZoom: 19, duration: 450 });
      }
      showPlotPopup(feature);
    }
  }, [showPlotPopup]);

  const clearResults = useCallback(() => {
    popupRef.current?.remove();
    popupRef.current = null;
    setResults([]);
    clearPlotSelection();
  }, [clearPlotSelection]);

  return (
    <MapLibreMapView
      containerRef={containerRef}
      mapRef={mapRef}
      initError={initError}
      mapReady={mapReady}
      vectorStatus={vectorStatus}
      basemap={basemap}
      setBasemap={setBasemap}
      waybackRelease={waybackRelease}
      setWaybackRelease={setWaybackRelease}
      plotNo={plotNo}
      setPlotNo={setPlotNo}
      searching={searching}
      searchPlots={searchPlots}
      goToMyLocation={jumpToCurrentLocation}
      locating={locating}
      panelOpen={panelOpen}
      setPanelOpen={setPanelOpen}
      tab={tab}
      setTab={setTab}
      layers={layers}
      setLayers={setLayers}
      opacity={opacity}
      setOpacity={setOpacity}
            surveyLayer={surveyLayer}
            setSurveyLayer={changeSurveyLayer}
            setShowRsBoundary={setShowRsBoundary}
            setShowMsBoundary={setShowMsBoundary}
      results={results}
      clearResults={clearResults}
      selected={selected}
      selectResult={selectResult}
      toast={toast}
      isAdvanced={isAdvanced}
      routingCalculator={routingCalculator}
      validateAndRoute={validateAndRoute}
    />
  );
}
