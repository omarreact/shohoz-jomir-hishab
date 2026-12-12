import "server-only";

/**
 * Cloudflare D1 mirror of Firestore (binding LANDBD_DB, database landbd-app-db).
 *
 * The flag LANDBD_DB_BACKEND (a Worker secret/var, read per request) controls it:
 *   firestore  (default) - D1 is never touched; production behaves exactly as before.
 *   dual       - Firestore stays primary for every read and write; successful
 *                Firestore writes are copied into D1 (best effort, never fatal).
 *   d1-public  - dual, plus low-risk public collections are read from D1 with a
 *                Firestore fallback when D1 has no row or is unavailable.
 * Any other value falls back to "firestore". Auth/user/report/payment data is
 * never read from D1 in this phase.
 */
export type DbBackend = "firestore" | "dual" | "d1-public";

export function dbBackend(): DbBackend {
  const raw = (process.env.LANDBD_DB_BACKEND ?? "").trim().toLowerCase();
  return raw === "dual" || raw === "d1-public" ? raw : "firestore";
}
export const mirrorWritesEnabled = () => dbBackend() !== "firestore";

/** Public, non-personal collections that may be served from D1 in d1-public mode. */
export const PUBLIC_D1_COLLECTIONS = new Set([
  "blogs",
  "landbdCmsPages",
  "siteSettings",
  "landbdServicePricing",
]);
export const publicReadFromD1 = (collection: string) =>
  dbBackend() === "d1-public" && PUBLIC_D1_COLLECTIONS.has(collection);

/** Collections that hold credentials/private config: never copied into D1. */
export const MIRROR_EXCLUDED_ROOTS = new Set(["landbdPrivateConfig", "config"]);
/** Individual documents that hold credentials in otherwise public collections. */
export const MIRROR_EXCLUDED_PATHS = new Set(["siteSettings/rajuk_api_token"]);

export function isMirrorablePath(path: string): boolean {
  const parts = path.split("/").filter(Boolean);
  return (
    parts.length >= 2 &&
    parts.length % 2 === 0 &&
    !MIRROR_EXCLUDED_ROOTS.has(parts[0]) &&
    !MIRROR_EXCLUDED_PATHS.has(parts.join("/"))
  );
}

export type RestFirestoreDocument = {
  name?: string;
  fields?: Record<string, unknown>;
  createTime?: string;
  updateTime?: string;
};

type D1Result<T> = { results?: T[] };
type D1Stmt = {
  bind(...values: unknown[]): D1Stmt;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
  run(): Promise<unknown>;
};
export type D1Like = { prepare(sql: string): D1Stmt };

let testDb: D1Like | null | undefined;
export function setD1ForTest(db: D1Like | null | undefined) {
  testDb = db;
}

/** The LANDBD_DB binding, or null when not running on Workers / not bound. */
export async function getD1(): Promise<D1Like | null> {
  if (testDb !== undefined) return testDb;
  if (process.env.LANDBD_PLATFORM !== "cloudflare-workers") return null;
  try {
    const mod = (await import(/* webpackIgnore: true */ "cloudflare:workers")) as {
      env?: { LANDBD_DB?: D1Like };
    };
    if (mod.env?.LANDBD_DB) return mod.env.LANDBD_DB;
  } catch {
    // not the vinext/workerd runtime
  }
  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    const env = getCloudflareContext().env as unknown as { LANDBD_DB?: D1Like };
    return env.LANDBD_DB ?? null;
  } catch {
    return null;
  }
}

/** Decode Firestore REST typed values into plain JSON (same shape as firebaseRest). */
export function decodeTyped(value: unknown): unknown {
  if (!value || typeof value !== "object") return undefined;
  const v = value as Record<string, unknown>;
  if ("nullValue" in v) return null;
  if ("booleanValue" in v) return v.booleanValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return Number(v.doubleValue);
  if ("timestampValue" in v) return v.timestampValue;
  if ("stringValue" in v) return v.stringValue;
  if ("referenceValue" in v) return v.referenceValue;
  if ("bytesValue" in v) return v.bytesValue;
  if ("geoPointValue" in v) return v.geoPointValue;
  if ("arrayValue" in v) {
    const values = (v.arrayValue as { values?: unknown[] } | undefined)?.values ?? [];
    return values.map(decodeTyped);
  }
  if ("mapValue" in v) {
    const out: Record<string, unknown> = {};
    const fields = (v.mapValue as { fields?: Record<string, unknown> } | undefined)?.fields ?? {};
    for (const [k, nested] of Object.entries(fields)) out[k] = decodeTyped(nested);
    return out;
  }
  return undefined;
}
export function decodeFields(fields: Record<string, unknown> | undefined): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(fields ?? {})) out[k] = decodeTyped(v);
  return out;
}

export function relativeDocumentPath(name: string): string {
  const i = name.indexOf("/documents/");
  return i >= 0 ? name.slice(i + "/documents/".length) : name;
}

const UPSERT =
  "INSERT INTO firestore_docs (path, collection, doc_id, fields_json, data_json, create_time, update_time, synced_at, source) " +
  "VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9) " +
  "ON CONFLICT(path) DO UPDATE SET fields_json = excluded.fields_json, data_json = excluded.data_json, " +
  "create_time = excluded.create_time, update_time = excluded.update_time, synced_at = excluded.synced_at, source = excluded.source " +
  "WHERE firestore_docs.update_time IS NULL OR excluded.update_time IS NULL OR excluded.update_time >= firestore_docs.update_time";

