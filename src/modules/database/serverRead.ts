import "server-only";
import type { Query } from "firebase-admin/firestore";

/**
 * Read-only Firestore access for public server pages that must work on both
 * runtimes. Cloudflare Workers cannot evaluate the firebase-admin Firestore SDK
 * ("Code generation from strings disallowed"), so there we use the REST admin
 * client; elsewhere we keep the Admin SDK. Both imports are lazy so merely
 * rendering a page never evaluates the Admin SDK on Workers.
 */
const onWorkers = () => process.env.LANDBD_PLATFORM === "cloudflare-workers";

export type ReadAvailability = "ok" | "unavailable";

export async function readDocument(
  collection: string,
  id: string,
): Promise<{ status: ReadAvailability; data: Record<string, unknown> | null }> {
  if (onWorkers()) {
    const rest = await import("@/src/modules/database/firebaseRest");
    if (!rest.hasFirebaseRestAdminCredentials()) return { status: "unavailable", data: null };
    const data = await rest.adminGetFirestoreDocument(`${collection}/${id}`);
    return { status: "ok", data: data ? rest.stripFirestoreMetadata(data) : null };
  }
  const { db, isFirebaseAdminReady } = await import("@/src/modules/database/firebaseAdmin");
  if (!isFirebaseAdminReady()) return { status: "unavailable", data: null };
  const snapshot = await db.collection(collection).doc(id).get();
  return { status: "ok", data: snapshot.exists ? (snapshot.data() ?? null) : null };
}

export async function queryFirstByEquality(
  collection: string,
  filters: Array<{ field: string; value: string | boolean | number }>,
): Promise<{ status: ReadAvailability; data: Record<string, unknown> | null; id?: string }> {
  if (onWorkers()) {
    const rest = await import("@/src/modules/database/firebaseRest");
    if (!rest.hasFirebaseRestAdminCredentials()) return { status: "unavailable", data: null };
    const rows = await rest.adminQueryFirestore(
      collection,
      filters.map((f) => ({ field: f.field, op: "EQUAL" as const, value: f.value })),
      1,
    );
    const row = rows[0];
    return { status: "ok", data: row ? rest.stripFirestoreMetadata(row) : null, id: row ? String(row.id ?? "") : undefined };
  }
  const { db, isFirebaseAdminReady } = await import("@/src/modules/database/firebaseAdmin");
  if (!isFirebaseAdminReady()) return { status: "unavailable", data: null };
  let query: Query = db.collection(collection);
  for (const f of filters) query = query.where(f.field, "==", f.value);
  const snapshot = await query.limit(1).get();
  const doc = snapshot.docs[0];
  return { status: "ok", data: doc ? doc.data() : null, id: doc?.id };
}

/**
 * Create a document with a caller-chosen id (fails if it already exists).
 * Works on both runtimes; `createdAt` is set to the server time.
 * Returns "unavailable" when no Firestore credentials are configured.
 */
export async function createDocumentWithId(
  collection: string,
  id: string,
  data: Record<string, unknown>,
  /** Optional explicit createdAt (e.g. an ISO string, to match legacy docs). */
  createdAtOverride?: string,
): Promise<ReadAvailability> {
  if (onWorkers()) {
    const rest = await import("@/src/modules/database/firebaseRest");
    if (!rest.hasFirebaseRestAdminCredentials()) return "unavailable";
    await rest.adminCreateFirestoreDocument(collection, { ...data, createdAt: createdAtOverride ?? new Date() }, id);
    return "ok";
  }
  const { db, isFirebaseAdminReady } = await import("@/src/modules/database/firebaseAdmin");
  if (!isFirebaseAdminReady()) return "unavailable";
  const { FieldValue } = await import("firebase-admin/firestore");
  await db.collection(collection).doc(id).create({ ...data, createdAt: createdAtOverride ?? FieldValue.serverTimestamp() });
  return "ok";
}

/** All documents matching equality filters (capped), on both runtimes. */
export async function queryAllByEquality(
  collection: string,
  filters: Array<{ field: string; value: string | boolean | number }>,
  limit = 200,
): Promise<{ status: ReadAvailability; rows: Array<{ id: string; data: Record<string, unknown> }> }> {
  if (onWorkers()) {
    const rest = await import("@/src/modules/database/firebaseRest");
    if (!rest.hasFirebaseRestAdminCredentials()) return { status: "unavailable", rows: [] };
    const rows = await rest.adminQueryFirestore(
      collection,
      filters.map((f) => ({ field: f.field, op: "EQUAL" as const, value: f.value })),
      limit,
    );
    return { status: "ok", rows: rows.map((row) => ({ id: String(row.id ?? ""), data: rest.stripFirestoreMetadata(row) })) };
  }
  const { db, isFirebaseAdminReady } = await import("@/src/modules/database/firebaseAdmin");
  if (!isFirebaseAdminReady()) return { status: "unavailable", rows: [] };
  let query: Query = db.collection(collection);
  for (const f of filters) query = query.where(f.field, "==", f.value);
  const snapshot = await query.limit(limit).get();
  return { status: "ok", rows: snapshot.docs.map((doc) => ({ id: doc.id, data: doc.data() })) };
}
