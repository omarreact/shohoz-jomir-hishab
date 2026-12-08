"use client";

import { Circle, Hexagon, RectangleHorizontal, Square, Triangle, type LucideIcon } from "lucide-react";
import type { ShapeType } from "@/src/features/land-measurement/types";

type ShapeOption = { key: ShapeType; label: string; hint: string; icon: LucideIcon };

const SHAPES: ShapeOption[] = [
  { key: "quad", label: "চতুর্ভুজ", hint: "৪ বাহু, ঐচ্ছিক কর্ণ", icon: Square },
  { key: "rect", label: "আয়তক্ষেত্র", hint: "দৈর্ঘ্য × প্রস্থ", icon: RectangleHorizontal },
  { key: "triangle", label: "ত্রিভুজ", hint: "৩ বাহু", icon: Triangle },
  { key: "pentagon", label: "পঞ্চভুজ", hint: "৫ বাহু + ২ কর্ণ", icon: Hexagon },
  { key: "circle", label: "বৃত্ত", hint: "ব্যাস", icon: Circle },
];

/** Accessible radio group (arrow keys move between shapes). */
export default function ShapeSelector({ value, onChange }: { value: ShapeType; onChange: (shape: ShapeType) => void }) {
  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend className="mb-2 text-[16px] font-bold text-slate-900 dark:text-white">জমির আকৃতি বেছে নিন</legend>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {SHAPES.map(({ key, label, hint, icon: Icon }) => {
          const active = value === key;
          return (
            <label
              key={key}
              className={`flex min-h-[4.5rem] cursor-pointer items-center gap-3 rounded-2xl border p-3 transition focus-within:ring-2 focus-within:ring-[#006a4e]/40 ${
                active
                  ? "border-[#006a4e] bg-[#e8f3ec] text-[#00563f] dark:bg-emerald-950/50 dark:text-emerald-200"
                  : "border-slate-200 bg-white text-slate-800 hover:border-[#006a4e]/40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              }`}
            >
              <input type="radio" name="land-shape" value={key} checked={active} onChange={() => onChange(key)} className="sr-only" />
              <span aria-hidden className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${active ? "bg-[#006a4e] text-white" : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"}`}>
                <Icon size={18} />
              </span>
              <span className="min-w-0">
                <strong className="block text-[16px] leading-6">{label}</strong>
                <span className="block text-[13px] leading-5 text-slate-600 dark:text-slate-400">{hint}</span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
