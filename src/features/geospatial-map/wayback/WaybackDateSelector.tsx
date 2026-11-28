"use client";

import { useMemo } from "react";
import { History } from "lucide-react";
import { useWaybackReleases } from "./useWaybackReleases";
import {
  WAYBACK_ATTRIBUTION,
  buildQuickPicks,
  formatWaybackDateBn,
  toBanglaDigits,
  type WaybackRelease,
} from "./waybackReleases";

type Props = {
  /** Selected release number (the map's current Wayback release). */
  value: number;
  onChange: (release: WaybackRelease) => void;
  /** Stable prefix for element ids when several selectors could coexist. */
  idPrefix?: string;
  className?: string;
};

/**
 * Shared Wayback date picker: a dropdown of every release (grouped by year)
 * plus quick-pick chips for ২০১৪/২০১৬/২০১৮/২০২০/২০২২/সর্বশেষ.
 * Used by both /geospatial-map (MapLibre) and /plot-profile (Leaflet).
 */
export default function WaybackDateSelector({ value, onChange, idPrefix = "wayback", className = "" }: Props) {
  const { releases, source } = useWaybackReleases(true);
  const picks = useMemo(() => buildQuickPicks(releases), [releases]);
  const byYear = useMemo(() => {
    const groups = new Map<string, WaybackRelease[]>();
    for (const release of releases) {
      const year = release.date.slice(0, 4);
      groups.set(year, [...(groups.get(year) ?? []), release]);
    }
    return [...groups.entries()];
  }, [releases]);
  const current = releases.find((item) => item.releaseNumber === value) ?? null;
  const selectId = `${idPrefix}-date`;

  return (
    <div
      className={`space-y-2 rounded-2xl border border-[var(--border-color,#d5e1d6)] bg-white p-3 text-[#204248] ${className}`}
      data-testid="wayback-selector"
    >
      <label htmlFor={selectId} className="flex items-center gap-1.5 text-xs font-black">
        <History size={14} aria-hidden="true" />
        ছবির তারিখ বেছে নিন
      </label>
      <select
        id={selectId}
        data-testid="wayback-date-select"
        value={value}
        onChange={(event) => {
          const release = releases.find((item) => item.releaseNumber === Number(event.target.value));
          if (release) onChange(release);
        }}
        className="min-h-11 w-full rounded-xl border border-[#cbdad1] bg-white px-2 text-sm font-bold text-[#2c5154] focus-visible:outline-2 focus-visible:outline-[#cf7e50]"
      >
        {!current ? (
          <option value={value}>রিলিজ {toBanglaDigits(value)}</option>
        ) : null}
        {byYear.map(([year, items]) => (
          <optgroup key={year} label={toBanglaDigits(year)}>
            {items.map((release) => (
              <option key={release.releaseNumber} value={release.releaseNumber}>
                {formatWaybackDateBn(release.date)}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="দ্রুত বছর বেছে নিন">
        {picks.map((pick) => {
          const active = pick.release.releaseNumber === value;
          return (
            <button
              key={pick.id}
              type="button"
              data-testid={`wayback-chip-${pick.id}`}
              aria-pressed={active}
              title={formatWaybackDateBn(pick.release.date)}
              onClick={() => onChange(pick.release)}
              className={[
                "min-h-10 min-w-12 rounded-xl border px-3 text-xs font-black transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#cf7e50]",
                active
                  ? "border-[#1d5960] bg-[#1d5960] text-white"
                  : "border-[#cbdad1] bg-[#f5f7f2] text-[#2c5154] hover:bg-white",
              ].join(" ")}
            >
              {pick.label}
            </button>
          );
        })}
      </div>
      <p className="text-[11px] leading-5 text-[#697f76]" data-testid="wayback-status">
        {current ? `দেখানো হচ্ছে: ${formatWaybackDateBn(current.date)}। ` : ""}
        {source === "fallback"
          ? "তারিখের পূর্ণ তালিকা আনা যায়নি; সংরক্ষিত কিছু তারিখ দেখানো হচ্ছে। "
          : ""}
        ছবির উৎস:{" "}
        <span data-bangla-ignore="true">{WAYBACK_ATTRIBUTION}</span>। নির্দিষ্ট এলাকায় ছবি সব তারিখে নতুন নাও হতে পারে; সীমানা যাচাইয়ের জন্য নয়।
      </p>
    </div>
  );
}
