"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, ExternalLink, LandPlot, Link2 } from "lucide-react";
import { DataCard, SourceBadge } from "@/src/shared/components/data-display";
import { plotProfilePath } from "@/src/features/plot-profile/lib/plot-join";
import { toBanglaDigits } from "@/src/shared/i18n/bangla";
import { dagProfileQuery, mouzaName } from "../lib/mouzas";
import { plotLink } from "../lib/search";
import type { PurbachalPlot } from "../lib/types";

const H3 = "m-0 mb-2 text-[17px] font-bold text-[var(--foreground)]";

export default function PlotDetailCard({ plot }: { plot: PurbachalPlot }) {
  const [copied, setCopied] = useState(false);
  const number = plot.plot ? toBanglaDigits(plot.plot.toUpperCase()) : "উল্লেখ নেই";
  // The schedule often lists a first holder without an area, then those who hold the shares.
  const hasEarlierHolder = plot.owners.some((o) => o.name && !o.katha) && plot.owners.some((o) => o.name && o.katha);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${plotLink(plot)}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch { /* clipboard unavailable */ }
  };

  return (
    <DataCard
      id="purbachal-plot-detail"
      title={`প্লট ${number}`}
      subtitle={<>সেক্টর {toBanglaDigits(plot.sector)}, রোড <span data-bangla-ignore>{plot.road.toUpperCase()}</span></>}
      icon={<LandPlot className="h-5 w-5" />}
      badges={<SourceBadge source="RAJUK" note={`তালিকার পৃষ্ঠা ${toBanglaDigits(plot.page)}`} />}
      actions={
        <button type="button" onClick={copy} className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-300 px-3.5 text-[15px] font-bold hover:bg-white dark:border-slate-700 dark:hover:bg-slate-800">
          <Link2 className="h-4 w-4" aria-hidden /> {copied ? "কপি হয়েছে" : "লিংক কপি"}
        </button>
      }
    >
      <div className="space-y-5">
        <section>
          <h3 className={H3}>তালিকায় যাঁদের নাম</h3>
          {plot.owners.length ? (
            <ul className="m-0 list-none divide-y divide-[var(--border-color)] p-0">
              {plot.owners.map((owner, i) => (
                <li key={i} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 py-2.5">
                  <strong data-bangla-ignore className="text-[17px] leading-7 [overflow-wrap:anywhere]">{owner.name || "নাম উল্লেখ নেই"}</strong>
                  <span className="whitespace-nowrap text-[17px] font-bold leading-7">{owner.katha ? `${toBanglaDigits(owner.katha)} কাঠা` : "–"}</span>
                  <span className="col-span-2 text-[15px] leading-6 text-[var(--muted-foreground)]">দলিল নম্বর: {owner.deed ? toBanglaDigits(owner.deed) : "উল্লেখ নেই"}</span>
                </li>
              ))}
            </ul>
          ) : <p className="m-0 text-[16px] leading-7">তালিকায় কারও নাম নেই। এর মানে প্লটটি খালি, তা নয়।</p>}
          {hasEarlierHolder ? <p className="m-0 mt-1 text-[15px] leading-6 text-[var(--muted-foreground)]">যাঁর পাশে কাঠা লেখা নেই, তিনি আগের মালিক হতে পারেন। ইপিএমএস-এ মিলিয়ে নিন।</p> : null}
        </section>

        <section>
          <h3 className={H3}>আর এস দাগ ও খতিয়ান</h3>
          {plot.dags.length ? plot.dags.map(({ mouza, dags }, i) => (
            <div key={i} className="mb-3 last:mb-0">
              <p className="m-0 mb-1.5 text-[16px]">মৌজা <strong>{mouzaName(mouza)}</strong></p>
              <div className="flex flex-wrap gap-2">
                {dags.map((dag) => {
                  const query = dagProfileQuery(mouza, dag);
                  const label = `দাগ ${toBanglaDigits(dag)}`;
                  return query ? (
                    <Link key={dag} href={plotProfilePath(query)} className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#006a4e]/40 px-3.5 text-[16px] font-bold text-[#006a4e] no-underline hover:bg-[#006a4e]/5 dark:text-emerald-300">
                      {label} <ArrowRight className="h-4 w-4" aria-hidden />
                    </Link>
                  ) : <span key={dag} className="inline-flex min-h-11 items-center rounded-xl border border-[var(--border-color)] px-3.5 text-[16px]">{label}</span>;
                })}
              </div>
            </div>
          )) : <p className="m-0 text-[16px] leading-7">এই প্লটের দাগ নম্বর তালিকায় নেই।</p>}
          {plot.dags.length ? <p className="m-0 mt-2 text-[15px] leading-6 text-[var(--muted-foreground)]">দাগে চাপ দিলে জমির প্রোফাইল খুলবে। সেখানে অধিগ্রহণের আগের মালিকদের খতিয়ান পাবেন, রাজউকের বরাদ্দপ্রাপকের নয়।</p> : null}
        </section>

        <section>
          <h3 className={H3}>সরকারি সাইটে যাচাই</h3>
          <div className="grid gap-2">
            <Official href="https://epms.rajuk.gov.bd/search-plot-info" title="বর্তমান মালিক দেখুন (ইপিএমএস)" />
            <Official href="https://wplrs.rajuk.gov.bd/wplrs/" title="প্লটের রেকর্ড দেখুন (ডব্লিউপিএলআরএস)" />
          </div>
          <p className="m-0 mt-2 text-[15px] leading-6 text-[var(--muted-foreground)]">
            সেখানে দিন: Purbachal New Town, সেক্টর {toBanglaDigits(plot.sector)}, রোড <span data-bangla-ignore>{plot.road.toUpperCase()}</span>, প্লট {number}।
          </p>
        </section>
      </div>
    </DataCard>
  );
}

function Official({ href, title }: { href: string; title: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="flex min-h-12 items-center justify-between gap-3 rounded-xl border border-[var(--border-color)] px-4 text-[16px] font-bold text-[var(--foreground)] no-underline hover:border-[#006a4e]/60">
      {title} <ExternalLink className="h-4 w-4 shrink-0" aria-hidden />
    </a>
  );
}
