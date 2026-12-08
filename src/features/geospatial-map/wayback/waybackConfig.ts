import {
  FALLBACK_WAYBACK_RELEASES,
  isWaybackXyzTemplate,
  WAYBACK_CONFIG_URL,
  parseWaybackConfig,
  sortReleases,
  type WaybackRelease,
} from "./waybackReleases";

const CACHE_KEY = "landbd:wayback-config:v2";
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const FETCH_TIMEOUT_MS = 8_000;

export type WaybackLoadSource = "network" | "cache" | "fallback";
export type WaybackLoadResult = { releases: WaybackRelease[]; source: WaybackLoadSource };

type StoredConfig = { fetchedAt: number; releases: WaybackRelease[] };

let inflight: Promise<WaybackLoadResult> | null = null;
let memory: { value: WaybackLoadResult; at: number } | null = null;

function readStored(): StoredConfig | null {
  try {
    const raw = typeof localStorage === "undefined" ? null : localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredConfig;
    if (!parsed || typeof parsed.fetchedAt !== "number" || !Array.isArray(parsed.releases)) return null;
    const releases = parsed.releases.filter(
      (item) => item && Number.isInteger(item.releaseNumber) && typeof item.date === "string",
    ).map((item) => (isWaybackXyzTemplate(item.tileUrl)
      ? { releaseNumber: item.releaseNumber, date: item.date, tileUrl: item.tileUrl }
      : { releaseNumber: item.releaseNumber, date: item.date }));
    return releases.length ? { fetchedAt: parsed.fetchedAt, releases: sortReleases(releases) } : null;
  } catch {
    return null;
  }
}

function writeStored(releases: WaybackRelease[]) {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(CACHE_KEY, JSON.stringify({ fetchedAt: Date.now(), releases } satisfies StoredConfig));
  } catch {
    // Storage may be full or blocked; the in-memory cache still applies.
  }
}

async function fetchConfig(fetchImpl: typeof fetch): Promise<WaybackRelease[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const response = await fetchImpl(WAYBACK_CONFIG_URL, { signal: controller.signal });
    if (!response.ok) throw new Error(`Wayback config HTTP ${response.status}`);
    const releases = parseWaybackConfig(await response.json());
    if (!releases.length) throw new Error("Wayback config had no usable releases");
    return releases;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Load the Wayback release list once per page (memory), once per day per browser
 * (localStorage). On failure: stale cache first, then the bundled fallback list.
 */
export function loadWaybackReleases(fetchImpl: typeof fetch = fetch): Promise<WaybackLoadResult> {
  if (memory && Date.now() - memory.at < CACHE_TTL_MS) return Promise.resolve(memory.value);
  if (inflight) return inflight;

  const stored = readStored();
  if (stored && Date.now() - stored.fetchedAt < CACHE_TTL_MS) {
    memory = { value: { releases: stored.releases, source: "cache" }, at: Date.now() };
    return Promise.resolve(memory.value);
  }

  inflight = fetchConfig(fetchImpl)
    .then((releases): WaybackLoadResult => {
      writeStored(releases);
      const value: WaybackLoadResult = { releases, source: "network" };
      memory = { value, at: Date.now() };
      return value;
    })
    .catch((): WaybackLoadResult => {
      // Not cached in memory so a later open retries the network.
      if (stored) return { releases: stored.releases, source: "cache" };
      return { releases: sortReleases(FALLBACK_WAYBACK_RELEASES), source: "fallback" };
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

/** Test helper: forget cached state. */
export function resetWaybackCacheForTests() {
  memory = null;
  inflight = null;
  try {
    if (typeof localStorage !== "undefined") localStorage.removeItem(CACHE_KEY);
  } catch {
    // ignore
  }
}
