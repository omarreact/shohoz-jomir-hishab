/**
 * Edge cache for rendered mouza PNG exports (Cloudflare Workers Cache API).
 *
 * A mouza export decodes/composites dozens of RAJUK tiles plus an Esri satellite image, which
 * costs ~1 s of CPU on a Worker. The result for a given mouza/JL/layers/size does not change
 * from request to request, so repeat requests are served from the cache with no CPU cost.
 * Degraded results (missing satellite image or blocked tiles) are never cached.
 */

export type ExportCacheParams = {
  mouza: string;
  jl?: string;
  format: string;
  layers: string;
  maxDim?: number;
  satellite?: boolean;
};

const CACHE_VERSION = "v1";

export function buildExportCacheKey(origin: string, p: ExportCacheParams): string {
  const q = new URLSearchParams({
    mouza: p.mouza.trim().toLowerCase(),
    jl: (p.jl ?? "").trim().toLowerCase(),
    format: p.format,
    layers: p.layers,
    maxDim: String(p.maxDim ?? ""),
    satellite: p.satellite ? "1" : "0",
    v: CACHE_VERSION,
  });
  return `${origin}/__landbd-cache/mouza-export?${q.toString()}`;
}

type WorkerCache = { match(key: Request): Promise<Response | undefined>; put(key: Request, res: Response): Promise<void> };

function getEdgeCache(): WorkerCache | null {
  try {
    const c = (globalThis as unknown as { caches?: { default?: WorkerCache } }).caches?.default;
    return c ?? null;
  } catch {
    return null;
  }
}

export function isCacheableExport(headers: Headers, status: number): boolean {
  if (status !== 200) return false;
  if (headers.get("X-LandBD-Satellite") === "unavailable") return false;
  if (Number(headers.get("X-LandBD-Tiles-Blocked") || "0") > 0) return false;
  return true;
}

export async function readCachedExport(key: string): Promise<Response | null> {
  const cache = getEdgeCache();
  if (!cache) return null;
  try {
    const hit = await cache.match(new Request(key));
    if (!hit) return null;
    const res = new Response(hit.body, hit);
    res.headers.set("X-LandBD-Cache", "hit");
    return res;
  } catch (error) {
    console.warn("[LandBD][mouza-export] cache read failed", { error: error instanceof Error ? error.message : String(error) });
    return null;
  }
}

export async function writeCachedExport(key: string, response: Response): Promise<void> {
  const cache = getEdgeCache();
  if (!cache || !isCacheableExport(response.headers, response.status)) return;
  try {
    await cache.put(new Request(key), response.clone());
  } catch (error) {
    console.warn("[LandBD][mouza-export] cache write failed", { error: error instanceof Error ? error.message : String(error) });
  }
}
