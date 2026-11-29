"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, Download, FileSearch, Landmark, Link2, Loader2, Map as MapIcon, MapPinned, RotateCcw, Search, Users } from "lucide-react";
import { landRecordsApi } from "@/src/features/land-records/api";
import { exportKhatianPdf } from "@/src/features/land-records/lib/khatian-pdf-export";
import { resolveSurveyKey, type District, type Division, type Mouza, type Survey, type Upazila } from "@/src/features/land-records/types";
import { Select } from "@/src/shared/ui/Select";
import { DataCard, ExpandableTable, KeyValueGrid, SourceBadge, StatusChip, type ChipStatus } from "@/src/shared/components/data-display";
import type { FullKhatianOwner } from "@/src/features/land-records/full-khatian";
import type { RajukPlotFeature } from "@/src/types/rajuk-runtime";
import { fetchDlrmsSide, fetchRajukSide } from "../lib/fetch-profile";
import { MATCH_STATUS_LABELS, normalizeDagKey, normalizeDigitsAndSpace, overallStatus, parsePlotProfileQuery, plotProfilePath, toBanglaDigits, type MatchStatus } from "../lib/plot-join";
import type { DlrmsKhatianMatch, PlotIdentity, PlotProfileResult } from "../lib/types";
import PlotGeometrySnapshot from "./PlotGeometrySnapshot";
import PlotProfileReport from "./PlotProfileReport";

const PlotMap = dynamic(() => import("@/src/shared/components/PlotMap"), {
  ssr: false,
  loading: () => <div className="grid h-[320px] place-items-center rounded-2xl bg-[#e6eee8] text-[15px] text-slate-600 md:h-[440px]"><Loader2 className="h-6 w-6 animate-spin" aria-hidden /><span className="sr-only">ম্যাপ লোড হচ্ছে</span></div>,
});

type Selection = { division: string; district: string; upazila: string; survey: string; mouza: string; dag: string };
const EMPTY: Selection = { division: "", district: "", upazila: "", survey: "", mouza: "", dag: "" };

const opt = (placeholder: string, list: { value: string; label: string }[]) => [{ value: "", label: placeholder }, ...list];

function ownerRelation(o: FullKhatianOwner): string {
  return o.father || o.spouse || o.fatherOrHusband || o.guardian || o.mother || "";
}

function chip(status: MatchStatus | "error"): ChipStatus {
  return status;
}

