"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AlertCircle, FileText, LandPlot, Loader2, Map as MapIcon, Search, User, type LucideIcon } from "lucide-react";
import ToolPageHeader, { ToolPageShell } from "@/src/shared/components/page/ToolPageHeader";
import { SourceBadge } from "@/src/shared/components/data-display";
import { Select } from "@/src/shared/ui/Select";
import { toBanglaDigits } from "@/src/shared/i18n/bangla";
import { loadAllPlots, loadSector, loadSectorIndex } from "../lib/data";
import { PURBACHAL_MOUZAS } from "../lib/mouzas";
import { cleanNumber, plotLink, plotsOnRoad, resolveLink, searchByDag, searchByDeed, searchByName, type NameHit } from "../lib/search";
import type { PurbachalPlot, SearchMode, SectorIndex } from "../lib/types";
import PlotDetailCard from "./PlotDetailCard";
import { PlotList, RoadGrid } from "./PlotResults";

const MODES: { id: SearchMode; label: string; icon: LucideIcon }[] = [
  { id: "plot", label: "প্লট নম্বর", icon: LandPlot },
  { id: "name", label: "নাম", icon: User },
  { id: "dag", label: "আর এস দাগ", icon: MapIcon },
  { id: "deed", label: "দলিল নম্বর", icon: FileText },
];
const LOAD_ERROR = "প্লটের তালিকা লোড করা যায়নি। ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।";
const FIELD = "min-h-12 w-full rounded-xl border border-[var(--border-color)] bg-[var(--card-bg,#fff)] px-4 text-[17px] text-[var(--foreground)] outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[color-mix(in_srgb,var(--primary)_20%,transparent)]";

const asHits = (plots: PurbachalPlot[]): NameHit[] => plots.map((plot) => ({ plot, similar: false }));

