import { cache } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { sanitizeBlogHtml } from "@/src/features/blog/sanitizeBlogText";
import { queryFirstByEquality } from "@/src/modules/database/serverRead";

export const dynamic = "force-dynamic";

interface PageData {
  title: string;
  slug: string;
  content: string;
}

const SLUG = /^[\p{L}\p{N}\p{M}_-]{1,120}$/u;

/**
 * Published custom page by slug. Works on Cloudflare Workers through the
 * Firestore REST client (the Admin SDK cannot run there, which used to turn
 * every /p/<slug> request into a 500). A lookup failure renders the 404 page
 * instead of an error screen.
 */
const getPage = cache(async (rawSlug: string): Promise<PageData | null> => {
  let slug = rawSlug;
  try {
    slug = decodeURIComponent(rawSlug);
  } catch {
    return null;
  }
  if (!SLUG.test(slug)) return null;
  try {
    const { data } = await queryFirstByEquality("pages", [
      { field: "slug", value: slug },
      { field: "published", value: true },
    ]);
    if (!data || typeof data.title !== "string") return null;
    return { title: data.title, slug, content: typeof data.content === "string" ? data.content : "" };
  } catch (error) {
    console.error("[custom-page] lookup failed", error instanceof Error ? error.message : "unknown");
    return null;
  }
});

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const page = await getPage(slug);
  if (!page) return { title: "পাতা পাওয়া যায়নি | LandBD", robots: { index: false, follow: false } };
  return {
    title: `${page.title} | LandBD`,
    description: `${page.title} — ল্যান্ডবিডি`,
  };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const page = await getPage(slug);
  if (!page) notFound();

  return (
    <main className="mx-auto w-full max-w-3xl px-4 pb-16 pt-6 sm:px-6">
      <nav aria-label="অবস্থান" className="mb-4 text-[15px]">
        <Link href="/" className="font-semibold text-[#006a4e] hover:underline">হোম</Link>
        <span aria-hidden className="mx-2 text-slate-400">/</span>
        <span className="text-slate-600 dark:text-slate-300">{page.title}</span>
      </nav>
      <article className="rounded-3xl border border-[#006a4e]/15 bg-[var(--card-bg,#fff)] p-5 shadow-sm dark:border-slate-800 sm:p-8">
        <h1 className="m-0 text-[28px] font-bold leading-tight text-slate-900 dark:text-white sm:text-[34px]">{page.title}</h1>
        <div className="prose mt-5 max-w-none text-[17px] leading-8 dark:prose-invert" dangerouslySetInnerHTML={{ __html: sanitizeBlogHtml(page.content) }} />
      </article>
    </main>
  );
}
