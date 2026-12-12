/**
 * Directorate of Land Records and Surveys (DLRS) raster tile catalogue.
 *
 * settlement.gov.bd/Map/MapSearch loads its imagery overlays from a Martin tile
 * server: `GET /catalog` lists the raster sets and `GET /{name}` returns a
 * TileJSON (bounds, zoom range, XYZ template). The server sends CORS headers for
 * any origin, so the browser can read it directly. Tiles outside a set's
 * coverage answer `204 No Content`, which callers must treat as "no imagery"
 * rather than an error.
 */
export const SETTLEMENT_TILE_ORIGIN = "https://tiles.settlement.gov.bd";
export const SETTLEMENT_CATALOG_URL = `${SETTLEMENT_TILE_ORIGIN}/catalog`;
export const SETTLEMENT_SOURCE_PAGE = "https://settlement.gov.bd/Map/MapSearch";
export const SETTLEMENT_ATTRIBUTION = "ভূমি রেকর্ড ও জরিপ অধিদপ্তর (DLRS)";

export type LngLatBounds = [west: number, south: number, east: number, north: number];

export type SettlementLayer = {
  id: string;
  /** Bangla display name. */
  name: string;
  /** Name/description as published by the tile server. */
  sourceName: string;
  kind: "orthophoto" | "satellite" | "survey-map";
  tileUrl: string;
  bounds: LngLatBounds;
  minzoom: number;
  maxzoom: number;
};

type KnownLayer = Pick<SettlementLayer, "name" | "kind"> & { order: number };

/** Bangla names for the sets published today; unknown sets still show with their source name. */
const KNOWN_LAYERS: Record<string, KnownLayer> = {
  Orthophoto: { name: "পূর্বাচল অর্থোফটো", kind: "orthophoto", order: 1 },
  Patira_2003_Satellite: { name: "পাতিরা স্যাটেলাইট (২০০৩)", kind: "satellite", order: 2 },
  Nabiganj_Orthophoto: { name: "নবীগঞ্জ অর্থোফটো", kind: "orthophoto", order: 3 },
  Nabiganj_RS_Map: { name: "নবীগঞ্জ আরএস নকশা", kind: "survey-map", order: 4 },
};

/**
 * Snapshot of the catalogue (checked 2026-12-08) so the page still works if the
 * catalogue request itself fails; tiles are always requested live.
 */
export const FALLBACK_SETTLEMENT_LAYERS: readonly SettlementLayer[] = [
  { id: "Orthophoto", name: "পূর্বাচল অর্থোফটো", sourceName: "Purbachal_Tiles_New", kind: "orthophoto", tileUrl: `${SETTLEMENT_TILE_ORIGIN}/Orthophoto/{z}/{x}/{y}`, bounds: [90.4704, 23.811, 90.4996, 23.8483], minzoom: 12, maxzoom: 22 },
  { id: "Patira_2003_Satellite", name: "পাতিরা স্যাটেলাইট (২০০৩)", sourceName: "Patira_2003_Satellite", kind: "satellite", tileUrl: `${SETTLEMENT_TILE_ORIGIN}/Patira_2003_Satellite/{z}/{x}/{y}`, bounds: [90.4619, 23.8127, 90.5038, 23.8359], minzoom: 12, maxzoom: 21 },
  { id: "Nabiganj_Orthophoto", name: "নবীগঞ্জ অর্থোফটো", sourceName: "Orthophoto of Nabiganj", kind: "orthophoto", tileUrl: `${SETTLEMENT_TILE_ORIGIN}/Nabiganj_Orthophoto/{z}/{x}/{y}`, bounds: [90.47051, 23.581522, 90.568842, 23.717139], minzoom: 0, maxzoom: 21 },
  { id: "Nabiganj_RS_Map", name: "নবীগঞ্জ আরএস নকশা", sourceName: "Nabiganj Mosaic", kind: "survey-map", tileUrl: `${SETTLEMENT_TILE_ORIGIN}/Nabiganj_RS_Map/{z}/{x}/{y}`, bounds: [90.47051, 23.581522, 90.568842, 23.717139], minzoom: 0, maxzoom: 21 },
];

const LAYER_ID = /^[A-Za-z0-9_-]{1,64}$/;

