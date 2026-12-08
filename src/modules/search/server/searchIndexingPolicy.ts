import "server-only";
import { parseSearchIndexingEnabled } from "@/src/lib/search-indexing-config";

const TTL_MS = 60_000;
let cached: { value: boolean; until: number } | null = null;
let inFlight: Promise<boolean> | null = null;

/**
 * Search indexing policy, shared by the root layout (robots meta), the proxy
 * (X-Robots-Tag), robots.txt and sitemap.xml so they can never disagree.
 *
 * - `LANDBD_SEARCH_INDEXING=on|off` overrides everything.
 * - Cloudflare Workers (production): the Super Admin toggle stored in
 *   `siteSettings/searchIndexingEnabled` is read over Firestore REST. When the
 *   toggle has never been set, the launched public site is indexable. A
 *   transient read failure keeps the last known value instead of flipping
 *   the whole site to noindex.
 * - Other platforms (Vercel/local): opt-in via the Firestore toggle, as before.
 * Private paths stay noindex regardless (see isPrivateSearchPath in proxy).
 */
export function searchIndexingOverride(value = process.env.LANDBD_SEARCH_INDEXING): boolean | null {
  const v = value?.trim().toLowerCase();
  if (v === "on" || v === "true" || v === "1") return true;
  if (v === "off" || v === "false" || v === "0") return false;
  return null;
}

const WORKERS_DEFAULT = true;
let lastKnown: boolean | null = null;

async function readWorkersToggle(): Promise<boolean> {
  const { adminGetFirestoreDocument, hasFirebaseRestAdminCredentials } = await import(
    "@/src/modules/database/firebaseRest"
  );
  if (!hasFirebaseRestAdminCredentials()) return WORKERS_DEFAULT;
  const doc = await adminGetFirestoreDocument("siteSettings/searchIndexingEnabled");
  if (!doc || !("value" in doc)) return WORKERS_DEFAULT;
  return parseSearchIndexingEnabled((doc as Record<string, unknown>).value);
}

export async function getSearchIndexingEnabled(): Promise<boolean> {
  const override = searchIndexingOverride();
  if (override !== null) return override;
  if (cached && Date.now() < cached.until) return cached.value;
  if (inFlight) return inFlight;
  inFlight = (async () => {
    let value = false;
    try {
      if (process.env.LANDBD_PLATFORM === "cloudflare-workers") {
        value = await readWorkersToggle();
      } else {
        const { collections, isFirebaseAdminReady } = await import("@/src/modules/database/firebaseAdmin");
        if (isFirebaseAdminReady()) {
          const doc = await Promise.race([
            collections.settings.doc("searchIndexingEnabled").get(),
            new Promise<never>((_, reject) => setTimeout(() => reject(new Error("indexing-policy-timeout")), 5000)),
          ]);
          value = parseSearchIndexingEnabled(doc.data()?.value);
        }
      }
      lastKnown = value;
    } catch (error) {
      console.warn("[LandBD search indexing] read failed:", error instanceof Error ? error.message : "unknown");
      value = lastKnown ?? (process.env.LANDBD_PLATFORM === "cloudflare-workers" ? WORKERS_DEFAULT : false);
    }
    cached = { value, until: Date.now() + TTL_MS };
    return value;
  })();
  try { return await inFlight; }
  finally { inFlight = null; }
}

export function invalidateSearchIndexingCache(): void { cached = null; }
