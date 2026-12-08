"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { RajukPlotFeature } from "@/src/types/rajuk-runtime";
import {
  PLOT_CASING_EXTRA_PX,
  PLOT_CASING_OPACITY,
  PLOT_FILL_OPACITY,
  PLOT_LINE_COLORS,
  SELECTED_LINE_EXTRA_PX,
  plotLineWidth,
} from "@/src/features/geospatial-map/maplibre/plotLineStyle";
import { MIN_ZOOM_FOR_VECTOR, VECTOR_PLOT_LIMIT } from "@/src/features/geospatial-map/maplibre/types";
import {
  DEFAULT_SURVEY_LAYER,
  SURVEY_LAYER_OPTIONS,
  type SurveyLayer,
} from "@/src/features/geospatial-map/maplibre/layerControlPolicy";

import WaybackDateSelector from "@/src/features/geospatial-map/wayback/WaybackDateSelector";
import {
  DEFAULT_WAYBACK_RELEASE,
  WAYBACK_FALLBACK_NATIVE_ZOOM,
  WAYBACK_MAX_NATIVE_ZOOM,
  waybackAttribution,
  waybackTileUrl,
  type WaybackRelease,
} from "@/src/features/geospatial-map/wayback/waybackReleases";
import {
  WORLD_IMAGERY_ATTRIBUTION,
  WORLD_IMAGERY_MAX_NATIVE_ZOOM,
  WORLD_IMAGERY_TILE_URL,
} from "@/src/features/geospatial-map/maplibre/basemapZoom";

type BaseLayer = "street" | "satellite" | "wayback";

/** Plot-number pills are only drawn when zoomed in enough to avoid clutter. */
const LABEL_MIN_ZOOM = 17;

