"use client";

import { useRef } from "react";
import { Ruler } from "lucide-react";
import type { MeasurementResult } from "@/src/modules/land/geometry";
import type { ShapeType } from "@/src/features/land-measurement/types";
import { toBanglaDigits } from "@/src/shared/i18n/bangla";
import { useGeneratePDF } from "@/src/shared/hooks/useGeneratePDF";
import ResultDocument from "@/src/shared/components/ResultDocument";
import ResultDownloadButton from "@/src/shared/components/ResultDownloadButton";
import ResultPrintButton from "@/src/shared/components/ResultPrintButton";
import { DataCard, KeyValueGrid, StatusChip } from "@/src/shared/components/data-display";

const SHAPE_LABEL: Record<ShapeType, string> = {
  rect: "আয়তক্ষেত্র",
  triangle: "ত্রিভুজ",
  quad: "চতুর্ভুজ",
  pentagon: "পঞ্চভুজ",
  circle: "বৃত্ত",
};

/** Bangla number with a sensible number of decimals for land units. */
export function formatArea(value: number, decimals: number): string {
  if (!Number.isFinite(value)) return "—";
  const fixed = value.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: decimals });
  return toBanglaDigits(fixed);
}

export default function MeasurementResultCard({ result, shape }: { result: MeasurementResult; shape: ShapeType }) {
  const resultRef = useRef<HTMLDivElement | null>(null);
  const { generatePDF, isGenerating, pdfError } = useGeneratePDF({
    sourceRef: resultRef,
    fileName: "LandBD-Land-Measurement-Result-A4-Portrait",
  });

  const units = [
    { label: "শতাংশ (ডেসিমাল)", value: formatArea(result.shotok, 3) },
    { label: "কাঠা", value: formatArea(result.katha, 3) },
    { label: "বিঘা", value: formatArea(result.bigha, 4) },
    { label: "একর", value: formatArea(result.acre, 4) },
    { label: "বর্গফুট", value: formatArea(result.sqFt, 2) },
    { label: "অযুতাংশ", value: formatArea(result.ojutangsho, 1) },
  ];

  return (
    <section id="landResultSection" aria-live="polite" className="scroll-mt-28 space-y-3">
      <div className="flex flex-wrap items-center justify-end gap-2 print:hidden">
        <ResultDownloadButton onClick={() => void generatePDF()} loading={isGenerating} />
        <ResultPrintButton />
      </div>
      {pdfError ? <p role="alert" className="m-0 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[14px] font-semibold text-rose-700">{pdfError}</p> : null}

      <ResultDocument ref={resultRef} className="rounded-2xl">
        <DataCard
          title="হিসাবের ফলাফল"
          subtitle={`${SHAPE_LABEL[shape]} · ${result.isAverage ? "বিপরীত বাহুর গড় ধরে আনুমানিক হিসাব" : "ত্রিভুজে ভাগ করে নিখুঁত হিসাব"}`}
          icon={<Ruler className="h-5 w-5" />}
          status={<StatusChip status={result.isAverage ? "partial" : "matched"} label={result.isAverage ? "আনুমানিক" : "নিখুঁত"} size="sm" />}
        >
          <div className="rounded-2xl border border-[#006a4e]/20 bg-[#f2f8f4] p-4 dark:border-emerald-900 dark:bg-emerald-950/40">
            <p className="m-0 text-[14px] font-semibold text-slate-600 dark:text-slate-300">মোট জমি</p>
            <p className="m-0 mt-1 text-[34px] font-bold leading-tight text-[#006a4e] dark:text-emerald-300 sm:text-[40px]">
              {formatArea(result.shotok, 3)} <span className="text-[20px] font-semibold">শতাংশ</span>
            </p>
            <p className="m-0 mt-1 text-[15px] text-slate-700 dark:text-slate-300">= {formatArea(result.sqFt, 2)} বর্গফুট</p>
          </div>
          <div className="mt-4">
            <KeyValueGrid items={units} />
          </div>
          {result.isAverage ? (
            <p className="m-0 mt-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-[14px] leading-6 text-amber-950">
              কর্ণের মাপ না দেওয়ায় এটি আনুমানিক। জমি বাঁকা বা অসম হলে কর্ণ মেপে আবার হিসাব করুন।
            </p>
          ) : null}
          <p className="m-0 mt-4 border-t border-slate-200 pt-3 text-[13px] leading-5 text-slate-600 dark:border-slate-800 dark:text-slate-400">
            ১ শতাংশ = ৪৩৫.৬ বর্গফুট · ১ কাঠা = ৭২০ বর্গফুট · ১ বিঘা = ২০ কাঠা · ১ একর = ১০০ শতাংশ। দাপ্তরিক কাজে সরকারি জরিপ ও নথি যাচাই করুন।
          </p>
        </DataCard>
      </ResultDocument>
    </section>
  );
}