function isBounds(value: unknown): value is LngLatBounds {
  if (!Array.isArray(value) || value.length !== 4 || !value.every((n) => typeof n === "number" && Number.isFinite(n))) return false;
  const [w, s, e, n] = value as number[];
  return w >= -180 && e <= 180 && s >= -85.06 && n <= 85.06 && w < e && s < n;
}

function zoom(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 24 ? value : fallback;
}

/** Only accept XYZ templates on the official tile host for this layer id. */
export function isSettlementTileTemplate(url: unknown, id: string): url is string {
  return typeof url === "string" && url === `${SETTLEMENT_TILE_ORIGIN}/${id}/{z}/{x}/{y}`;
}

/** Ids of raster (image/*) sets in a Martin `/catalog` response. */
export function parseCatalogIds(raw: unknown): string[] {
  const tiles = (raw as { tiles?: Record<string, { content_type?: unknown }> } | null)?.tiles;
  if (!tiles || typeof tiles !== "object") return [];
  return Object.entries(tiles)
    .filter(([id, meta]) => LAYER_ID.test(id) && typeof meta?.content_type === "string" && meta.content_type.startsWith("image/"))
    .map(([id]) => id);
}

/** Turn one TileJSON document into a layer, or null if it is unusable. */
export function parseTileJson(id: string, raw: unknown): SettlementLayer | null {
  if (!LAYER_ID.test(id) || !raw || typeof raw !== "object") return null;
  const doc = raw as { tiles?: unknown; bounds?: unknown; minzoom?: unknown; maxzoom?: unknown; name?: unknown; description?: unknown };
  const template = Array.isArray(doc.tiles) ? doc.tiles[0] : undefined;
  if (!isSettlementTileTemplate(template, id) || !isBounds(doc.bounds)) return null;
  const minzoom = zoom(doc.minzoom, 0);
  const maxzoom = Math.max(minzoom, zoom(doc.maxzoom, 21));
  const known = KNOWN_LAYERS[id];
  const sourceName = String(doc.description || doc.name || id).slice(0, 120);
  return {
    id,
    name: known?.name ?? sourceName.replace(/_/g, " "),
    sourceName,
    kind: known?.kind ?? "orthophoto",
    tileUrl: template,
    bounds: doc.bounds,
    minzoom,
    maxzoom,
  };
}

export function sortLayers(layers: SettlementLayer[]): SettlementLayer[] {
  const order = (id: string) => KNOWN_LAYERS[id]?.order ?? 100;
  return [...layers].sort((a, b) => order(a.id) - order(b.id) || a.name.localeCompare(b.name));
}

export type SettlementCatalogResult = { layers: SettlementLayer[]; source: "network" | "fallback" };

/** Load the live catalogue; fall back to the snapshot if the server is unreachable. */
export async function loadSettlementLayers(fetchImpl: typeof fetch = fetch, signal?: AbortSignal): Promise<SettlementCatalogResult> {
  try {
    const response = await fetchImpl(SETTLEMENT_CATALOG_URL, { signal, credentials: "omit", cache: "no-store" });
    if (!response.ok) throw new Error(`catalog ${response.status}`);
    const ids = parseCatalogIds(await response.json());
    const layers = (
      await Promise.all(
        ids.map(async (id) => {
          try {
            const res = await fetchImpl(`${SETTLEMENT_TILE_ORIGIN}/${id}`, { signal, credentials: "omit" });
            return res.ok ? parseTileJson(id, await res.json()) : null;
          } catch {
            return null;
          }
        }),
      )
    ).filter((layer): layer is SettlementLayer => layer !== null);
    if (!layers.length) throw new Error("catalog empty");
    return { layers: sortLayers(layers), source: "network" };
  } catch (error) {
    if (signal?.aborted) throw error;
    return { layers: [...FALLBACK_SETTLEMENT_LAYERS], source: "fallback" };
  }
}

/** Intersection of two lng/lat boxes, or null when they do not overlap. */
export function intersectBounds(a: LngLatBounds, b: LngLatBounds): LngLatBounds | null {
  const w = Math.max(a[0], b[0]);
  const s = Math.max(a[1], b[1]);
  const e = Math.min(a[2], b[2]);
  const n = Math.min(a[3], b[3]);
  return w < e && s < n ? [w, s, e, n] : null;
}

export function layerTileUrl(layer: Pick<SettlementLayer, "tileUrl">, t: { z: number; x: number; y: number }): string {
  return layer.tileUrl.replace("{z}", String(t.z)).replace("{x}", String(t.x)).replace("{y}", String(t.y));
}