export default function PlotProfileWorkspace() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [sel, setSel] = useState<Selection>(EMPTY);
  const [divisions, setDivisions] = useState<Division[]>([]);
  const [districts, setDistricts] = useState<District[]>([]);
  const [upazilas, setUpazilas] = useState<Upazila[]>([]);
  const [surveys, setSurveys] = useState<Survey[]>([]);
  const [mouzas, setMouzas] = useState<Mouza[]>([]);
  const [listLoading, setListLoading] = useState<string | null>("divisions");
  const [listError, setListError] = useState<string | null>(null);
  const [phase, setPhase] = useState<"idle" | "loading" | "done">("idle");
  const [result, setResult] = useState<PlotProfileResult | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const reportRef = useRef<HTMLDivElement>(null);
  const runId = useRef(0);
  const deepLinkHandled = useRef(false);

  const load = useCallback(async <T,>(key: string, task: () => Promise<T>): Promise<T | null> => {
    setListLoading(key);
    setListError(null);
    try {
      return await task();
    } catch (error) {
      setListError(error instanceof Error ? error.message : "তালিকা লোড করা যায়নি");
      return null;
    } finally {
      setListLoading((current) => (current === key ? null : current));
    }
  }, []);

  const selectedDistrict = districts.find((d) => d.BBS_CODE === sel.district);
  const selectedUpazila = upazilas.find((u) => u.BBS_CODE === sel.upazila);
  const selectedMouza = mouzas.find((m) => String(m.ID) === sel.mouza);
  const selectedDivision = divisions.find((d) => d.BBS_CODE === sel.division);

  const chooseDivision = useCallback(async (code: string) => {
    setSel({ ...EMPTY, division: code });
    setDistricts([]); setUpazilas([]); setSurveys([]); setMouzas([]);
    if (!code) return [] as District[];
    const list = (await load("districts", () => landRecordsApi.districts(code))) ?? [];
    setDistricts(list);
    return list;
  }, [load]);

  const chooseDistrict = useCallback(async (code: string) => {
    setSel((s) => ({ ...s, district: code, upazila: "", survey: "", mouza: "" }));
    setUpazilas([]); setSurveys([]); setMouzas([]);
    if (!code) return [] as Upazila[];
    const list = (await load("upazilas", () => landRecordsApi.upazilas(code))) ?? [];
    setUpazilas(list);
    return list;
  }, [load]);

  const chooseUpazila = useCallback(async (districtCode: string, code: string) => {
    setSel((s) => ({ ...s, upazila: code, survey: "", mouza: "" }));
    setSurveys([]); setMouzas([]);
    if (!code) return [] as Survey[];
    const list = (await load("surveys", () => landRecordsApi.surveys(districtCode, code))) ?? [];
    setSurveys(list);
    return list;
  }, [load]);

  const chooseSurvey = useCallback(async (district: District | undefined, upazila: Upazila | undefined, surveyId: string) => {
    setSel((s) => ({ ...s, survey: surveyId, mouza: "" }));
    setMouzas([]);
    if (!surveyId || !district || !upazila) return [] as Mouza[];
    const list = (await load("mouzas", () => landRecordsApi.mouzas({
      districtBbsCode: district.BBS_CODE,
      upazilaBbsCode: upazila.BBS_CODE,
      surveyId: Number(surveyId),
      districtName: district.NAME,
      upazilaName: upazila.NAME,
    }))) ?? [];
    setMouzas(list);
    return list;
  }, [load]);

  const runLookup = useCallback(async (input: {
    selection: Selection;
    division?: Division; district?: District; upazila?: Upazila; mouza?: Mouza; surveys: Survey[];
  }) => {
    const { selection, mouza } = input;
    const dag = normalizeDagKey(selection.dag);
    if (!mouza) { setFormError("মৌজা নির্বাচন করুন"); return; }
    if (!dag) { setFormError("সঠিক দাগ নম্বর লিখুন (যেমন ৪৫০)"); return; }
    setFormError(null);
    const surveyKey = resolveSurveyKey(mouza) ?? "";
    const survey = input.surveys.find((s) => String(s.SURVEY_ID) === selection.survey);
    const identity: PlotIdentity = {
      divisionName: input.division?.NAME,
      districtName: input.district?.NAME ?? mouza.DISTRICT_NAME,
      upazilaName: input.upazila?.NAME ?? mouza.UPAZILA_NAME,
      surveyKey,
      surveyLabel: survey?.LOCAL_NAME ? `${survey.LOCAL_NAME} জরিপ` : `${surveyKey} জরিপ`,
      mouzaName: mouza.MOUZA_NAME,
      jl: mouza.JL_NUMBER,
      dag,
    };
    const shareUrl = plotProfilePath({ ...selection, dag });
    const id = ++runId.current;
    setPhase("loading");
    setResult(null);
    if (`${pathname}?${searchParams.toString()}` !== shareUrl) router.replace(shareUrl, { scroll: false });

    const [dlrms, rajuk] = await Promise.allSettled([
      fetchDlrmsSide({
        identity,
        jlNumberId: mouza.ID,
        mouzaId: mouza.MOUZA_ID,
        divisionBbsCode: input.district?.DIVISION_BBS_CODE ?? selection.division,
        districtBbsCode: input.district?.BBS_CODE,
        upazilaBbsCode: input.upazila?.BBS_CODE,
      }),
      fetchRajukSide(identity),
    ]);
    if (id !== runId.current) return;
    setResult({
      identity,
      dlrms: dlrms.status === "fulfilled" ? dlrms.value : { status: "error", error: dlrms.reason instanceof Error ? dlrms.reason.message : "ডিএলআরএমএস সাড়া দেয়নি" },
      rajuk: rajuk.status === "fulfilled" ? rajuk.value : { status: "error", error: rajuk.reason instanceof Error ? rajuk.reason.message : "রাজউক সাড়া দেয়নি" },
      generatedAt: new Date().toISOString(),
      shareUrl,
    });
    setPhase("done");
  }, [pathname, router, searchParams]);

  // Initial load + deep link (?division&district&upazila&survey&mouza&dag), e.g. from the PDF QR code.
  useEffect(() => {
    if (deepLinkHandled.current) return;
    deepLinkHandled.current = true;
    const q = parsePlotProfileQuery(new URLSearchParams(searchParams.toString()));
    void (async () => {
      const divs = (await load("divisions", () => landRecordsApi.divisions())) ?? [];
      setDivisions(divs);
      if (!q.division) return;
      const dists = await chooseDivision(q.division);
      const stale = () => setListError("শেয়ার করা লিংকের কিছু তথ্য এখন পাওয়া যাচ্ছে না — নিচে নিজে নির্বাচন করুন।");
      const district = dists.find((d) => d.BBS_CODE === q.district);
      if (!district) return stale();
      const upas = await chooseDistrict(district.BBS_CODE);
      const upazila = upas.find((u) => u.BBS_CODE === q.upazila);
      if (!upazila) return stale();
      const survs = await chooseUpazila(district.BBS_CODE, upazila.BBS_CODE);
      if (!q.survey) return;
      const mz = await chooseSurvey(district, upazila, q.survey);
      const mouza = mz.find((m) => String(m.ID) === q.mouza);
      if (!mouza) return stale();
      const selection: Selection = { division: q.division, district: district.BBS_CODE, upazila: upazila.BBS_CODE, survey: q.survey, mouza: String(mouza.ID), dag: q.dag ?? "" };
      setSel(selection);
      if (q.dag) await runLookup({ selection, division: divs.find((d) => d.BBS_CODE === q.division), district, upazila, mouza, surveys: survs });
    })();
  }, [chooseDistrict, chooseDivision, chooseSurvey, chooseUpazila, load, runLookup, searchParams]);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    void runLookup({ selection: sel, division: selectedDivision, district: selectedDistrict, upazila: selectedUpazila, mouza: selectedMouza, surveys });
  };

  const reset = () => {
    runId.current += 1;
    setSel((s) => ({ ...s, dag: "" }));
    setResult(null);
    setPhase("idle");
    router.replace("/plot-profile", { scroll: false });
  };

  const downloadPdf = async () => {
    if (!reportRef.current || !result) return;
    setPdfBusy(true); setPdfError(null);
    try {
      const out = await exportKhatianPdf({
        source: reportRef.current,
        fileName: `LandBD-Plot-Profile-JL${result.identity.jl}-Dag${result.identity.dag}`,
        orientation: "portrait",
        delivery: "download",
      });
      if (!out.ok) setPdfError(out.error);
    } catch {
      setPdfError("পিডিএফ তৈরি করা যায়নি। আবার চেষ্টা করুন।");
    } finally {
      setPdfBusy(false);
    }
  };

  const copyLink = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${result.shareUrl}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch { /* clipboard unavailable */ }
  };

  const origin = typeof window === "undefined" ? "https://landbd.pincodeit.com" : window.location.origin;

  return (
    <div className="mx-auto w-full max-w-[1600px] px-3 pb-16 pt-4 sm:px-5 lg:px-8">
      <header className="landbd-hero mb-5 rounded-3xl border border-[#006a4e]/15 bg-gradient-to-br from-[#f2f8f4] to-white px-4 py-5 dark:border-slate-800 dark:from-slate-900 dark:to-slate-950 sm:px-7 sm:py-7">
        <p className="landbd-eyebrow m-0 text-[14px] font-bold text-[#006a4e] dark:text-emerald-300">খতিয়ান + ম্যাপ, এক পাতায়</p>
        <h1 className="m-0 mt-1 text-[28px] font-bold leading-tight text-slate-900 dark:text-white sm:text-[34px]">জমির প্রোফাইল</h1>
        <p className="m-0 mt-2 max-w-3xl text-[16px] leading-7 text-slate-700 dark:text-slate-300">
          মৌজা ও দাগ নম্বর দিন — ডিএলআরএমএস খতিয়ানের মালিক, হিস্যা ও শ্রেণি এবং রাজউক ম্যাপে প্লটের সীমানা পাশাপাশি দেখুন।
        </p>
        <div className="mt-3 flex flex-wrap gap-2"><SourceBadge source="DLRMS" /><SourceBadge source="RAJUK" note="ঢাকা অঞ্চল" /></div>
      </header>

      <form onSubmit={submit} aria-label="জমির প্রোফাইল অনুসন্ধান" className="mb-6 rounded-3xl border border-[#006a4e]/15 bg-[var(--card-bg,#fff)] p-4 shadow-sm dark:border-slate-800 sm:p-6">
        <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2 lg:grid-cols-3">
          <Select label="বিভাগ" value={sel.division} loading={listLoading === "divisions"} onChange={(e) => void chooseDivision(e.target.value)}
            options={opt("বিভাগ বেছে নিন", divisions.map((d) => ({ value: d.BBS_CODE, label: d.NAME })))} />
          <Select label="জেলা" value={sel.district} disabled={!sel.division} loading={listLoading === "districts"} onChange={(e) => void chooseDistrict(e.target.value)}
            options={opt("জেলা বেছে নিন", districts.map((d) => ({ value: d.BBS_CODE, label: d.NAME })))} />
          <Select label="উপজেলা / সার্কেল" value={sel.upazila} disabled={!sel.district} loading={listLoading === "upazilas"} onChange={(e) => void chooseUpazila(sel.district, e.target.value)}
            options={opt("উপজেলা বেছে নিন", upazilas.map((u) => ({ value: u.BBS_CODE, label: u.NAME })))} />
          <Select label="জরিপ" value={sel.survey} disabled={!sel.upazila} loading={listLoading === "surveys"} onChange={(e) => void chooseSurvey(selectedDistrict, selectedUpazila, e.target.value)}
            options={opt("জরিপ বেছে নিন", surveys.map((s) => ({ value: String(s.SURVEY_ID), label: s.LOCAL_NAME })))}
            helperText="রাজউক ম্যাপ আছে আর এস ও বি আর এস/সিটি জরিপে" />
          <Select label="মৌজা (জেএল নং)" value={sel.mouza} disabled={!sel.survey} loading={listLoading === "mouzas"} onChange={(e) => setSel((s) => ({ ...s, mouza: e.target.value }))}
            options={opt("মৌজা বেছে নিন", mouzas.map((m) => ({ value: String(m.ID), label: `${m.MOUZA_NAME} — জেএল ${toBanglaDigits(m.JL_NUMBER)}` })))} />
          <div className="mb-4 w-full">
            <label htmlFor="plot-profile-dag" className="mb-1.5 block text-sm font-bold text-[var(--foreground)]">দাগ নম্বর</label>
            <input id="plot-profile-dag" inputMode="numeric" autoComplete="off" value={sel.dag} disabled={!sel.mouza}
              onChange={(e) => setSel((s) => ({ ...s, dag: e.target.value }))} placeholder="যেমন ৪৫০"
              className="min-h-12 w-full rounded-xl border border-[var(--border-color)] bg-[var(--card-bg,#fff)] px-4 text-[17px] text-[var(--foreground)] outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[color-mix(in_srgb,var(--primary)_20%,transparent)] disabled:opacity-60" />
          </div>
        </div>
        {listError ? <p role="alert" className="m-0 mb-3 flex items-center gap-2 text-[15px] font-semibold text-rose-700 dark:text-rose-300"><AlertCircle className="h-4 w-4" aria-hidden />{listError}</p> : null}
        {formError ? <p role="alert" className="m-0 mb-3 text-[15px] font-semibold text-rose-700 dark:text-rose-300">{formError}</p> : null}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <button type="submit" disabled={phase === "loading" || !sel.mouza || !normalizeDigitsAndSpace(sel.dag)}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#006a4e] px-6 text-[17px] font-bold text-white shadow-sm hover:bg-[#00563f] disabled:cursor-not-allowed disabled:opacity-50">
            {phase === "loading" ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : <Search className="h-5 w-5" aria-hidden />}
            প্রোফাইল দেখুন
          </button>
          {result ? (
            <button type="button" onClick={reset} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-300 px-5 text-[16px] font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-900">
              <RotateCcw className="h-4 w-4" aria-hidden /> নতুন অনুসন্ধান
            </button>
          ) : null}
        </div>
      </form>

      {phase === "idle" ? <EmptyState /> : null}
      {phase === "loading" ? <LoadingState /> : null}
      {phase === "done" && result ? (
        <ResultView result={result} onPdf={downloadPdf} pdfBusy={pdfBusy} pdfError={pdfError} onCopy={copyLink} copied={copied} />
      ) : null}

      {result ? (
        <div aria-hidden className="pointer-events-none fixed left-[-10000px] top-0" data-print-exclude="1">
          <PlotProfileReport ref={reportRef} result={result} origin={origin} />
        </div>
      ) : null}
    </div>
  );
}