/** On phones the result opens below the form, so bring it into view. */
function revealOnSmallScreen(element: HTMLElement | null) {
  if (!window.matchMedia("(max-width: 1023px)").matches) return;
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  requestAnimationFrame(() => element?.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" }));
}

export default function PurbachalPlotWorkspace() {
  const searchParams = useSearchParams();
  const [mode, setMode] = useState<SearchMode>("plot");
  const [index, setIndex] = useState<SectorIndex | null>(null);
  const [sector, setSector] = useState("");
  const [road, setRoad] = useState("");
  const [plotNo, setPlotNo] = useState("");
  const [sectorPlots, setSectorPlots] = useState<PurbachalPlot[] | null>(null);
  const [text, setText] = useState({ name: "", dag: "", deed: "" });
  const [mouza, setMouza] = useState("");
  const [hits, setHits] = useState<NameHit[] | null>(null);
  const [selected, setSelected] = useState<PurbachalPlot | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const detailRef = useRef<HTMLDivElement>(null);
  const resultsRef = useRef<HTMLElement>(null);
  const run = useRef(0);
  const started = useRef(false);

  const openSector = useCallback(async (next: string): Promise<PurbachalPlot[]> => {
    const id = ++run.current;
    setBusy(true); setError(null); setSectorPlots(null);
    try {
      const plots = await loadSector(next);
      if (id === run.current) setSectorPlots(plots);
      return plots;
    } catch {
      if (id === run.current) setError(LOAD_ERROR);
      return [];
    } finally {
      if (id === run.current) setBusy(false);
    }
  }, []);

  const start = useCallback(async () => {
    setBusy(true); setError(null);
    try {
      const idx = await loadSectorIndex();
      const link = resolveLink(idx, {
        sector: searchParams.get("sector") ?? undefined,
        road: searchParams.get("road") ?? undefined,
        plot: searchParams.get("plot") ?? undefined,
      });
      setIndex(idx); setSector(link.sector); setRoad(link.road);
      const plots = await openSector(link.sector);
      if (link.plot) setSelected(plots.find((p) => p.road === link.road && p.plot.toLowerCase() === link.plot) ?? null);
    } catch {
      setError(LOAD_ERROR); setBusy(false);
    }
  }, [openSector, searchParams]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void start();
  }, [start]);

  const choose = useCallback((plot: PurbachalPlot) => {
    setSelected(plot);
    // Shareable address without a server round trip.
    window.history.replaceState(null, "", plotLink(plot));
    revealOnSmallScreen(detailRef.current);
  }, []);

  const roadPlots = useMemo(() => (sectorPlots ? plotsOnRoad(sectorPlots, road, plotNo) : []), [sectorPlots, road, plotNo]);

  const switchMode = (next: SearchMode) => {
    run.current += 1;
    setMode(next); setHits(null); setError(null); setBusy(false); setSelected(null);
    if (next === "plot" && sector && !sectorPlots) void openSector(sector);
  };

  const canSearch = mode === "name" ? text.name.trim().length > 1
    : mode === "dag" ? Boolean(cleanNumber(text.dag) || mouza)
    : Boolean(cleanNumber(text.deed));

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (mode === "plot") {
      const exact = roadPlots.find((p) => p.plot.toLowerCase() === cleanNumber(plotNo));
      if (exact) choose(exact);
      return;
    }
    const id = ++run.current;
    setBusy(true); setError(null); setSelected(null);
    try {
      const all = await loadAllPlots();
      if (id !== run.current) return;
      setHits(mode === "name" ? searchByName(all, text.name)
        : asHits(mode === "dag" ? searchByDag(all, text.dag, mouza === "" ? null : Number(mouza)) : searchByDeed(all, text.deed)));
      revealOnSmallScreen(resultsRef.current);
    } catch {
      if (id === run.current) setError(LOAD_ERROR);
    } finally {
      if (id === run.current) setBusy(false);
    }
  };

  return (
    <ToolPageShell width="max-w-7xl">
      <ToolPageHeader
        eyebrow="রাজউক, পূর্বাচল নতুন শহর"
        title="পূর্বাচল প্লট খুঁজুন"
        description="প্লট নম্বর, নাম, আর এস দাগ বা দলিল নম্বর দিন। তালিকায় কার নাম আছে, কত কাঠা এবং কোন দাগে পড়েছে, এক জায়গায় দেখুন।"
        badges={<SourceBadge source="RAJUK" note="প্লট তালিকা, ১০ এপ্রিল ২০২৫" />}
      />

      <form onSubmit={submit} aria-label="পূর্বাচল প্লট অনুসন্ধান" className="mb-5 rounded-3xl border border-[#006a4e]/15 bg-[var(--card-bg,#fff)] p-4 shadow-sm dark:border-slate-800 sm:p-6">
        <div role="group" aria-label="কী দিয়ে খুঁজবেন" className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {MODES.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" aria-pressed={mode === id} onClick={() => switchMode(id)}
              className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border px-3 text-[16px] font-bold ${mode === id
                ? "border-[#006a4e] bg-[#006a4e] text-white"
                : "border-[var(--border-color)] text-[var(--foreground)] hover:border-[#006a4e]/50"}`}>
              <Icon className="h-4 w-4 shrink-0" aria-hidden /> {label}
            </button>
          ))}
        </div>

        {mode === "plot" ? (
          <div className="grid grid-cols-2 gap-x-3 sm:grid-cols-3 sm:gap-x-4">
            <Select label="সেক্টর" value={sector} loading={!index && !error} disabled={!index}
              onChange={(e) => {
                const next = e.target.value;
                setSector(next); setRoad(index?.[next]?.[0] ?? ""); setPlotNo(""); setSelected(null);
                void openSector(next);
              }}
              options={Object.keys(index ?? {}).map((s) => ({ value: s, label: `সেক্টর ${toBanglaDigits(s)}` }))} />
            <Select label="রোড" value={road} loading={!index && !error} disabled={!index} data-bangla-ignore="true"
              onChange={(e) => { setRoad(e.target.value); setPlotNo(""); setSelected(null); }}
              options={(index?.[sector] ?? []).map((r) => ({ value: r, label: r.toUpperCase() }))} />
            <TextField id="pp-plot" className="col-span-2 sm:col-span-1" label="প্লট নম্বর (না দিলেও চলবে)" value={plotNo} onChange={setPlotNo} placeholder="যেমন ১৪" />
          </div>
        ) : null}
        {mode === "name" ? (
          <TextField id="pp-name" label="মালিক বা বরাদ্দপ্রাপকের নাম" value={text.name} onChange={(name) => setText((t) => ({ ...t, name }))}
            placeholder="যেমন আব্দুল করিম বা Abdul Karim" hint="বাংলা বা ইংরেজি, দুভাবেই লেখা যায়। কাছাকাছি বানানও খোঁজা হয়।" />
        ) : null}
        {mode === "dag" ? (
          <div className="grid gap-x-4 sm:grid-cols-2">
            <Select label="মৌজা" value={mouza} onChange={(e) => setMouza(e.target.value)}
              options={[{ value: "", label: "সব মৌজা" }, ...PURBACHAL_MOUZAS.map((m, i) => ({ value: String(i), label: m.bn }))]} />
            <TextField id="pp-dag" label="আর এস দাগ নম্বর" value={text.dag} onChange={(dag) => setText((t) => ({ ...t, dag }))} placeholder="যেমন ৬০৬" />
          </div>
        ) : null}
        {mode === "deed" ? (
          <TextField id="pp-deed" label="লিজ দলিল নম্বর" value={text.deed} onChange={(deed) => setText((t) => ({ ...t, deed }))} placeholder="যেমন ৫৩০৫" />
        ) : null}

        {mode !== "plot" ? (
          <button type="submit" disabled={busy || !canSearch}
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#006a4e] px-6 text-[17px] font-bold text-white shadow-sm hover:bg-[#00563f] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto">
            {busy ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : <Search className="h-5 w-5" aria-hidden />} খুঁজুন
          </button>
        ) : null}
      </form>

      {error ? (
        <div role="alert" className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl border border-rose-300 bg-rose-50 p-4 text-[16px] font-semibold text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
          <AlertCircle className="h-5 w-5" aria-hidden /> {error}
          {mode === "plot" ? <button type="button" onClick={() => void (index ? openSector(sector) : start())} className="min-h-11 rounded-xl border border-current px-4 font-bold">আবার চেষ্টা করুন</button> : null}
        </div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[1.1fr_1fr] lg:items-start">
        <section ref={resultsRef} aria-label="ফলাফল" aria-busy={busy} className="min-w-0 scroll-mt-24">
          {busy && !error ? <p role="status" className="m-0 flex items-center gap-2 text-[16px] text-[var(--muted-foreground)]"><Loader2 className="h-5 w-5 animate-spin" aria-hidden /> তালিকা আনা হচ্ছে…</p> : null}
          {mode === "plot" && sectorPlots && !busy ? <RoadGrid plots={roadPlots} sector={sector} road={road} filter={plotNo} selectedId={selected?.id} onSelect={choose} /> : null}
          {mode !== "plot" && hits && !busy ? <PlotList key={`${mode}-${run.current}`} hits={hits} selectedId={selected?.id} onSelect={choose} /> : null}
        </section>
        <div ref={detailRef} className="min-w-0 scroll-mt-24 lg:sticky lg:top-24" aria-live="polite">
          {selected ? <PlotDetailCard key={selected.id} plot={selected} /> : null}
        </div>
      </div>

      <aside className="mt-6 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-[16px] leading-7 text-amber-950 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-100">
        <strong>এটি মালিকানার প্রমাণ নয়।</strong> তালিকাটি ১০ এপ্রিল ২০২৫-এর। এর পরের বিক্রি, নামজারি বা বাতিলের তথ্য এতে নেই। টাকা দেওয়ার আগে রাজউকে বর্তমান মালিক যাচাই করুন।
      </aside>
    </ToolPageShell>
  );
}

function TextField({ id, label, value, onChange, placeholder, hint, className = "" }: {
  id: string; label: string; value: string; onChange: (value: string) => void; placeholder: string; hint?: string; className?: string;
}) {
  return (
    <div className={`mb-4 w-full ${className}`}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-bold text-[var(--foreground)]">{label}</label>
      <input id={id} autoComplete="off" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder}
        aria-describedby={hint ? `${id}-hint` : undefined} className={FIELD} />
      {hint ? <p id={`${id}-hint`} className="m-0 mt-1.5 text-[15px] text-[var(--muted-foreground)]">{hint}</p> : null}
    </div>
  );
}
