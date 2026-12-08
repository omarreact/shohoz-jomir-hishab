import { getStaticBlogBySlug } from "@/src/features/blog/content/static-posts";
import { queryFirstByEquality, readDocument } from "@/src/modules/database/serverRead";

export type BlogPostLookup =
  | { state: "found"; title?: string; excerpt?: string }
  | { state: "missing" }
  | { state: "unknown" };

/** Decode a route param (possibly double-encoded) into a lookup key. */
export function decodeBlogParam(raw: string): string {
  let out = raw;
  for (let i = 0; i < 3; i++) {
    try {
      const next = decodeURIComponent(out);
      if (next === out) break;
      out = next;
    } catch {
      break;
    }
  }
  return out.trim().slice(0, 200);
}

// Firestore document ids and generated slugs: no path separators or control characters.
const SAFE_KEY = /^[^/\\\u0000-\u001f]{1,200}$/;

/** `/blog/<category>/<slug>` (optional trailing slash) → raw slug, else null. */
export function blogPostSlugFromPath(pathname: string): string | null {
  const m = /^\/blog\/[^/]+\/([^/]+)\/?$/.exec(pathname);
  return m ? m[1] : null;
}

const FOUND_TTL_MS = 5 * 60 * 1000;
const MISSING_TTL_MS = 60 * 1000;
const MAX_ENTRIES = 500;
const cache = new Map<string, { value: BlogPostLookup; expiresAt: number }>();

async function lookupUncached(key: string): Promise<BlogPostLookup> {
  if (!key || !SAFE_KEY.test(key)) return { state: "missing" };
  const fixed = getStaticBlogBySlug(key);
  if (fixed) return { state: "found", title: fixed.title, excerpt: fixed.excerpt };
  try {
    const byId = await readDocument("blogs", key);
    if (byId.status === "unavailable") return { state: "unknown" };
    // Unpublished drafts still render the client page, which only shows them to staff.
    if (byId.data) return { state: "found", title: String(byId.data.title ?? "") || undefined, excerpt: String(byId.data.excerpt ?? "") || undefined };
    const bySlug = await queryFirstByEquality("blogs", [{ field: "slug", value: key }]);
    if (bySlug.status === "unavailable") return { state: "unknown" };
    if (bySlug.data) return { state: "found", title: String(bySlug.data.title ?? "") || undefined, excerpt: String(bySlug.data.excerpt ?? "") || undefined };
    return { state: "missing" };
  } catch {
    // Store unreachable: let the client page try instead of claiming the post is gone.
    return { state: "unknown" };
  }
}

/**
 * Server-side existence check for a blog post (static posts, then Firestore by
 * id, then by slug). Results are cached per isolate so the proxy's 404 check
 * and the page's metadata share one Firestore read. "unknown" is never cached.
 */
export async function lookupBlogPost(key: string): Promise<BlogPostLookup> {
  const now = Date.now();
  const hit = cache.get(key);
  if (hit && hit.expiresAt > now) return hit.value;
  const value = await lookupUncached(key);
  if (value.state !== "unknown") {
    if (cache.size >= MAX_ENTRIES) cache.clear();
    cache.set(key, { value, expiresAt: now + (value.state === "found" ? FOUND_TTL_MS : MISSING_TTL_MS) });
  }
  return value;
}

export function __resetBlogPostLookupCache(): void {
  cache.clear();
}
