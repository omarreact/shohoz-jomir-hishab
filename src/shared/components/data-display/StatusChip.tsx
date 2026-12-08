import { AlertTriangle, CheckCircle2, CircleDashed, Loader2, XCircle } from "lucide-react";

export type ChipStatus = "matched" | "partial" | "not_found" | "loading" | "error" | "idle";

const STATUS: Record<ChipStatus, { label: string; className: string; Icon: typeof CheckCircle2; spin?: boolean }> = {
  matched: { label: "মিলেছে", className: "border-emerald-400 bg-emerald-100 text-emerald-900 dark:border-emerald-600 dark:bg-emerald-900/50 dark:text-emerald-50", Icon: CheckCircle2 },
  partial: { label: "আংশিক", className: "border-amber-400 bg-amber-100 text-amber-950 dark:border-amber-600 dark:bg-amber-900/50 dark:text-amber-50", Icon: AlertTriangle },
  not_found: { label: "পাওয়া যায়নি", className: "border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-700 dark:bg-rose-950/60 dark:text-rose-100", Icon: XCircle },
  loading: { label: "খোঁজা হচ্ছে…", className: "border-slate-300 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200", Icon: Loader2, spin: true },
  error: { label: "ত্রুটি", className: "border-rose-400 bg-rose-100 text-rose-900 dark:border-rose-700 dark:bg-rose-950 dark:text-rose-100", Icon: XCircle },
  idle: { label: "অপেক্ষমাণ", className: "border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300", Icon: CircleDashed },
};

/** Match/lookup state chip. Colour is never the only signal: every state has an icon and text. */
export default function StatusChip({ status, label, size = "md" }: { status: ChipStatus; label?: string; size?: "sm" | "md" }) {
  const s = STATUS[status];
  const { Icon } = s;
  return (
    <span
      role="status"
      data-status-chip={status}
      className={`inline-flex items-center gap-1.5 rounded-full border font-bold leading-none ${size === "sm" ? "min-h-7 px-2.5 text-[13px]" : "min-h-9 px-3.5 text-[15px]"} ${s.className}`}
    >
      <Icon aria-hidden className={`${size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4"} ${s.spin ? "animate-spin" : ""}`} />
      {label ?? s.label}
    </span>
  );
}
