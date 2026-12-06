/**
 * Esri Wayback Historical Imagery: release list, parsing, quick-picks and tile URLs.
 *
 * The release list comes from Esri's public `waybackconfig.json` (keys are
 * release numbers, `itemTitle` carries the capture date, e.g.
 * "World Imagery (Wayback 2026-11-18)"). Everything here is pure and shared by
 * the MapLibre page (/geospatial-map) and the Leaflet PlotMap (/plot-profile).
 */

export const WAYBACK_CONFIG_URL =
  "https://s3-us-west-2.amazonaws.com/config.maptiles.arcgis.com/waybackconfig.json";

export const WAYBACK_TILE_URL_TEMPLATE =
  "https://wayback.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/WMTS/1.0.0/default028mm/MapServer/tile/{releaseNum}/{z}/{y}/{x}";

export const WAYBACK_ATTRIBUTION = "Esri, Maxar, Earthstar Geographics";
/** Wayback World Imagery is cached to this level; deeper zooms are over-zoomed. */
export const WAYBACK_MAX_NATIVE_ZOOM = 19;
/**
 * Older releases and rural areas often stop at level 17 (deeper tiles answer 404).
 * When a deeper Wayback tile fails, both maps drop to this level and over-zoom it,
 * so the historical basemap never turns into blank squares.
 */
export const WAYBACK_FALLBACK_NATIVE_ZOOM = 17;

export type WaybackRelease = {
  /** Esri release number used in the tile URL. */
  releaseNumber: number;
  /** Release date as YYYY-MM-DD. */
  date: string;
};

export type WaybackQuickPick = {
  /** Calendar year for a year chip, or "latest". */
  id: string;
  label: string;
  release: WaybackRelease;
};

export const WAYBACK_QUICK_PICK_YEARS = [2014, 2016, 2018, 2020, 2022] as const;

/**
 * Small bundled list used only when the live config cannot be fetched.
 * Every entry was verified against the real waybackconfig.json and returned
 * HTTP 200 image/jpeg for a Dhaka tile (z17/56610/98449) on 2026-11-28.
 */
export const FALLBACK_WAYBACK_RELEASES: readonly WaybackRelease[] = [
  { releaseNumber: 3692, date: "2026-11-18" },
  { releaseNumber: 48925, date: "2025-06-26" },
  { releaseNumber: 39767, date: "2024-06-27" },
  { releaseNumber: 47963, date: "2023-06-29" },
  { releaseNumber: 4905, date: "2022-06-29" },
  { releaseNumber: 13534, date: "2021-06-30" },
  { releaseNumber: 18289, date: "2020-07-01" },
  { releaseNumber: 645, date: "2019-06-26" },
  { releaseNumber: 11334, date: "2018-06-27" },
  { releaseNumber: 4073, date: "2017-06-27" },
  { releaseNumber: 13240, date: "2016-07-06" },
  { releaseNumber: 11952, date: "2015-06-24" },
  { releaseNumber: 3026, date: "2014-07-02" },
];

const DATE_IN_TITLE = /Wayback\s+(\d{4}-\d{2}-\d{2})/;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

function isValidIsoDate(value: string): boolean {
  const match = ISO_DATE.exec(value);
  if (!match) return false;
  const [, y, m, d] = match;
  const date = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
  return (
    date.getUTCFullYear() === Number(y) &&
    date.getUTCMonth() === Number(m) - 1 &&
    date.getUTCDate() === Number(d)
  );
}

/**
 * Parse Esri's waybackconfig.json into releases sorted newest first.
 * Entries without a numeric key or a parsable date are skipped. Returns [] for
 * unusable input so callers can fall back.
 */
export function parseWaybackConfig(raw: unknown): WaybackRelease[] {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return [];
  const releases: WaybackRelease[] = [];
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    const releaseNumber = Number(key);
    if (!Number.isInteger(releaseNumber) || releaseNumber <= 0) continue;
    const title = (value as { itemTitle?: unknown } | null)?.itemTitle;
    if (typeof title !== "string") continue;
    const date = DATE_IN_TITLE.exec(title)?.[1];
    if (!date || !isValidIsoDate(date)) continue;
    releases.push({ releaseNumber, date });
  }
  return sortReleases(releases);
}

