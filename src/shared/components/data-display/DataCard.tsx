import type { ReactNode } from "react";

/**
 * Card for one block of API-sourced data: title row, provenance badges and a
 * status chip on the right, body below. Works in light/dark and in PDF clones
 * (data-pdf-surface keeps the header tint after html2canvas normalisation).
 */
export default function DataCard({
  title,
  subtitle,
  icon,
  badges,
  status,
  actions,
  children,
  className = "",
  id,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  icon?: ReactNode;
  badges?: ReactNode;
  status?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <section
      id={id}
      className={`min-w-0 overflow-hidden rounded-2xl border border-[#006a4e]/15 bg-[var(--card-bg,#fff)] shadow-sm dark:border-slate-800 ${className}`}
    >
      <header data-pdf-surface="soft" className="flex flex-wrap items-start gap-3 border-b border-[#006a4e]/10 bg-[#f3f8f5] px-4 py-3 dark:border-slate-800 dark:bg-slate-900/70 sm:px-5">
        {icon ? <span aria-hidden className="mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#006a4e] text-white">{icon}</span> : null}
        <div className="min-w-0 flex-1">
          <h2 className="m-0 text-[18px] font-bold leading-snug text-slate-900 dark:text-white">{title}</h2>
          {subtitle ? <p className="m-0 mt-0.5 text-[14px] leading-6 text-slate-600 dark:text-slate-300">{subtitle}</p> : null}
          {badges ? <div className="mt-2 flex flex-wrap items-center gap-1.5">{badges}</div> : null}
        </div>
        {status || actions ? <div className="flex flex-wrap items-center gap-2">{status}{actions}</div> : null}
      </header>
      <div className="px-4 py-4 sm:px-5">{children}</div>
    </section>
  );
}
