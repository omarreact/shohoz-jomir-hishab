import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import BlogPostClient from "./BlogPostClient";
import { getStaticBlogBySlug } from "@/src/features/blog/content/static-posts";
import { queryFirstByEquality, readDocument } from "@/src/modules/database/serverRead";

type Params = { category: string; slug: string };

function decodeParam(raw: string): string {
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

type Lookup = { state: "found"; title?: string; excerpt?: string } | { state: "missing" } | { state: "unknown" };

/** Server-side existence check so a missing post is a real 404, not a 200 "not found" screen. */
const lookupPost = cache(async (key: string): Promise<Lookup> => {
  if (!key || !SAFE_KEY.test(key)) return { state: "missing" };
  const fixed = getStaticBlogBySlug(key);
  if (fixed) return { state: "found", title: fixed.title, excerpt: fixed.excerpt };
  try {
    const byId = await readDocument("blogs", key);
    if (byId.status === "unavailable") return { state: "unknown" };
    // Unpublished drafts still render the client page, which only shows them to staff.
    if (byId.data) return { state: "found", title: String(byId.data.title ?? "") || undefined, excerpt: String(byId.data.excerpt ?? "") || undefined };
    const bySlug = await queryFirstByEquality("blogs", [{ field: "slug", value: key }]);
    if (bySlug.data) return { state: "found", title: String(bySlug.data.title ?? "") || undefined, excerpt: String(bySlug.data.excerpt ?? "") || undefined };
    return { state: "missing" };
  } catch {
    // Store unreachable: let the client page try instead of claiming the post is gone.
    return { state: "unknown" };
  }
});

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  const post = await lookupPost(decodeParam(slug));
  if (post.state === "missing") return { title: "পোস্ট পাওয়া যায়নি | LandBD", robots: { index: false, follow: false } };
  if (post.state === "found" && post.title) {
    return { title: `${post.title} | LandBD ব্লগ`, ...(post.excerpt ? { description: post.excerpt.slice(0, 200) } : {}) };
  }
  return {};
}

export default async function BlogPostPage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const post = await lookupPost(decodeParam(slug));
  if (post.state === "missing") notFound();
  return <BlogPostClient />;
}
