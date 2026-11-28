"use client";

import { forwardRef, useEffect, useState } from "react";
import type { RajukPlotFeature } from "@/src/types/rajuk-runtime";
import { MATCH_STATUS_LABELS, overallStatus, toBanglaDigits, type MatchStatus } from "../lib/plot-join";
import type { PlotProfileResult } from "../lib/types";
import PlotGeometrySnapshot from "./PlotGeometrySnapshot";

function useQrDataUrl(text: string): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    import("bwip-js/browser")
      .then((mod) => {
        const bwip = mod.default ?? mod;
        // Raster PNG (not SVG): html2canvas mis-scales bwip's SVG path output.
        const canvas = document.createElement("canvas");
        const options = { bcid: "qrcode", text, scale: 4, eclevel: "M", paddingwidth: 2, paddingheight: 2, backgroundcolor: "FFFFFF" };
        bwip.toCanvas(canvas, options);
        if (alive) setUrl(canvas.toDataURL("image/png"));
      })
      .catch(() => {
        if (alive) setUrl(null);
      });
    return () => {
      alive = false;
    };
  }, [text]);
  return url;
}

const STATUS_COLOR: Record<MatchStatus, string> = { matched: "#0b7a45", partial: "#a16207", not_found: "#b42335" };

const cell = "border border-[#cfded2] px-2 py-1.5 align-top text-[13px] leading-5";
const head = `${cell} bg-[#e8f3ec] font-bold text-[#173b29]`;

/**
 * A4-ready plot profile report. Rendered off-screen and rasterised by the
 * existing exportKhatianPdf() pipeline, which adds the LandBD PDF chrome.
 * Fonts follow the Kalpurush (Bangla) / Josefin (Latin) policy via inheritance.
 */
