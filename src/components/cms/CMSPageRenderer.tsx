import Link from "next/link";
import { notFound } from "next/navigation";
import type { CmsSlug } from "@/src/lib/cms-store";
import { getCmsPage } from "@/src/lib/cms-store";
import { translateUiText } from "@/src/shared/i18n/bangla";
import { FEATURE_ROUTES } from "@/src/shared/config/feature-routes";

const RELATED: Partial<Record<CmsSlug, Array<{ href: string; label: string }>>> = {
  about: [{ href: FEATURE_ROUTES.allServices, label: "সকল সেবা" }, { href: FEATURE_ROUTES.contact, label: "যোগাযোগ" }],
  faq: [{ href: FEATURE_ROUTES.allServices, label: "সকল সেবা" }, { href: FEATURE_ROUTES.contact, label: "আরও প্রশ্ন? যোগাযোগ করুন" }],
  privacy: [{ href: FEATURE_ROUTES.terms, label: "শর্তাবলি" }, { href: FEATURE_ROUTES.contact, label: "যোগাযোগ" }],
  terms: [{ href: FEATURE_ROUTES.privacy, label: "গোপনীয়তা নীতি" }, { href: FEATURE_ROUTES.contact, label: "যোগাযোগ" }],
};

/**
 * Information pages (about, FAQ, privacy, terms, API docs) on the phase-3
 * design. CMS text is localised on the server (brand name, acronyms, digits)
 * so the client-side Bangla enforcer has nothing left to rewrite — rewriting
 * server HTML before hydration was a source of React #418 errors.
 */
export default async function CMSPageRenderer({ slug }: { slug: CmsSlug }) {
  const page = await getCmsPage(slug);
  if (!page.published) notFound();
  const t = (value: string) => translateUiText(value);
  const isFaq = slug === "faq";
  const related = RELATED[slug] ?? [];

  return (
    <main lang="bn" className="mx-auto w-full max-w-4xl px-3 pb-16 pt-4 sm:px-6">
      <header className="landbd-hero mb-5 rounded-3xl border border-[#006a4e]/15 bg-gradient-to-br from-[#f2f8f4] to-white px-4 py-5 dark:border-slate-800 dark:from-slate-900 dark:to-slate-950 sm:px-7 sm:py-7">
        <p className="m-0 text-[14px] font-bold text-[#006a4e] dark:text-emerald-300">ল্যান্ডবিডি · তথ্য কেন্দ্র</p>
        <h1 className="m-0 mt-1 text-[28px] font-bold leading-tight text-slate-900 dark:text-white sm:text-[34px]">{t(page.title)}</h1>
        {page.description ? <p className="m-0 mt-2 max-w-3xl text-[16px] leading-7 text-slate-700 dark:text-slate-300">{t(page.description)}</p> : null}
      </header>

      {page.sections.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-[#006a4e]/25 bg-white/60 p-5 text-[16px] text-slate-600 dark:bg-slate-900/40 dark:text-slate-300">
          এই পাতার বিস্তারিত তথ্য শিগগিরই যোগ করা হবে।
        </p>
      ) : isFaq ? (
        <div className="space-y-3">
          {page.sections.map((s, i) => (
            <details key={i} className="group rounded-2xl border border-[#006a4e]/15 bg-[var(--card-bg,#fff)] shadow-sm open:shadow-md dark:border-slate-800" open={i === 0}>
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-[17px] font-bold text-slate-900 dark:text-white sm:px-5">
                <span>{t(s.heading)}</span>
                <span aria-hidden className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#006a4e]/10 text-[#006a4e] transition group-open:rotate-45">+</span>
              </summary>
              <p className="m-0 whitespace-pre-line border-t border-[#006a4e]/10 px-4 py-4 text-[16px] leading-8 text-slate-700 dark:border-slate-800 dark:text-slate-300 sm:px-5">{t(s.body)}</p>
            </details>
          ))}
        </div>
      ) : (
        <article className="rounded-3xl border border-[#006a4e]/15 bg-[var(--card-bg,#fff)] px-4 py-2 shadow-sm dark:border-slate-800 sm:px-7">
          {page.sections.map((s, i) => (
            <section key={i} className="border-b border-[#006a4e]/10 py-5 last:border-b-0 dark:border-slate-800">
              <h2 className="m-0 text-[20px] font-bold text-slate-900 dark:text-white">{t(s.heading)}</h2>
              <p className="m-0 mt-2 whitespace-pre-line text-[16px] leading-8 text-slate-700 dark:text-slate-300">{t(s.body)}</p>
            </section>
          ))}
        </article>
      )}

      {related.length ? (
        <nav aria-label="সংশ্লিষ্ট পাতা" className="mt-6 flex flex-wrap gap-2">
          {related.map((r) => (
            <Link key={r.href} href={r.href} className="inline-flex min-h-11 items-center rounded-xl border border-[#006a4e]/20 bg-white px-4 text-[15px] font-semibold text-[#006a4e] no-underline hover:bg-[#f2f8f4] dark:border-slate-700 dark:bg-slate-900 dark:text-emerald-300">
              {r.label} →
            </Link>
          ))}
        </nav>
      ) : null}
    </main>
  );
}
