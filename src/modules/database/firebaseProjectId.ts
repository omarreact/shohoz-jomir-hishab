/** Project id from FIREBASE_PROJECT_ID, then the public client config, then
 * the service-account email (`name@<project>.iam.gserviceaccount.com`). */
export function resolveFirebaseProjectId(env: Record<string, string | undefined> = process.env): string | undefined {
  const explicit = env.FIREBASE_PROJECT_ID?.trim() || env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim();
  if (explicit) return explicit;
  const match = env.FIREBASE_CLIENT_EMAIL?.trim().match(/@([a-z0-9-]+)\.iam\.gserviceaccount\.com$/i);
  return match?.[1];
}