const PlotProfileReport = forwardRef<HTMLDivElement, { result: PlotProfileResult; origin: string }>(function PlotProfileReport({ result, origin }, ref) {
  const { identity } = result;
  const shareUrl = `${origin}${result.shareUrl}`;
  const qr = useQrDataUrl(shareUrl);
  const rajuk = result.rajuk.status === "error" ? null : result.rajuk;
  const dlrms = result.dlrms.status === "error" ? null : result.dlrms;
  const rajukStatus: MatchStatus = rajuk ? rajuk.status : "not_found";
  const dlrmsStatus: MatchStatus = dlrms ? dlrms.status : "not_found";
  const overall = overallStatus(dlrmsStatus, rajukStatus);
  const selected = rajuk?.join.selected ?? null;
  const neighbours = (rajuk?.join.candidates ?? []).filter((c) => c !== selected).map((c) => (c.feature as RajukPlotFeature).geometry.rings);
  const acre = selected?.areaAcre ?? null;

  return (
    <div ref={ref} id="plot-profile-report" className="w-[794px] bg-white p-6 text-[#13261b]" style={{ fontFamily: "var(--font-ui)" }}>
      <div data-pdf-surface="top-green" className="h-1.5 w-full bg-[#006a45]" />
      <header className="flex items-start justify-between gap-4 border-b-2 border-[#006a45] pb-3 pt-3">
        <div className="min-w-0">
          <p className="m-0 text-[13px] font-bold text-[#006a45]">ল্যান্ডবিডি · ডিজিটাল ভূমি সেবা</p>
          <h1 className="m-0 mt-1 text-[26px] font-bold leading-tight">জমির প্রোফাইল</h1>
          <p className="m-0 mt-1 text-[14px] leading-6">
            মৌজা {identity.mouzaName} · জেএল {toBanglaDigits(identity.jl)} · দাগ {toBanglaDigits(identity.dag)} · {identity.surveyLabel}
          </p>
          <p className="m-0 text-[13px] leading-5 text-[#4b5f55]">
            {[identity.upazilaName, identity.districtName, identity.divisionName].filter(Boolean).join(", ")}
          </p>
          <p data-pdf-surface="soft" className="m-0 mt-2 inline-block rounded-md px-3 py-1 text-[14px] font-bold" style={{ color: STATUS_COLOR[overall] }}>
            মিলের অবস্থা: {MATCH_STATUS_LABELS[overall]}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-center gap-1">
          {/* eslint-disable-next-line @next/next/no-img-element -- data: URL QR must stay a plain img for html2canvas */}
          {qr ? <img src={qr} alt="জমির প্রোফাইলের QR কোড" width={104} height={104} className="h-[104px] w-[104px]" /> : <div className="h-[104px] w-[104px] border border-dashed border-[#cfded2]" />}
          <span className="max-w-[140px] text-center text-[11px] leading-4 text-[#4b5f55]">স্ক্যান করে অনলাইনে দেখুন</span>
        </div>
      </header>

      <section className="mt-4 grid grid-cols-[1.15fr_1fr] gap-4">
        <div>
          <h2 className="m-0 mb-2 text-[16px] font-bold">ম্যাপ স্ন্যাপশট <span data-bangla-ignore className="text-[12px] font-bold text-[#0369a1]">· RAJUK</span></h2>
          {selected ? (
            <PlotGeometrySnapshot rings={(selected.feature as RajukPlotFeature).geometry.rings} neighbours={neighbours} label={`${selected.kind.toUpperCase()}-${selected.plot}`} width={400} height={290} />
          ) : (
            <div className="grid h-[200px] place-items-center rounded-xl border border-dashed border-[#cfded2] text-[14px] text-[#4b5f55]">রাজউক ম্যাপে প্লট পাওয়া যায়নি</div>
          )}
        </div>
        <div>
          <h2 className="m-0 mb-2 text-[16px] font-bold">রাজউক প্লটের তথ্য</h2>
          <table className="w-full border-collapse">
            <tbody>
              <tr><th className={head}>প্লট</th><td className={cell}>{selected ? `${selected.kind.toUpperCase()}-${toBanglaDigits(selected.plot)}` : "—"}</td></tr>
              <tr><th className={head}>ঠিকানা</th><td className={cell}>{selected ? `${selected.mouza}, JL ${selected.jl}${selected.admin ? `, ${selected.admin}` : ""}` : "—"}</td></tr>
              <tr><th className={head}>ম্যাপের ক্ষেত্রফল</th><td className={cell}>{acre ? `${toBanglaDigits(acre.toFixed(4))} একর (${toBanglaDigits((acre * 100).toFixed(2))} শতাংশ)` : "—"}</td></tr>
              <tr><th className={head}>মিল</th><td className={cell}>{MATCH_STATUS_LABELS[rajukStatus]}{rajuk?.join.reasons.length ? ` — ${rajuk.join.reasons.join("; ")}` : ""}</td></tr>
            </tbody>
          </table>
          <p className="m-0 mt-2 text-[11px] leading-4 text-[#4b5f55]">ম্যাপের ক্ষেত্রফল জিআইএস জ্যামিতি থেকে; এটি খতিয়ানের আইনি পরিমাণ নয়।</p>
        </div>
      </section>

      <section className="mt-5">
        <h2 className="m-0 mb-2 text-[16px] font-bold">খতিয়ানের তথ্য <span data-bangla-ignore className="text-[12px] font-bold text-[#047857]">· DLRMS</span> — {MATCH_STATUS_LABELS[dlrmsStatus]}</h2>
        {dlrms && dlrms.khatians.length ? (
          dlrms.khatians.map((k) => (
            <div key={k.khatianId} className="mb-3">
              <table className="mb-2 w-full border-collapse">
                <thead>
                  <tr>
                    <th className={head}>খতিয়ান নং</th><th className={head}>দাগ নং</th><th className={head}>জমির শ্রেণি</th><th className={head}>দাগের মোট জমি</th><th className={head}>দাগে খতিয়ানের অংশ</th><th className={head}>খতিয়ানের মোট জমি</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className={cell}>{toBanglaDigits(k.khatianNo)}</td>
                    <td className={cell}>{toBanglaDigits(k.dag?.dagNo ?? identity.dag)}</td>
                    <td className={cell}>{k.dag?.landType || k.dag?.agriculturalType || "—"}</td>
                    <td className={cell}>{k.dag?.totalAreaRaw ? `${toBanglaDigits(k.dag.totalAreaRaw)} একর` : "—"}</td>
                    <td className={cell}>{k.dag?.khatianAreaRaw ? `${toBanglaDigits(k.dag.khatianAreaRaw)} একর` : "—"}</td>
                    <td className={cell}>{k.totalLandRaw ? `${toBanglaDigits(k.totalLandRaw)} একর` : "—"}</td>
                  </tr>
                </tbody>
              </table>
              <table className="w-full border-collapse">
                <thead>
                  <tr><th className={`${head} w-10`}>ক্র.</th><th className={head}>মালিকের নাম</th><th className={head}>পিতা/স্বামী</th><th className={`${head} w-32`}>হিস্যা</th></tr>
                </thead>
                <tbody>
                  {k.owners.length ? k.owners.map((o, i) => (
                    <tr key={`${o.name}-${i}`}>
                      <td className={cell}>{toBanglaDigits(i + 1)}</td>
                      <td className={cell}>{o.name}</td>
                      <td className={cell}>{o.father || o.spouse || o.fatherOrHusband || o.guardian || "—"}</td>
                      <td className={cell}>{o.shareRaw ? toBanglaDigits(o.shareRaw) : "—"}</td>
                    </tr>
                  )) : <tr><td className={cell} colSpan={4}>মালিকের তথ্য সরকারি পাবলিক ডেটায় নেই</td></tr>}
                </tbody>
              </table>
            </div>
          ))
        ) : (
          <p className="m-0 rounded-lg border border-dashed border-[#cfded2] p-3 text-[14px]">এই দাগের কোনো খতিয়ান ডিএলআরএমএস পাবলিক ডেটায় পাওয়া যায়নি।</p>
        )}
      </section>

      <footer className="mt-4 border-t border-[#cfded2] pt-2 text-[11px] leading-4 text-[#4b5f55]">
        <p className="m-0" data-bangla-ignore>উৎস: DLRMS (dlrms.land.gov.bd পাবলিক ডেটা) ও RAJUK (masterplan.rajuk.gov.bd জিআইএস)। মিলানোর কী: মৌজা + জেএল + দাগ নম্বর।</p>
        <p className="m-0">তৈরি: {new Date(result.generatedAt).toLocaleString("bn-BD", { timeZone: "Asia/Dhaka" })} (ঢাকা সময়) · লিংক: <span data-bangla-ignore>{shareUrl}</span></p>
        <p className="m-0">এটি তথ্যভিত্তিক ডিজিটাল প্রতিবেদন; আইনি কাজে সংশ্লিষ্ট ভূমি অফিসের সরকারি রেকর্ড যাচাই করুন।</p>
      </footer>
    </div>
  );
});

export default PlotProfileReport;