function escapeHtml(value: unknown): string {
  const replacements: Record<string, string> = {
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  };
  return String(value ?? "").replace(/[&<>"']/g, (char) => replacements[char] ?? char);
}


function ringCentroid(rings: number[][][]): { lat: number; lng: number } | null {
  const ring = rings?.[0];
  if (!ring?.length) return null;
  let sumLng = 0;
  let sumLat = 0;
  let n = 0;
  for (const pt of ring) {
    if (pt.length < 2) continue;
    sumLng += pt[0];
    sumLat += pt[1];
    n += 1;
  }
  return n ? { lng: sumLng / n, lat: sumLat / n } : null;
}

function googleMapsUrl(feature: RajukPlotFeature): string | null {
  const c = ringCentroid(feature.geometry.rings);
  if (!c) return null;
  return `https://www.google.com/maps/search/?api=1&query=${c.lat},${c.lng}`;
}

function plotLabel(a: Record<string, unknown>, isMs: boolean): string {
  if (a.rs_plot_no) {
    const v = String(a.rs_plot_no);
    return v.toUpperCase().startsWith("RS") ? v : `RS-${v}`;
  }
  if (a.ms_plot_no) {
    const v = String(a.ms_plot_no);
    return v.toUpperCase().startsWith("MS") ? v : `MS-${v}`;
  }
  if (isMs) return `MS-${a.plot_no ?? ""}`;
  return `RS-${a.plot_no ?? ""}`;
}

/** Map showing every returned plot boundary, with the selected plot emphasized. */
export default function PlotMap({
  feature,
  features = [],
}: {
  feature: RajukPlotFeature;
  features?: RajukPlotFeature[];
}) {
  const mapRef = useRef<HTMLDivElement>(null);
  const leafletRef = useRef<any>(null);
  const layersRef = useRef<Record<string, any>>({});
  const [base, setBase] = useState<BaseLayer>("satellite");
  const [waybackRelease, setWaybackRelease] = useState<WaybackRelease>(DEFAULT_WAYBACK_RELEASE);
  // RS only by default: RS covers the whole Dhaka DAP area, MS only central Dhaka.
  const [survey, setSurvey] = useState<SurveyLayer>(DEFAULT_SURVEY_LAYER);
  const showRs = survey !== "ms";
  const showMs = survey !== "rs";
  const surveyRef = useRef<SurveyLayer>(survey);
  const [neighborStatus, setNeighborStatus] = useState("");
  const lineLayersRef = useRef<Array<{ item: any; extra: number; neighbor?: boolean }>>([]);
  const featureRef = useRef(feature);
  const [ready, setReady] = useState(false);
  const allFeatures = useMemo(
    () => (features.length ? features : [feature]),
    [features, feature],
  );
  useEffect(() => {
    featureRef.current = feature;
  }, [feature]);
  const mapsLink = useMemo(() => googleMapsUrl(feature), [feature]);

  useEffect(() => {
    if (!mapRef.current || leafletRef.current) return;
    let disposed = false;
    const init = async () => {
      const L = (await import("leaflet")).default;
      await import("leaflet/dist/leaflet.css");
      if (disposed || !mapRef.current) return;
      const map = L.map(mapRef.current, {
        center: [23.8103, 90.4125],
        zoom: 16,
        minZoom: 8,
        maxZoom: 21,
        zoomControl: true,
      });
      leafletRef.current = map;
      const street = L.tileLayer(
        "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png",
        { attribution: "&copy; OSM &copy; CARTO", subdomains: "abcd", maxZoom: 21 },
      );
      const satellite = L.tileLayer(
        WORLD_IMAGERY_TILE_URL,
        { attribution: WORLD_IMAGERY_ATTRIBUTION, maxNativeZoom: WORLD_IMAGERY_MAX_NATIVE_ZOOM, maxZoom: 21 },
      );
      const wayback = L.tileLayer(waybackTileUrl(DEFAULT_WAYBACK_RELEASE), {
        attribution: waybackAttribution(DEFAULT_WAYBACK_RELEASE),
        maxNativeZoom: WAYBACK_MAX_NATIVE_ZOOM,
        maxZoom: 21,
      });
      // Older/rural releases stop at level 17 (deeper tiles answer 404): drop to
      // that level and over-zoom it rather than show blank squares.
      wayback.on("tileerror", () => {
        if ((wayback.options.maxNativeZoom ?? WAYBACK_MAX_NATIVE_ZOOM) <= WAYBACK_FALLBACK_NATIVE_ZOOM) return;
        wayback.options.maxNativeZoom = WAYBACK_FALLBACK_NATIVE_ZOOM;
        wayback.redraw();
      });
      const rsOverlay = L.tileLayer("/api/rajuk/tile/rs/{z}/{y}/{x}", {
        attribution: "&copy; RAJUK RS",
        maxZoom: 21,
        opacity: 0.9,
        errorTileUrl:
          "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7",
      });
      const msOverlay = L.tileLayer("/api/rajuk/tile/ms/{z}/{y}/{x}", {
        attribution: "&copy; RAJUK MS",
        maxZoom: 21,
        opacity: 0.85,
        errorTileUrl:
          "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7",
      });
      // Surrounding dag lines (complete sets only), drawn under the matched plot.
      const neighborLayer = L.featureGroup().addTo(map);
      const boundaries = L.featureGroup().addTo(map);
      const selectedLayer = L.geoJSON(null, {
        style: { color: PLOT_LINE_COLORS.selected, weight: 4, fillColor: "#22c55e", fillOpacity: 0.18 },
      }).addTo(map);
      const labels = L.layerGroup();
      // Keep line widths and label visibility in step with the zoom level.
      const syncZoomStyle = () => {
        const zoom = map.getZoom();
        for (const { item, extra } of lineLayersRef.current) item.setStyle({ weight: plotLineWidth(zoom, extra) });
        if (zoom >= LABEL_MIN_ZOOM) {
          if (!map.hasLayer(labels)) labels.addTo(map);
        } else if (map.hasLayer(labels)) map.removeLayer(labels);
      };
      let neighborTimer: number | undefined;
      let neighborController: AbortController | null = null;
      const loadNeighbors = async () => {
        neighborController?.abort();
        const zoom = map.getZoom();
        if (zoom < MIN_ZOOM_FOR_VECTOR) {
          neighborLayer.clearLayers();
          lineLayersRef.current = lineLayersRef.current.filter((entry) => !entry.neighbor);
          setNeighborStatus(`গাঢ় দাগের সীমানা দেখতে জুম ${MIN_ZOOM_FOR_VECTOR}+ করুন`);
          return;
        }
        const controller = new AbortController();
        neighborController = controller;
        const b = map.getBounds();
        const params = new URLSearchParams({
          action: "extent",
          kind: surveyRef.current,
          xmin: String(b.getWest()),
          ymin: String(b.getSouth()),
          xmax: String(b.getEast()),
          ymax: String(b.getNorth()),
          limit: String(VECTOR_PLOT_LIMIT),
        });
        try {
          const response = await fetch(`/api/rajuk/query?${params.toString()}`, { signal: controller.signal });
          if (!response.ok) throw new Error("extent failed");
          const data = (await response.json()) as { features?: RajukPlotFeature[] };
          if (controller.signal.aborted || !leafletRef.current) return;
          const found = (Array.isArray(data.features) ? data.features : []).filter((f) => f?.geometry?.rings?.length);
          neighborLayer.clearLayers();
          lineLayersRef.current = lineLayersRef.current.filter((entry) => !entry.neighbor);
          if (found.length >= VECTOR_PLOT_LIMIT) {
            setNeighborStatus("এই এলাকায় অনেক দাগ আছে; গাঢ় সীমানা দেখতে আরও জুম করুন");
            return;
          }
          const selectedGuid = (featureRef.current?.attributes as Record<string, unknown> | undefined)?.p_guid;
          for (const f of found) {
            const attrs = f.attributes as Record<string, unknown>;
            if (selectedGuid && attrs.p_guid === selectedGuid) continue;
            const isMs = attrs._layer_source === "ms" || attrs.plot_kind === "ms" || Boolean(attrs.ms_plot_no && !attrs.rs_plot_no);
            const geojson: any = { type: "Feature", geometry: { type: "Polygon", coordinates: f.geometry.rings }, properties: {} };
            const common = { lineJoin: "round", lineCap: "round", interactive: false } as any;
            const casing = L.geoJSON(geojson, { ...common, style: { color: PLOT_LINE_COLORS.casing, opacity: PLOT_CASING_OPACITY, fill: false, weight: plotLineWidth(zoom, PLOT_CASING_EXTRA_PX) } }).addTo(neighborLayer);
            const core = L.geoJSON(geojson, { ...common, style: { color: isMs ? PLOT_LINE_COLORS.ms : PLOT_LINE_COLORS.rs, opacity: 1, fillColor: PLOT_LINE_COLORS.casing, fillOpacity: PLOT_FILL_OPACITY, weight: plotLineWidth(zoom, 0) } }).addTo(neighborLayer);
            lineLayersRef.current.push({ item: casing, extra: PLOT_CASING_EXTRA_PX, neighbor: true }, { item: core, extra: 0, neighbor: true });
          }
          setNeighborStatus(`${found.length}টি দাগের সীমানা`);
        } catch {
          if (!controller.signal.aborted) setNeighborStatus("");
        }
      };
      const scheduleNeighbors = () => {
        window.clearTimeout(neighborTimer);
        neighborTimer = window.setTimeout(() => void loadNeighbors(), 350);
      };
      map.on("moveend", scheduleNeighbors);
      layersRef.current = {
        syncZoomStyle,
        loadNeighbors,
        street,
        satellite,
        wayback,
        rsOverlay,
        msOverlay,
        boundaries,
        selectedLayer,
        labels,
      };
      satellite.addTo(map);
      rsOverlay.addTo(map);
      map.on("zoomend", syncZoomStyle);
      setReady(true);
    };
    void init();
    return () => {
      disposed = true;
      if (leafletRef.current) {
        leafletRef.current.remove();
        leafletRef.current = null;
        layersRef.current = {};
        lineLayersRef.current = [];
      }
    };
  }, []);

  useEffect(() => {
    const map = leafletRef.current;
    if (!map || !ready) return;
    const baseKeys: BaseLayer[] = ["street", "satellite", "wayback"];
    for (const key of baseKeys) {
      const layer = layersRef.current[key];
      if (!layer) continue;
      if (key === base && !map.hasLayer(layer)) {
        layer.addTo(map);
        // Keep basemaps beneath the RAJUK RS/MS overlays.
        layer.bringToBack?.();
      }
      if (key !== base && map.hasLayer(layer)) map.removeLayer(layer);
    }
  }, [base, ready]);

  // Changing the Wayback date swaps the tile URL on the same Leaflet layer.
  useEffect(() => {
    const wayback = layersRef.current.wayback;
    if (!wayback || !ready) return;
    const url = waybackTileUrl(waybackRelease);
    if (wayback._url === url) return;
    // Each new date first tries full resolution again.
    wayback.options.maxNativeZoom = WAYBACK_MAX_NATIVE_ZOOM;
    wayback.setUrl(url);
    // Leaflet's attribution control counts strings it was given; swap ours explicitly.
    const control = leafletRef.current?.attributionControl;
    const previous = wayback.options.attribution;
    const next = waybackAttribution(waybackRelease);
    wayback.options.attribution = next;
    if (control && leafletRef.current?.hasLayer(wayback) && previous !== next) {
      control.removeAttribution(previous);
      control.addAttribution(next);
    }
  }, [waybackRelease, ready]);

  useEffect(() => {
    const map = leafletRef.current;
    const { rsOverlay, msOverlay } = layersRef.current;
    if (!map || !rsOverlay || !msOverlay) return;
    if (showRs) {
      if (!map.hasLayer(rsOverlay)) rsOverlay.addTo(map);
    } else if (map.hasLayer(rsOverlay)) map.removeLayer(rsOverlay);
    if (showMs) {
      if (!map.hasLayer(msOverlay)) msOverlay.addTo(map);
    } else if (map.hasLayer(msOverlay)) map.removeLayer(msOverlay);
  }, [showRs, showMs, ready]);

  useEffect(() => {
    const changed = surveyRef.current !== survey;
    surveyRef.current = survey;
    if (ready && changed) void layersRef.current.loadNeighbors?.();
  }, [survey, ready]);

  useEffect(() => {
    const map = leafletRef.current;
    const { boundaries, selectedLayer, labels } = layersRef.current;
    if (!map || !boundaries || !selectedLayer || !ready) return;
    boundaries.clearLayers();
    selectedLayer.clearLayers();
    if (labels) labels.clearLayers();

    import("leaflet").then(({ default: L }) => {
      if (!leafletRef.current) return;
      boundaries.clearLayers();
      selectedLayer.clearLayers();
      if (labels) labels.clearLayers();

      lineLayersRef.current = lineLayersRef.current.filter((entry) => entry.neighbor);
      const zoom = leafletRef.current.getZoom();
      const addLine = (geojson: any, target: any, style: Record<string, unknown>, extra: number, interactive = true) => {
        const item = L.geoJSON(geojson, { style: { ...style, weight: plotLineWidth(zoom, extra) }, interactive } as any).addTo(target);
        lineLayersRef.current.push({ item, extra });
        return item;
      };

      for (const f of allFeatures) {
        if (!f?.geometry?.rings?.length) continue;
        const geojson: any = {
          type: "Feature",
          geometry: { type: "Polygon", coordinates: f.geometry.rings },
          properties: f.attributes || {},
        };
        const a = f.attributes as Record<string, unknown>;
        const isSelected = f === feature;
        const target = isSelected ? selectedLayer : boundaries;
        const isMs =
          a._layer_source === "ms" ||
          a.plot_kind === "ms" ||
          Boolean(a.ms_plot_no && !a.rs_plot_no);
        // Only the chosen survey layer is drawn; the selected dag always stays visible.
        if (!isSelected && (isMs ? !showMs : !showRs)) continue;
        const lineColor = isSelected ? PLOT_LINE_COLORS.selected : isMs ? PLOT_LINE_COLORS.ms : PLOT_LINE_COLORS.rs;
        const extra = isSelected ? SELECTED_LINE_EXTRA_PX : 0;
        // Light casing first, then the dark core line, then a barely visible fill.
        addLine(geojson, target, {
          color: PLOT_LINE_COLORS.casing,
          opacity: isSelected ? 0.95 : PLOT_CASING_OPACITY,
          fill: false,
          lineJoin: "round",
          lineCap: "round",
        }, extra + PLOT_CASING_EXTRA_PX, false);
        const item = addLine(geojson, target, {
          color: lineColor,
          opacity: 1,
          fillColor: isSelected ? "#22c55e" : PLOT_LINE_COLORS.casing,
          fillOpacity: isSelected ? 0.18 : PLOT_FILL_OPACITY,
          lineJoin: "round",
          lineCap: "round",
        }, extra);
        const label = plotLabel(a, isMs);
        item.bindPopup(
          `<strong>${escapeHtml(label)}</strong><br/>${escapeHtml(a.address_search)}`,
        );

        const c = ringCentroid(f.geometry.rings);
        if (c && labels) {
          const bg = isSelected
            ? "#047857"
            : isMs
              ? "#b91c1c"
              : "#181e1d";
          const icon = L.divIcon({
            className: "",
            html: `<div style="transform:translate(-50%,-50%);white-space:nowrap;font-size:10px;font-weight:700;line-height:1;padding:2px 5px;border-radius:4px;color:#fff;background:${bg};box-shadow:0 1px 3px rgba(0,0,0,.4)">${escapeHtml(label)}</div>`,
            iconSize: [0, 0],
            iconAnchor: [0, 0],
          });
          L.marker([c.lat, c.lng], { icon, interactive: false }).addTo(labels);
        }
      }

      const selectedBounds = selectedLayer.getBounds();
      const allBounds = boundaries.getBounds();
      if (selectedBounds.isValid()) {
        map.fitBounds(selectedBounds, { padding: [36, 36], maxZoom: 19 });
      } else if (allBounds.isValid()) {
        map.fitBounds(allBounds, { padding: [36, 36], maxZoom: 18 });
      }
      layersRef.current.syncZoomStyle?.();
      void layersRef.current.loadNeighbors?.();
    });
  }, [allFeatures, feature, ready, showRs, showMs]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div role="radiogroup" aria-label="জরিপ স্তর" className="flex items-center gap-1 rounded-2xl border border-[#e2e8df] bg-[#f5f7f2] p-1 text-xs font-bold">
          <span className="px-2 text-[#5e766e]">জরিপ স্তর</span>
          {SURVEY_LAYER_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={survey === option.value}
              onClick={() => setSurvey(option.value)}
              className={["min-h-10 shrink-0 rounded-xl px-3 transition", survey === option.value ? "bg-[#181e1d] text-white" : "text-[#5e766e] hover:bg-white"].join(" ")}
            >
              {option.label}
            </button>
          ))}
        </div>
        <div className="flex max-w-full items-center gap-1 overflow-x-auto rounded-2xl border border-[#e2e8df] bg-[#f5f7f2] p-1 text-[11px] font-bold">
          {([
            {key:"satellite" as const,label:"বর্তমান স্যাটেলাইট"},
            {key:"wayback" as const,label:"ঐতিহাসিক (Wayback)"},
            {key:"street" as const,label:"রাস্তা"},
          ]).map((option)=>(
            <button key={option.key} type="button" data-testid={`plot-basemap-${option.key}`} aria-pressed={base===option.key} onClick={()=>setBase(option.key)}
              className={["min-h-10 shrink-0 rounded-xl px-3 transition",base===option.key?"bg-[#1d5960] text-white":"text-[#5e766e] hover:bg-white"].join(" ")}>
              {option.label}
            </button>
          ))}
        </div>
        {mapsLink && (
          <a
            href={mapsLink}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center rounded-lg bg-[#006a4e] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90"
          >
            Open in Google Maps
          </a>
        )}
      </div>
      {base === "wayback" ? (
        <WaybackDateSelector
          idPrefix="plot-wayback"
          value={waybackRelease.releaseNumber}
          onChange={setWaybackRelease}
        />
      ) : null}
      <div
        ref={mapRef}
        className="h-[350px] w-full overflow-hidden rounded-2xl border border-[#cfded2] bg-[#e6eee8] md:h-[440px]"
        aria-label="Plot boundaries map"
      />
      {neighborStatus ? (
        <p role="status" className="text-[11px] leading-5 text-[#697f76]">{neighborStatus}</p>
      ) : null}
      <p className="text-[11px] leading-5 text-[#697f76]">
        RS/MS দাগ RAJUK ফিচার সার্ভিস থেকে; &ldquo;ঐতিহাসিক (Wayback)&rdquo; বেসম্যাপে তারিখ বেছে পুরনো স্যাটেলাইট ছবি দেখা যায়। উপরে &quot;জরিপ স্তর&quot; বদলে RS, MS বা দুটোই দেখুন। মূল জরিপ নথি যাচাই করুন।
      </p>
    </div>
  );
}
