import "server-only";

/**
 * Copy the current Firestore state of the given document paths into the D1
 * mirror after an Admin SDK write. No-op unless LANDBD_DB_BACKEND enables
 * mirroring (default "firestore" does nothing). Never throws.
 */
export async function resyncToD1(...paths: string[]): Promise<void> {
  try {
    const { mirrorWritesEnabled } = await import("@/src/modules/database/d1Mirror");
    if (!mirrorWritesEnabled() || process.env.LANDBD_PLATFORM !== "cloudflare-workers") return;
    const { resyncDocumentToD1 } = await import("@/src/modules/database/firebaseRest");
    for (const path of paths) await resyncDocumentToD1(path);
  } catch {
    // Mirroring is best effort; Firestore remains the source of truth.
  }
}