function EmptyState() {
  return (
    <section aria-label="কীভাবে কাজ করে" className="grid gap-3 sm:grid-cols-3">
      {[
        { icon: <MapPinned className="h-5 w-5" aria-hidden />, title: "১. মৌজা বেছে নিন", text: "বিভাগ থেকে মৌজা পর্যন্ত নির্বাচন করুন — জেএল নম্বর মৌজার সাথেই আসে।" },
        { icon: <FileSearch className="h-5 w-5" aria-hidden />, title: "২. দাগ নম্বর দিন", text: "বাংলা বা ইংরেজি অঙ্ক — দুটোই চলবে।" },
        { icon: <MapIcon className="h-5 w-5" aria-hidden />, title: "৩. মিলিয়ে দেখুন", text: "খতিয়ানের মালিক-হিস্যা ও ম্যাপের প্লট পাশাপাশি, মিলের অবস্থাসহ।" },
      ].map((s) => (
        <div key={s.title} className="rounded-2xl border border-dashed border-[#006a4e]/25 bg-white/60 p-4 dark:border-slate-700 dark:bg-slate-900/40">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#006a4e]/10 text-[#006a4e] dark:text-emerald-300">{s.icon}</span>
          <h2 className="m-0 mt-2 text-[17px] font-bold">{s.title}</h2>
          <p className="m-0 mt-1 text-[15px] leading-6 text-slate-600 dark:text-slate-300">{s.text}</p>
        </div>
      ))}
    </section>
  );
}

