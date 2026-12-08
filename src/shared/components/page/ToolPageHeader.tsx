import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { FEATURE_ROUTES } from "@/src/shared/config/feature-routes";

export type ToolStep = { title: string; text: string; icon?: ReactNode };

/**
 * Task-first page header shared by LandBD tool pages (phase 3 of the
 * Bangla-first redesign). Same visual language as /plot-profile: soft green
 * card, eyebrow, one H1, one sentence of guidance, optional provenance badges.
 * Replaces the old split "MobilePageIntro + desktop HeroBanner" pair, so each
 * page renders exactly one H1 on every viewport.
 */
export default function ToolPageHeader({
  eyebrow,
  title,
  description,
  badges,
  backHref = FEATURE_ROUTES.allServices,
  backLabel = "সব সেবা",
  aside,
}: {
  eyebrow: string;
  title: ReactNode;
  description: ReactNode;
  badges?: ReactNode;
  backHref?: string | null;
  backLabel?: string;
  aside?: ReactNode;
}) {
  return (
    <header className="landbd-hero mb-5 rounded-3xl border border-[#006a4e]/15 bg-gradient-to-br from-[#f2f8f4] to-white px-4 py-5 dark:border-slate-800 dark:from-slate-900 dark:to-slate-950 sm:px-7 sm:py-7">
      {backHref ? (
        <Link
          href={backHref}
          className="mb-3 inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#006a4e]/15 bg-white/80 px-3 text-[15px] font-semibold text-slate-700 no-underline hover:border-[#006a4e]/40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 md:hidden"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden /> {backLabel}
        </Link>
      ) : null}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <p className="landbd-eyebrow m-0 text-[14px] font-bold text-[#006a4e] dark:text-emerald-300">{eyebrow}</p>
          <h1 className="m-0 mt-1 text-[28px] font-bold leading-tight text-slate-900 dark:text-white sm:text-[34px]">{title}</h1>
          <p className="m-0 mt-2 max-w-3xl text-[16px] leading-7 text-slate-700 dark:text-slate-300">{description}</p>
          {badges ? <div className="mt-3 flex flex-wrap gap-2">{badges}</div> : null}
        </div>
        {aside ? <div className="shrink-0">{aside}</div> : null}
      </div>
    </header>
  );
}

/** "How it works" strip shown before the first result (empty state). */
export function ToolSteps({ steps, label = "কীভাবে কাজ করে" }: { steps: ToolStep[]; label?: string }) {
  return (
    <section aria-label={label} className="grid gap-3 sm:grid-cols-3">
      {steps.map((s) => (
        <div key={s.title} className="rounded-2xl border border-dashed border-[#006a4e]/25 bg-white/60 p-4 dark:border-slate-700 dark:bg-slate-900/40">
          {s.icon ? <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#006a4e]/10 text-[#006a4e] dark:text-emerald-300">{s.icon}</span> : null}
          <h2 className="m-0 mt-2 text-[17px] font-bold">{s.title}</h2>
          <p className="m-0 mt-1 text-[15px] leading-6 text-slate-600 dark:text-slate-300">{s.text}</p>
        </div>
      ))}
    </section>
  );
}

/** Standard page shell width/padding used by every redesigned tool page. */
export function ToolPageShell({ children, width = "max-w-6xl" }: { children: ReactNode; width?: string }) {
  return <div className={`mx-auto w-full ${width} px-3 pb-16 pt-4 sm:px-5 lg:px-8`}>{children}</div>;
}
