"use client";

import { useEffect, useRef, useState } from "react";
import {
  WORLD_IMAGERY_ATTRIBUTION,
  WORLD_IMAGERY_MAX_NATIVE_ZOOM,
  WORLD_IMAGERY_TILE_URL,
} from "@/src/features/geospatial-map/maplibre/basemapZoom";
import {
  WAYBACK_FALLBACK_NATIVE_ZOOM,
  WAYBACK_MAX_NATIVE_ZOOM,
  waybackAttribution,
  waybackTileUrl,
  type WaybackRelease,
} from "@/src/features/geospatial-map/wayback/waybackReleases";
import { SETTLEMENT_ATTRIBUTION, type LngLatBounds, type SettlementLayer } from "../lib/settlementCatalog";

export type OrthoBase = "satellite" | "wayback" | "street";
export type OrthoView = { bounds: LngLatBounds; zoom: number };

type Props = {
  layers: SettlementLayer[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  opacity: number;
  base: OrthoBase;
  waybackRelease: WaybackRelease;
  /** Bumped by the parent to fly to the selected layer. */
  focusToken: number;
  onView: (view: OrthoView) => void;
  onTileStatus?: (status: { loading: boolean; failed: number }) => void;
};

const TRANSPARENT = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
const toLatLngBounds = (b: LngLatBounds): [[number, number], [number, number]] => [[b[1], b[0]], [b[3], b[2]]];

/* eslint-disable @typescript-eslint/no-explicit-any -- Leaflet is loaded lazily on the client. */
export default function OrthophotoMap({ layers, selectedId, onSelect, opacity, base, waybackRelease, focusToken, onView, onTileStatus }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<any>(null);
  const leafletRef = useRef<any>(null);
  const basesRef = useRef<Partial<Record<OrthoBase, any>>>({});
  const overlayRef = useRef<any>(null);
  const extentsRef = useRef<any>(null);
  const onViewRef = useRef(onView);
  const onSelectRef = useRef(onSelect);
  const onTileStatusRef = useRef(onTileStatus);
  const [ready, setReady] = useState(false);

  useEffect(() => { onViewRef.current = onView; }, [onView]);
  useEffect(() => { onSelectRef.current = onSelect; }, [onSelect]);
  useEffect(() => { onTileStatusRef.current = onTileStatus; }, [onTileStatus]);

  useEffect(() => {
    let disposed = false;
    (async () => {
      const L = (await import("leaflet")).default;
      await import("leaflet/dist/leaflet.css");
      if (disposed || !containerRef.current || mapRef.current) return;
      leafletRef.current = L;
      const map = L.map(containerRef.current, { center: [23.83, 90.485], zoom: 14, minZoom: 6, maxZoom: 21, zoomControl: false });
      L.control.zoom({ position: "topright", zoomInTitle: "জুম ইন", zoomOutTitle: "জুম আউট" }).addTo(map);
      L.control.scale({ imperial: false, position: "bottomleft" }).addTo(map);
      map.attributionControl.setPrefix(false);
      basesRef.current = {
        satellite: L.tileLayer(WORLD_IMAGERY_TILE_URL, { attribution: WORLD_IMAGERY_ATTRIBUTION, maxNativeZoom: WORLD_IMAGERY_MAX_NATIVE_ZOOM, maxZoom: 21 }),
        street: L.tileLayer("https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png", { attribution: "© OpenStreetMap © CARTO", subdomains: "abcd", maxZoom: 21 }),
        wayback: L.tileLayer(waybackTileUrl(waybackRelease), { attribution: waybackAttribution(waybackRelease), maxNativeZoom: WAYBACK_MAX_NATIVE_ZOOM, maxZoom: 21 }),
      };
      // Old Wayback releases stop at level 17: stretch that level instead of showing holes.
      basesRef.current.wayback.on("tileerror", () => {
        const layer = basesRef.current.wayback;
        if ((layer.options.maxNativeZoom ?? WAYBACK_MAX_NATIVE_ZOOM) <= WAYBACK_FALLBACK_NATIVE_ZOOM) return;
        layer.options.maxNativeZoom = WAYBACK_FALLBACK_NATIVE_ZOOM;
        layer.redraw();
      });
      extentsRef.current = L.featureGroup().addTo(map);
      const report = () => {
        const b = map.getBounds();
        onViewRef.current({ bounds: [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()], zoom: map.getZoom() });
      };
      map.on("moveend zoomend", report);
      mapRef.current = map;
      report();
      setReady(true);
    })();
    return () => {
      disposed = true;
      mapRef.current?.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the map is created once.
  }, []);

  // Basemap switch.
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    for (const [key, layer] of Object.entries(basesRef.current)) {
      if (key === base) { if (!map.hasLayer(layer)) layer.addTo(map).bringToBack(); }
      else if (map.hasLayer(layer)) map.removeLayer(layer);
    }
  }, [base, ready]);

  // Wayback date swap on the same layer.
  useEffect(() => {
    const layer = basesRef.current.wayback;
    const map = mapRef.current;
    if (!ready || !layer || !map) return;
    const url = waybackTileUrl(waybackRelease);
    if (layer._url === url) return;
    const previous = layer.options.attribution;
    const next = waybackAttribution(waybackRelease);
    layer.options.maxNativeZoom = WAYBACK_MAX_NATIVE_ZOOM;
    layer.options.attribution = next;
    layer.setUrl(url);
    if (map.hasLayer(layer) && previous !== next) {
      map.attributionControl.removeAttribution(previous);
      map.attributionControl.addAttribution(next);
    }
  }, [waybackRelease, ready]);

  // Coverage outlines for every published set (click to select).
  useEffect(() => {
    const L = leafletRef.current;
    const group = extentsRef.current;
    if (!ready || !L || !group) return;
    group.clearLayers();
    for (const layer of layers) {
      const active = layer.id === selectedId;
      L.rectangle(toLatLngBounds(layer.bounds), {
        color: active ? "#f6cb7d" : "#ffffff",
        weight: active ? 3 : 2,
        dashArray: active ? undefined : "6 6",
        fill: !active,
        fillOpacity: 0.05,
        interactive: !active,
      })
        .bindTooltip(layer.name, { sticky: true, direction: "top" })
        .on("click", () => onSelectRef.current(layer.id))
        .addTo(group);
    }
  }, [layers, selectedId, ready]);

  // Selected DLRS raster overlay.
  useEffect(() => {
    const L = leafletRef.current;
    const map = mapRef.current;
    if (!ready || !L || !map) return;
    if (overlayRef.current) { map.removeLayer(overlayRef.current); overlayRef.current = null; }
    const layer = layers.find((item) => item.id === selectedId);
    if (!layer) return;
    let failed = 0;
    const overlay = L.tileLayer(layer.tileUrl, {
      attribution: SETTLEMENT_ATTRIBUTION,
      bounds: toLatLngBounds(layer.bounds),
      minNativeZoom: layer.minzoom,
      maxNativeZoom: Math.min(layer.maxzoom, 21),
      maxZoom: 21,
      opacity,
      // Tiles outside a sheet answer 204 (no image): show nothing instead of a broken tile.
      errorTileUrl: TRANSPARENT,
      crossOrigin: true,
      zIndex: 400,
    });
    overlay.on("loading", () => { failed = 0; onTileStatusRef.current?.({ loading: true, failed }); });
    overlay.on("tileerror", () => { failed += 1; });
    overlay.on("load", () => onTileStatusRef.current?.({ loading: false, failed }));
    overlay.addTo(map);
    overlayRef.current = overlay;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- opacity is applied without rebuilding below.
  }, [layers, selectedId, ready]);

  useEffect(() => { overlayRef.current?.setOpacity(opacity); }, [opacity]);

  // Fly to the selected set when asked.
  useEffect(() => {
    const map = mapRef.current;
    const layer = layers.find((item) => item.id === selectedId);
    if (!ready || !map || !layer || focusToken === 0) return;
    map.flyToBounds(toLatLngBounds(layer.bounds), { padding: [24, 24], maxZoom: 17, duration: 0.6 });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new token triggers a fly.
  }, [focusToken, ready]);

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label="অর্থোফটো মানচিত্র"
      data-testid="orthophoto-map"
      className="h-full w-full bg-[#dfe7df]"
    />
  );
}
