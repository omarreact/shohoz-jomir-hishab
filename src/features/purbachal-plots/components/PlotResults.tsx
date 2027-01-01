"use client";

import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { toBanglaDigits } from "@/src/shared/i18n/bangla";
import type { NameHit } from "../lib/search";
import type { PurbachalPlot } from "../lib/types";

const PAGE = 30;

/** Areas are printed per share; "+" tells the reader there is more than one. */
function areaLabel(plot: PurbachalPlot): string {
  const shares = plot.owners.filter((o) => o.katha);
  return shares.length ? `${toBanglaDigits(shares[0].katha)}${shares.length > 1 ? "+" : ""} কাঠা` : "–";
}

const ring = (on: boolean) => on
  ? "border-[#006a4e] bg-[#006a4e] text-white"
  : "border-[var(--border-color)] bg-[var(--card-bg,#fff)] text-[var(--foreground)] hover:border-[#006a4e]/60";

export function RoadGrid({ plots, sector, road, filter, selectedId, onSelect }: {
  plots: PurbachalPlot[]; sector: string; road: string; filter: string; selectedId?: string; onSelect: (plot: PurbachalPlot) => void;
}) {
  const place = <>সেক্টর {toBanglaDigits(sector)}, রোড <span data-bangla-ignore>{road.toUpperCase()}</span></>;
  return (
    <>
      <h2 className="m-0 mb-3 text-[20px] font-bold text-[var(--foreground)]">
        {plots.length ? <>{place}: {toBanglaDigits(plots.length)}টি প্লট</> : <>{place}-এ “{toBanglaDigits(filter)}” নম্বরের প্লট তালিকায় নেই</>}
      </h2>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(76px,1fr))] gap-2">
        {plots.map((plot, i) => (
          <button key={`${plot.id}-${i}`} type="button" aria-pressed={plot.id === selectedId} onClick={() => onSelect(plot)}
            className={`grid min-h-16 place-content-center rounded-xl border-2 px-1 text-center ${ring(plot.id === selectedId)}`}>
            <strong className="text-[19px] leading-6">{plot.plot ? toBanglaDigits(plot.plot.toUpperCase()) : "?"}</strong>
            <span className="text-[14px] leading-5 opacity-80">{areaLabel(plot)}</span>
          </button>
        ))}
      </div>
    </>
  );
}

export function PlotList({ hits, selectedId, onSelect }: { hits: NameHit[]; selectedId?: string; onSelect: (plot: PurbachalPlot) => void }) {
  const [limit, setLimit] = useState(PAGE);
  if (!hits.length) {
    return (
      <div className="rounded-2xl border border-dashed border-[#006a4e]/30 p-5">
        <h2 className="m-0 text-[19px] font-bold text-[var(--foreground)]">কোনো প্লট মেলেনি</h2>
        <p className="m-0 mt-1 text-[16px] leading-7 text-[var(--muted-foreground)]">কম শব্দ দিয়ে বা অন্য বানানে আবার খুঁজুন। তালিকার বেশির ভাগ নাম ইংরেজি অক্ষরে লেখা।</p>
      </div>
    );
  }
  return (
    <>
      <h2 className="m-0 mb-3 text-[20px] font-bold text-[var(--foreground)]">{toBanglaDigits(hits.length)}টি প্লট পাওয়া গেছে</h2>
      <ul className="m-0 grid list-none gap-2 p-0">
        {hits.slice(0, limit).map(({ plot, similar, name }, i) => {
          const names = [...new Set([name, ...plot.owners.map((o) => o.name)])].filter(Boolean);
          const on = plot.id === selectedId;
          return (
            <li key={`${plot.id}-${i}`}>
              <button type="button" aria-pressed={on} onClick={() => onSelect(plot)} className={`flex w-full items-center gap-3 rounded-xl border-2 px-4 py-3 text-left ${ring(on)}`}>
                <span className="min-w-0 flex-1">
                  <strong className="block text-[17px] leading-7">
                    সেক্টর {toBanglaDigits(plot.sector)}, রোড <span data-bangla-ignore>{plot.road.toUpperCase()}</span>, প্লট {plot.plot ? toBanglaDigits(plot.plot.toUpperCase()) : "উল্লেখ নেই"}
                  </strong>
                  <span data-bangla-ignore className="line-clamp-2 text-[15px] leading-6 opacity-80 [overflow-wrap:anywhere]">{names.join("; ") || "নাম উল্লেখ নেই"}</span>
                  {similar ? <span className={`mt-1 inline-block rounded-full px-2.5 text-[14px] font-bold leading-6 ${on ? "bg-white/20" : "bg-[var(--paddy-gold-soft)] text-[#7A4E0E]"}`}>কাছাকাছি বানান</span> : null}
                </span>
                <ChevronRight className="h-5 w-5 shrink-0" aria-hidden />
              </button>
            </li>
          );
        })}
      </ul>
      {hits.length > limit ? (
        <button type="button" onClick={() => setLimit((n) => n + PAGE)} className="mt-3 min-h-12 w-full rounded-xl border-2 border-[#006a4e] text-[16px] font-bold text-[#006a4e] dark:text-emerald-300">
          আরও দেখুন
        </button>
      ) : null}
    </>
  );
}