/** Copy one Firestore REST document into D1. Never throws. */
export async function mirrorRestDocument(
  doc: RestFirestoreDocument | null | undefined,
  source: "dual-write" | "resync" = "dual-write",
): Promise<boolean> {
  try {
    if (!doc?.name || !mirrorWritesEnabled()) return false;
    const path = relativeDocumentPath(doc.name);
    if (!isMirrorablePath(path)) return false;
    const db = await getD1();
    if (!db) return false;
    const parts = path.split("/");
    const fields = doc.fields ?? {};
    await db
      .prepare(UPSERT)
      .bind(
        path,
        parts.slice(0, -1).join("/"),
        parts[parts.length - 1],
        JSON.stringify(fields),
        JSON.stringify(decodeFields(fields)),
        doc.createTime ?? null,
        doc.updateTime ?? null,
        new Date().toISOString(),
        source,
      )
      .run();
    return true;
  } catch (error) {
    console.warn("[LandBD D1] mirror write skipped:", error instanceof Error ? error.message : "unknown");
    return false;
  }
}

/** Remove a mirrored document after a Firestore delete. Never throws. */
export async function mirrorDelete(path: string): Promise<boolean> {
  try {
    if (!mirrorWritesEnabled() || !isMirrorablePath(path)) return false;
    const db = await getD1();
    if (!db) return false;
    await db.prepare("DELETE FROM firestore_docs WHERE path = ?1").bind(path).run();
    return true;
  } catch (error) {
    console.warn("[LandBD D1] mirror delete skipped:", error instanceof Error ? error.message : "unknown");
    return false;
  }
}

type Row = { path: string; fields_json: string; create_time: string | null; update_time: string | null };
function rowToRest(row: Row, projectPrefix = "d1"): RestFirestoreDocument {
  return {
    name: projectPrefix + "/documents/" + row.path,
    fields: JSON.parse(row.fields_json) as Record<string, unknown>,
    createTime: row.create_time ?? undefined,
    updateTime: row.update_time ?? undefined,
  };
}

/**
 * Read one mirrored document as a Firestore REST document.
 * Returns undefined when D1 is unavailable or has no row (caller falls back).
 */
export async function d1GetRestDocument(path: string): Promise<RestFirestoreDocument | undefined> {
  try {
    if (!isMirrorablePath(path)) return undefined;
    const db = await getD1();
    if (!db) return undefined;
    const row = await db
      .prepare("SELECT path, fields_json, create_time, update_time FROM firestore_docs WHERE path = ?1")
      .bind(path)
      .first<Row>();
    return row ? rowToRest(row) : undefined;
  } catch (error) {
    console.warn("[LandBD D1] read fell back to Firestore:", error instanceof Error ? error.message : "unknown");
    return undefined;
  }
}

/**
 * Equality query over a mirrored collection. Returns undefined when D1 is
 * unavailable or the collection has no mirrored rows at all (caller falls back).
 */
export async function d1QueryRestDocuments(
  collection: string,
  filters: Array<{ field: string; op: "EQUAL" | "IN"; value: unknown }>,
  limit?: number,
): Promise<RestFirestoreDocument[] | undefined> {
  try {
    if (MIRROR_EXCLUDED_ROOTS.has(collection.split("/")[0])) return undefined;
    const db = await getD1();
    if (!db) return undefined;
    const present = await db
      .prepare("SELECT 1 AS present FROM firestore_docs WHERE collection = ?1 LIMIT 1")
      .bind(collection)
      .first<{ present: number }>();
    if (!present) return undefined;
    const where: string[] = ["collection = ?1"];
    for (const excluded of MIRROR_EXCLUDED_PATHS) {
      if (excluded.startsWith(collection + "/")) where.push("path <> " + JSON.stringify(excluded).replace(/"/g, "'"));
    }
    const binds: unknown[] = [collection];
    for (const f of filters) {
      if (!/^[A-Za-z0-9_]+(\.[A-Za-z0-9_]+)*$/.test(f.field)) return undefined;
      const values = f.op === "IN" ? (Array.isArray(f.value) ? f.value : []) : [f.value];
      if (!values.length) return [];
      const placeholders: string[] = [];
      for (const value of values) {
        if (typeof value === "boolean") {
          binds.push(JSON.stringify(value));
          placeholders.push("?" + binds.length);
        } else if (typeof value === "string" || typeof value === "number") {
          binds.push(JSON.stringify(value));
          placeholders.push("?" + binds.length);
        } else {
          return undefined;
        }
      }
      // json_quote(json_extract()) keeps type fidelity (true != "true", 1 != "1").
      where.push("json_quote(json_extract(data_json, '$." + f.field + "')) IN (" + placeholders.join(",") + ")");
    }
    let sql = "SELECT path, fields_json, create_time, update_time FROM firestore_docs WHERE " + where.join(" AND ") + " ORDER BY doc_id";
    if (limit && Number.isSafeInteger(limit) && limit > 0) sql += " LIMIT " + limit;
    const result = await db.prepare(sql).bind(...binds).all<Row>();
    return (result.results ?? []).map((row) => rowToRest(row));
  } catch (error) {
    console.warn("[LandBD D1] query fell back to Firestore:", error instanceof Error ? error.message : "unknown");
    return undefined;
  }
}

/** Minimal status for the public health probe (no data, no secrets). */
export async function d1Status(): Promise<{ backend: DbBackend; d1: "bound" | "unbound" | "error"; mirrored?: number }> {
  const backend = dbBackend();
  const db = await getD1();
  if (!db) return { backend, d1: "unbound" };
  try {
    const row = await db.prepare("SELECT count(*) AS n FROM firestore_docs").first<{ n: number }>();
    return { backend, d1: "bound", mirrored: Number(row?.n ?? 0) };
  } catch {
    return { backend, d1: "error" };
  }
}