function LoadingState() {
  return (
    <div role="status" aria-live="polite" className="grid gap-4 lg:grid-cols-[1.1fr_1fr]">
      <span className="sr-only">ডিএলআরএমএস ও রাজউক থেকে তথ্য আনা হচ্ছে…</span>
      {[0, 1].map((i) => (
        <div key={i} className="animate-pulse rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="h-5 w-40 rounded bg-slate-200 dark:bg-slate-700" />
          <div className="mt-4 h-[260px] rounded-xl bg-slate-100 dark:bg-slate-800" />
        </div>
      ))}
    </div>
  );
}

function ResultView({ result, onPdf, pdfBusy, pdfError, onCopy, copied }: {
  result: PlotProfileResult; onPdf: () => void; pdfBusy: boolean; pdfError: string | null; onCopy: () => void; copied: boolean;
}) {
  const { identity } = result;
  const dlrmsStatus: MatchStatus | "error" = result.dlrms.status;
  const rajukStatus: MatchStatus | "error" = result.rajuk.status;
  const overall = overallStatus(dlrmsStatus === "error" ? "not_found" : dlrmsStatus, rajukStatus === "error" ? "not_found" : rajukStatus);
  return (
    <div className="space-y-4" aria-live="polite">
      <div className="flex flex-col gap-3 rounded-2xl border border-[#006a4e]/15 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="m-0 text-[14px] font-semibold text-slate-500 dark:text-slate-400">{[identity.upazilaName, identity.districtName].filter(Boolean).join(", ")} · {identity.surveyLabel}</p>
          <p className="m-0 mt-0.5 text-[20px] font-bold leading-snug">
            {identity.mouzaName} · জেএল {toBanglaDigits(identity.jl)} · দাগ {toBanglaDigits(identity.dag)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusChip status={overall} label={`সার্বিক: ${MATCH_STATUS_LABELS[overall]}`} />
          <button type="button" onClick={onCopy} className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-300 px-3.5 text-[15px] font-bold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800">
            <Link2 className="h-4 w-4" aria-hidden /> {copied ? "কপি হয়েছে" : "লিংক কপি"}
          </button>
          <button type="button" onClick={onPdf} disabled={pdfBusy} className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[#006a4e] px-4 text-[15px] font-bold text-white hover:bg-[#00563f] disabled:opacity-60">
            {pdfBusy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Download className="h-4 w-4" aria-hidden />} পিডিএফ
          </button>
        </div>
      </div>
      {pdfError ? <p role="alert" className="m-0 text-[15px] font-semibold text-rose-700">{pdfError}</p> : null}

      <div className="grid gap-4 xl:grid-cols-[1fr_1fr] xl:items-start">
        <RajukCard result={result} />
        <div className="space-y-4">
          <DlrmsCards result={result} />
        </div>
      </div>
      <JoinExplanation result={result} />
    </div>
  );
}

function RajukCard({ result }: { result: PlotProfileResult }) {
  const side = result.rajuk;
  if (side.status === "error") {
    return (
      <DataCard id="plot-profile-rajuk" title="রাজউক ম্যাপে প্লট" icon={<MapIcon className="h-5 w-5" />} badges={<SourceBadge source="RAJUK" />} status={<StatusChip status="error" size="sm" />}>
        <ErrorBody message={side.error} />
      </DataCard>
    );
  }
  const selected = side.join.selected;
  const feature = selected?.feature as RajukPlotFeature | undefined;
  const others = side.join.candidates.map((c) => c.feature as RajukPlotFeature);
  return (
    <DataCard
      id="plot-profile-rajuk"
      title="রাজউক ম্যাপে প্লট"
      subtitle={selected ? `${selected.kind.toUpperCase()} প্লট ${toBanglaDigits(selected.plot)} — ${selected.mouza}, JL ${selected.jl}` : "এই দাগের প্লট রাজউক ম্যাপে মেলেনি"}
      icon={<MapIcon className="h-5 w-5" />}
      badges={<SourceBadge source="RAJUK" note={selected ? `${selected.kind.toUpperCase()} স্তর` : undefined} />}
      status={<StatusChip status={chip(side.status)} size="sm" />}
    >
      {feature ? (
        <div className="space-y-4">
          <PlotMap feature={feature} features={others} />
          <KeyValueGrid items={[
            { label: "প্লট নম্বর", value: `${selected!.kind.toUpperCase()}-${toBanglaDigits(selected!.plot)}` },
            { label: "জেএল", value: toBanglaDigits(selected!.jl) },
            { label: "মৌজা (রাজউক)", value: selected!.mouza },
            { label: "ম্যাপের ক্ষেত্রফল", value: selected!.areaAcre ? `${toBanglaDigits(selected!.areaAcre.toFixed(4))} একর` : "—", hint: selected!.areaAcre ? `${toBanglaDigits((selected!.areaAcre * 100).toFixed(2))} শতাংশ · জিআইএস থেকে, আইনি পরিমাণ নয়` : undefined },
            { label: "থানা/উপজেলা (রাজউক)", value: selected!.admin },
            { label: "সম্ভাব্য প্লট", value: `${toBanglaDigits(side.join.candidates.length)}টি` },
          ]} />
          <details className="rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700">
            <summary className="cursor-pointer text-[15px] font-bold">প্লটের রেখাচিত্র (পিডিএফে যা যাবে)</summary>
            <div className="mt-2 max-w-md"><PlotGeometrySnapshot rings={feature.geometry.rings} neighbours={others.filter((f) => f !== feature).map((f) => f.geometry.rings)} label={`${selected!.kind.toUpperCase()}-${selected!.plot}`} /></div>
          </details>
        </div>
      ) : (
        <EmptyBody text={side.join.reasons.join(" · ") || "রাজউক ম্যাপে প্লট পাওয়া যায়নি"} hint="রাজউক জিআইএস শুধু ঢাকা মহানগর ও আশপাশের (DAP এলাকা) আর এস/এমএস প্লট দেখায়।" />
      )}
    </DataCard>
  );
}

function DlrmsCards({ result }: { result: PlotProfileResult }) {
  const side = result.dlrms;
  if (side.status === "error") {
    return (
      <DataCard id="plot-profile-dlrms" title="খতিয়ানের তথ্য" icon={<Landmark className="h-5 w-5" />} badges={<SourceBadge source="DLRMS" />} status={<StatusChip status="error" size="sm" />}>
        <ErrorBody message={side.error} />
      </DataCard>
    );
  }
  if (!side.khatians.length) {
    return (
      <DataCard id="plot-profile-dlrms" title="খতিয়ানের তথ্য" icon={<Landmark className="h-5 w-5" />} badges={<SourceBadge source="DLRMS" />} status={<StatusChip status="not_found" size="sm" />}>
        <EmptyBody text={`দাগ ${toBanglaDigits(result.identity.dag)} কোনো খতিয়ানে পাওয়া যায়নি`} hint="জরিপ ঠিক আছে কি না দেখুন — একই জমির দাগ নম্বর সিএস, আর এস ও বি আর এস জরিপে আলাদা।" />
      </DataCard>
    );
  }
  return (
    <>
      {side.note ? <p className="m-0 text-[14px] text-slate-600 dark:text-slate-300">{side.note}</p> : null}
      {side.khatians.map((k) => <KhatianCard key={k.khatianId} k={k} dag={result.identity.dag} />)}
    </>
  );
}

function KhatianCard({ k, dag }: { k: DlrmsKhatianMatch; dag: string }) {
  return (
    <DataCard
      id={`plot-profile-dlrms-${k.khatianId}`}
      title={`খতিয়ান নং ${toBanglaDigits(k.khatianNo)}`}
      subtitle={`${toBanglaDigits(k.owners.length)} জন মালিক`}
      icon={<Landmark className="h-5 w-5" />}
      badges={<SourceBadge source="DLRMS" note="পাবলিক রেকর্ড" />}
      status={<StatusChip status={k.dagConfirmed ? "matched" : "partial"} size="sm" label={k.dagConfirmed ? "দাগ মিলেছে" : "দাগ যাচাই বাকি"} />}
    >
      <div className="space-y-4">
        <KeyValueGrid items={[
          { label: "দাগ নম্বর", value: toBanglaDigits(k.dag?.dagNo ?? dag) },
          { label: "জমির শ্রেণি", value: k.dag?.landType || k.dag?.agriculturalType, hint: k.dag?.landType || k.dag?.agriculturalType ? undefined : "পাবলিক ডেটায় নেই" },
          { label: "দাগের মোট জমি", value: k.dag?.totalAreaRaw ? `${toBanglaDigits(k.dag.totalAreaRaw)} একর` : undefined },
          { label: "দাগে এই খতিয়ানের অংশ", value: k.dag?.khatianAreaRaw ? `${toBanglaDigits(k.dag.khatianAreaRaw)} একর` : undefined },
          { label: "খতিয়ানের মোট জমি", value: k.totalLandRaw ? `${toBanglaDigits(k.totalLandRaw)} একর` : undefined },
          { label: "খতিয়ানের দাগসমূহ", value: k.full?.dags.length ? toBanglaDigits(k.full.dags.map((d) => d.dagNo).join(", ")) : undefined },
        ]} />
        <div>
          <h3 className="m-0 mb-2 mt-1 flex items-center gap-1.5 border-t border-slate-100 pt-3 text-[16px] font-bold dark:border-slate-800"><Users className="h-4 w-4" aria-hidden /> মালিক ও হিস্যা</h3>
          <ExpandableTable
            caption={`খতিয়ান ${k.khatianNo}-এর মালিক`}
            rows={k.owners}
            rowKey={(o, i) => `${o.name}-${i}`}
            initialRows={5}
            emptyText="মালিকের তথ্য সরকারি পাবলিক ডেটায় নেই"
            columns={[
              { key: "name", header: "মালিকের নাম", cell: (o) => o.name },
              { key: "relation", header: "পিতা/স্বামী", cell: (o) => ownerRelation(o) || "—" },
              { key: "share", header: "হিস্যা", align: "right", cell: (o) => (o.shareRaw ? toBanglaDigits(o.shareRaw) : "—") },
            ]}
          />
        </div>
        {k.error ? <p className="m-0 text-[14px] text-amber-800 dark:text-amber-200">পূর্ণ খতিয়ান লোড হয়নি — সংক্ষিপ্ত সূচি দেখানো হচ্ছে।</p> : null}
      </div>
    </DataCard>
  );
}

function JoinExplanation({ result }: { result: PlotProfileResult }) {
  const rajuk = result.rajuk.status === "error" ? null : result.rajuk;
  const top = rajuk?.join.selected;
  const yes = (v: boolean | null | undefined) => (v ? "✓ মিলেছে" : v === null || v === undefined ? "— প্রযোজ্য নয়" : "✗ মেলেনি");
  return (
    <DataCard title="কীভাবে মেলানো হলো" icon={<FileSearch className="h-5 w-5" />} badges={<SourceBadge source="LANDBD" note="মৌজা + জেএল + দাগ" />}>
      <div className="grid gap-4 md:grid-cols-2">
        <KeyValueGrid columns={2} items={[
          { label: "দাগ নম্বর", value: top ? yes(top.checks.dag) : "—" },
          { label: "জেএল নম্বর", value: top ? yes(top.checks.jl) : "—" },
          { label: "মৌজার নাম (বাংলা ↔ ইংরেজি)", value: top ? yes(top.checks.mouza) : "—" },
          { label: "জরিপ স্তর", value: top ? yes(top.checks.layer) : "—" },
        ]} />
        <ul className="m-0 list-disc space-y-1 pl-5 text-[15px] leading-6 text-slate-700 dark:text-slate-300">
          {(rajuk?.join.reasons ?? []).map((r) => <li key={r}>{r}</li>)}
          <li>রাজউক ও ডিএলআরএমএসের মধ্যে কোনো সাধারণ আইডি নেই; তাই বাংলা/ইংরেজি অঙ্ক ও ফাঁকা জায়গা স্বাভাবিক করে মৌজা + জেএল + দাগ দিয়ে মেলানো হয়।</li>
          <li>ম্যাপের ক্ষেত্রফল জিআইএস থেকে; খতিয়ানের পরিমাণ সরকারি রেকর্ড থেকে — দুটো আলাদা হতে পারে।</li>
        </ul>
      </div>
    </DataCard>
  );
}

function ErrorBody({ message }: { message: string }) {
  return (
    <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-[15px] leading-6 text-rose-900 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-100">
      <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
      <div><p className="m-0 font-bold">তথ্য আনা যায়নি</p><p className="m-0">{message}</p><p className="m-0 mt-1 text-[14px]">কিছুক্ষণ পর আবার “প্রোফাইল দেখুন” চাপুন।</p></div>
    </div>
  );
}

function EmptyBody({ text, hint }: { text: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 p-4 text-center dark:border-slate-700">
      <p className="m-0 text-[16px] font-bold text-slate-800 dark:text-slate-100">{text}</p>
      {hint ? <p className="m-0 mt-1 text-[14px] leading-6 text-slate-600 dark:text-slate-300">{hint}</p> : null}
    </div>
  );
}
