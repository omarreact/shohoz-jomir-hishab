"use client";

import { Calculator, RotateCcw } from "lucide-react";
import { SHAPE_FIELDS, type MeasurementInputs, type Measure, type MeasurementField, type ShapeType } from "@/src/features/land-measurement/types";
import ShapeDiagram from "./ShapeDiagram";

type Props = {
  shape: ShapeType;
  inputs: MeasurementInputs;
  errors: Partial<Record<MeasurementField, string>>;
  onUpdate: (key: MeasurementField, field: keyof Measure, value: string) => void;
  onCalculate: () => void;
  onReset: () => void;
};

const inputClass =
  "min-h-12 w-full min-w-0 bg-transparent px-3 text-[17px] font-bold text-slate-900 outline-none placeholder:font-normal placeholder:text-slate-400 dark:text-white";

export default function MeasurementForm({ shape, inputs, errors, onUpdate, onCalculate, onReset }: Props) {
  const fields = SHAPE_FIELDS[shape];
  return (
    <form
      noValidate
      onSubmit={(event) => { event.preventDefault(); onCalculate(); }}
      aria-label="জমির মাপ"
      className="rounded-3xl border border-[#006a4e]/15 bg-[var(--card-bg,#fff)] p-4 shadow-sm dark:border-slate-800 sm:p-6"
    >
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_260px]">
        <div className="min-w-0">
          <h2 className="m-0 text-[18px] font-bold text-slate-900 dark:text-white">মাপ দিন</h2>
          <p className="m-0 mt-1 text-[15px] leading-6 text-slate-600 dark:text-slate-300">
            ফুট ও ইঞ্চি আলাদা ঘরে লিখুন — বাংলা বা ইংরেজি অঙ্ক দুটোই চলবে। নকশায় দেখানো নাম অনুযায়ী বাহু মিলিয়ে নিন।
          </p>
          <div className="mt-4 grid min-w-0 gap-3 sm:grid-cols-2">
            {fields.map(({ key, label, hint, optional }) => {
              const error = errors[key];
              const errorId = `measure-${key}-error`;
              const hintId = hint ? `measure-${key}-hint` : undefined;
              const describedBy = [error ? errorId : null, hintId].filter(Boolean).join(" ") || undefined;
              return (
                <fieldset key={key} className={`m-0 min-w-0 rounded-2xl border p-3 ${error ? "border-rose-400 bg-rose-50/60 dark:bg-rose-950/30" : "border-slate-200 bg-slate-50/60 dark:border-slate-700 dark:bg-slate-900/50"} ${key === "diag1" && shape === "quad" ? "sm:col-span-2" : ""}`}>
                  <legend className="px-1 text-[15px] font-bold text-slate-900 dark:text-white">
                    {label} {optional ? <span className="font-normal text-slate-500">(ঐচ্ছিক)</span> : null}
                  </legend>
                  <div className="mt-1 grid grid-cols-2 gap-2">
                    {(["feet", "inches"] as const).map((part) => (
                      <div key={part} className="flex overflow-hidden rounded-xl border border-slate-300 bg-white focus-within:border-[#006a4e] focus-within:ring-2 focus-within:ring-[#006a4e]/20 dark:border-slate-600 dark:bg-slate-950">
                        <input
                          id={`measure-${key}-${part}`}
                          inputMode="decimal"
                          autoComplete="off"
                          className={inputClass}
                          value={inputs[key][part]}
                          onChange={(event) => onUpdate(key, part, event.target.value)}
                          placeholder="০"
                          aria-label={`${label} ${part === "feet" ? "ফুট" : "ইঞ্চি"}`}
                          aria-invalid={error ? true : undefined}
                          aria-describedby={describedBy}
                        />
                        <span aria-hidden className="flex items-center border-l border-slate-200 bg-slate-50 px-3 text-[14px] font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
                          {part === "feet" ? "ফুট" : "ইঞ্চি"}
                        </span>
                      </div>
                    ))}
                  </div>
                  {hint ? <p id={hintId} className="m-0 mt-2 text-[13px] leading-5 text-slate-600 dark:text-slate-400">{hint}</p> : null}
                  {error ? <p id={errorId} role="alert" className="m-0 mt-2 text-[14px] font-semibold text-rose-700 dark:text-rose-300">{error}</p> : null}
                </fieldset>
              );
            })}
          </div>
        </div>
        <figure className="m-0 flex flex-col items-center justify-start rounded-2xl border border-dashed border-[#006a4e]/25 bg-[#f6faf7] p-3 dark:border-slate-700 dark:bg-slate-900/40">
          <ShapeDiagram shape={shape} />
          <figcaption className="mt-1 text-center text-[13px] leading-5 text-slate-600 dark:text-slate-400">নকশা মাপ অনুযায়ী আঁকা নয় — শুধু বাহুর নাম বোঝাতে।</figcaption>
        </figure>
      </div>

      <div className="mt-5 flex flex-col gap-2 border-t border-slate-200 pt-4 dark:border-slate-800 sm:flex-row sm:items-center">
        <button type="submit" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#006a4e] px-6 text-[17px] font-bold text-white shadow-sm hover:bg-[#00563f]">
          <Calculator className="h-5 w-5" aria-hidden /> হিসাব করুন
        </button>
        <button type="button" onClick={onReset} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-300 px-5 text-[16px] font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-900">
          <RotateCcw className="h-4 w-4" aria-hidden /> মুছে নতুন করে শুরু
        </button>
      </div>
    </form>
  );
}
