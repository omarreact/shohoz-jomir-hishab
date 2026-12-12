/**
 * Blog cover resolution.
 *
 * Blog covers used to point at third-party CDNs:
 *  - Facebook CDN (scontent*.fbcdn.net) URLs carry a signed `oe=` expiry and stop
 *    working after a few days (HTTP 403 "URL signature expired").
 *  - One Unsplash stock photo used by the static posts now returns 404.
 *
 * The replacement images live in the repo under `public/blog/covers/`, so covers are
 * served from our own origin. `resolveBlogCover` maps known remote URLs to the local
 * copies and sends anything that is known-dead (or hosted on Facebook's CDN) to the
 * branded default cover. Firestore documents are not modified; the mapping happens
 * when the blog APIs build their responses, and the UI falls back again at runtime
 * if an image still fails to load.
 */

export const BLOG_DEFAULT_COVER = "/blog/covers/default-cover.webp";

/** Unsplash photo id -> local copy in public/blog/covers. */
const UNSPLASH_TO_LOCAL: Record<string, string> = {
  "photo-1500382017468-9049fed747ef": "/blog/covers/cover-field-sunset.webp",
  "photo-1464082354059-27db6ce50048": "/blog/covers/cover-brick-house.webp",
  "photo-1560518883-ce09059eeffa": "/blog/covers/cover-house-keys.webp",
  "photo-1486406146926-c627a92ad1ab": "/blog/covers/cover-city-towers.webp",
  "photo-1449844908441-8829872d2607": "/blog/covers/cover-village-houses.webp",
  // generic fallback that the blog pages used when a post had no cover
  "photo-1524813686514-a57563d77965": BLOG_DEFAULT_COVER,
};

/** Remote images that no longer load (checked 2026-12-08). */
const KNOWN_DEAD_IDS = ["photo-1582407947309-af98d55d4f70"];

function hostOf(url: string): string | null {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
}

/** True for Facebook CDN hosts (fbcdn.net, scontent.*, *.facebook.com). */
export function isFacebookCdnUrl(url: string): boolean {
  const host = hostOf(url);
  if (!host) return false;
  return (
    host === "fbcdn.net" ||
    host.endsWith(".fbcdn.net") ||
    host === "facebook.com" ||
    host.endsWith(".facebook.com")
  );
}

/**
 * Returns a cover URL that is safe to render:
 *  - empty / missing -> branded default
 *  - Facebook CDN -> branded default (these links expire)
 *  - known-dead remote image -> branded default
 *  - known Unsplash stock photo -> local copy in /blog/covers
 *  - anything else (local path, Cloudinary, other https) -> unchanged
 */
export function resolveBlogCover(url: string | null | undefined): string {
  const value = typeof url === "string" ? url.trim() : "";
  if (!value) return BLOG_DEFAULT_COVER;
  if (isFacebookCdnUrl(value)) return BLOG_DEFAULT_COVER;
  if (KNOWN_DEAD_IDS.some((id) => value.includes(id))) return BLOG_DEFAULT_COVER;
  for (const [id, local] of Object.entries(UNSPLASH_TO_LOCAL)) {
    if (value.includes(id)) return local;
  }
  return value;
}
