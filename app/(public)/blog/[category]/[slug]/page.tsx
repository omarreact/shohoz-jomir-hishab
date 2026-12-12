import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import BlogPostClient from "./BlogPostClient";
import { decodeBlogParam as decodeParam, lookupBlogPost } from "@/src/features/blog/server/blogPostLookup";

type Params = { category: string; slug: string };

/** Server-side existence check so a missing post is a real 404, not a 200 "not found" screen. */
const lookupPost = cache(lookupBlogPost);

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