/** Newest first; ties broken by higher release number. */
export function sortReleases(releases: readonly WaybackRelease[]): WaybackRelease[] {
  return [...releases].sort((a, b) =>
    a.date === b.date ? b.releaseNumber - a.releaseNumber : a.date < b.date ? 1 : -1,
  );
}

function dayNumber(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86_400_000);
}

/** Release whose date is closest to the given YYYY-MM-DD target. */
export function nearestRelease(
  releases: readonly WaybackRelease[],
  targetDate: string,
): WaybackRelease | null {
  if (!releases.length) return null;
  const target = dayNumber(targetDate);
  let best = releases[0];
  let bestDistance = Math.abs(dayNumber(best.date) - target);
  for (const release of releases) {
    const distance = Math.abs(dayNumber(release.date) - target);
    // Prefer the later release on a tie so the choice is deterministic.
    if (distance < bestDistance || (distance === bestDistance && release.date > best.date)) {
      best = release;
      bestDistance = distance;
    }
  }
  return best;
}

/** Release nearest to the middle of the given year (1 July). */
export function nearestReleaseToYear(
  releases: readonly WaybackRelease[],
  year: number,
): WaybackRelease | null {
  return nearestRelease(releases, `${year}-07-01`);
}

export function latestRelease(releases: readonly WaybackRelease[]): WaybackRelease | null {
  return sortReleases(releases)[0] ?? null;
}

const BANGLA_DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];
const BANGLA_MONTHS = [
  "জানুয়ারি",
  "ফেব্রুয়ারি",
  "মার্চ",
  "এপ্রিল",
  "মে",
  "জুন",
  "জুলাই",
  "আগস্ট",
  "সেপ্টেম্বর",
  "অক্টোবর",
  "নভেম্বর",
  "ডিসেম্বর",
];

export function toBanglaDigits(value: string | number): string {
  return String(value).replace(/\d/g, (digit) => BANGLA_DIGITS[Number(digit)]);
}

/** "2026-11-18" -> "১৮ নভেম্বর ২০২৬". */
export function formatWaybackDateBn(date: string): string {
  const match = ISO_DATE.exec(date);
  if (!match) return date;
  const [, y, m, d] = match;
  return `${toBanglaDigits(Number(d))} ${BANGLA_MONTHS[Number(m) - 1]} ${toBanglaDigits(y)}`;
}

/**
 * Chips for the release nearest to 2014, 2016, 2018, 2020, 2022 and the
 * latest. Chips that resolve to the same release as an earlier chip are
 * dropped so the row never shows two chips for the same imagery.
 */
export function buildQuickPicks(releases: readonly WaybackRelease[]): WaybackQuickPick[] {
  const picks: WaybackQuickPick[] = [];
  const seen = new Set<number>();
  for (const year of WAYBACK_QUICK_PICK_YEARS) {
    const release = nearestReleaseToYear(releases, year);
    if (!release || seen.has(release.releaseNumber)) continue;
    seen.add(release.releaseNumber);
    picks.push({ id: String(year), label: toBanglaDigits(year), release });
  }
  const latest = latestRelease(releases);
  if (latest && !seen.has(latest.releaseNumber)) {
    picks.push({ id: "latest", label: "সর্বশেষ", release: latest });
  }
  return picks;
}

export function waybackTileUrl(releaseNumber: number): string {
  return WAYBACK_TILE_URL_TEMPLATE.replace("{releaseNum}", String(releaseNumber));
}

/** Default release when nothing has been chosen yet: the latest known one. */
export const DEFAULT_WAYBACK_RELEASE: WaybackRelease = FALLBACK_WAYBACK_RELEASES[0];

/** Attribution text including the capture date of the selected release. */
export function waybackAttribution(release?: WaybackRelease | null): string {
  return release
    ? `${WAYBACK_ATTRIBUTION} · Wayback ${release.date}`
    : WAYBACK_ATTRIBUTION;
}
