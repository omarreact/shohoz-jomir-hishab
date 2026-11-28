import { Database, Landmark, Map as MapIcon, ShieldCheck } from "lucide-react";

export type DataSource = "RAJUK" | "DLRMS" | "LANDBD";

const SOURCE_STYLE: Record<DataSource, { label: string; title: string; className: string; Icon: typeof Database }> = {
  RAJUK: {
    label: "RAJUK",
    title: "রাজউক জিআইএস (masterplan.rajuk.gov.bd) প্লট স্তর",
    className: "border-sky-300 bg-sky-50 text-sky-900 dark:border-sky-700 dark:bg-sky-950/60 dark:text-sky-100",
    Icon: MapIcon,
  },
  DLRMS: {
    label: "DLRMS",
    title: "ভূমি মন্ত্রণালয়ের ডিএলআরএমএস পাবলিক খতিয়ান ডেটা",
    className: "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-100",
    Icon: Landmark,
  },
  LANDBD: {
    label: "LandBD",
    title: "ল্যান্ডবিডির নিজস্ব হিসাব/মিলানো ফলাফল",
    className: "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-100",
    Icon: ShieldCheck,
  },
};

/** Small, always-visible data provenance badge. Latin acronyms are kept verbatim. */
export default function SourceBadge({ source, note }: { source: DataSource; note?: string }) {
  const style = SOURCE_STYLE[source];
  const { Icon } = style;
  return (
    <span
      data-source-badge={source}
      data-bangla-ignore
      title={note ? `${style.title} — ${note}` : style.title}
      className={`inline-flex min-h-7 items-center whitespace-nowrap gap-1.5 rounded-full border px-2.5 py-0.5 text-[13px] font-bold leading-none ${style.className}`}
    >
      <Icon aria-hidden className="h-3.5 w-3.5" />
      <span>{style.label}</span>
      {note ? <span className="font-medium opacity-80">· {note}</span> : null}
    </span>
  );
}
