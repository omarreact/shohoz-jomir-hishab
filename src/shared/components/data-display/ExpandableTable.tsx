"use client";

import { useId, useState, type ReactNode } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";

export type ExpandableColumn<Row> = {
  key: string;
  header: string;
  cell: (row: Row, index: number) => ReactNode;
  align?: "left" | "right" | "center";
  /** Hide on narrow phones; value still appears in the stacked card view. */
  priority?: "high" | "low";
};

/**
 * Data table that shows the first `initialRows` rows and a "আরও দেখুন" toggle.
 * On phones (<640px) each row becomes a stacked card, so nothing scrolls sideways.
 * When printing/exporting (`expandForExport`) every row is rendered.
 */
export default function ExpandableTable<Row>({
  columns,
  rows,
  rowKey,
  caption,
  initialRows = 5,
  emptyText = "কোনো তথ্য পাওয়া যায়নি",
  expandForExport = false,
  highlightRow,
}: {
  columns: ExpandableColumn<Row>[];
  rows: readonly Row[];
  rowKey: (row: Row, index: number) => string;
  caption?: string;
  initialRows?: number;
  emptyText?: string;
  expandForExport?: boolean;
  highlightRow?: (row: Row) => boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  if (!rows.length) {
    return <p className="m-0 rounded-xl border border-dashed border-slate-300 px-4 py-5 text-center text-[15px] text-slate-600 dark:border-slate-700 dark:text-slate-300">{emptyText}</p>;
  }
  const showAll = expanded || expandForExport || rows.length <= initialRows;
  const visible = showAll ? rows : rows.slice(0, initialRows);
  const align = (a?: "left" | "right" | "center") => (a === "right" ? "text-right" : a === "center" ? "text-center" : "text-left");

  return (
    <div className="min-w-0">
      <table id={id} className="hidden w-full border-collapse text-[15px] sm:table">
        {caption ? <caption className="sr-only">{caption}</caption> : null}
        <thead>
          <tr data-pdf-surface="table-head" className="bg-[#e8f3ec] dark:bg-slate-800">
            {columns.map((c) => (
              <th key={c.key} scope="col" className={`border-b border-[#006a4e]/15 px-3 py-2.5 text-[14px] font-bold text-[#173b29] dark:text-slate-100 ${align(c.align)}`}>{c.header}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {visible.map((row, index) => (
            <tr key={rowKey(row, index)} className={`border-b border-slate-100 last:border-0 dark:border-slate-800 ${highlightRow?.(row) ? "bg-amber-50 dark:bg-amber-950/40" : ""}`}>
              {columns.map((c) => (
                <td key={c.key} className={`px-3 py-2.5 align-top leading-6 text-slate-800 dark:text-slate-100 ${align(c.align)}`}>{c.cell(row, index)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      <ul className="m-0 grid list-none gap-2 p-0 sm:hidden" aria-label={caption}>
        {visible.map((row, index) => (
          <li key={rowKey(row, index)} className={`rounded-xl border border-slate-200 px-3.5 py-3 dark:border-slate-700 ${highlightRow?.(row) ? "border-amber-300 bg-amber-50 dark:bg-amber-950/40" : "bg-white dark:bg-slate-900"}`}>
            <dl className="m-0 grid grid-cols-2 gap-x-3 gap-y-1.5">
              {columns.map((c, ci) => (
                <div key={c.key} className={ci === 0 ? "col-span-2" : "min-w-0"}>
                  <dt className="text-[13px] font-semibold text-slate-500 dark:text-slate-400">{c.header}</dt>
                  <dd className={`m-0 break-words leading-6 text-slate-900 dark:text-slate-50 ${ci === 0 ? "text-[16px] font-bold" : "text-[15px]"}`}>{c.cell(row, index)}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>

      {rows.length > initialRows && !expandForExport ? (
        <button
          type="button"
          data-pdf-exclude="1"
          aria-controls={id}
          aria-expanded={showAll}
          onClick={() => setExpanded((v) => !v)}
          className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-[#006a4e]/25 px-4 text-[15px] font-bold text-[#006a4e] hover:bg-[#006a4e]/5 dark:border-emerald-700 dark:text-emerald-300 sm:w-auto"
        >
          {showAll ? <ChevronUp className="h-4 w-4" aria-hidden /> : <ChevronDown className="h-4 w-4" aria-hidden />}
          {showAll ? "কম দেখুন" : `আরও ${rows.length - initialRows}টি দেখুন`}
        </button>
      ) : null}
    </div>
  );
}
