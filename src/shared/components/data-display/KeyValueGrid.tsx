import type { ReactNode } from "react";

export type KeyValueItem = { label: string; value: ReactNode; hint?: string; wide?: boolean };

/** Label/value pairs: 2 columns on phones, 3 on wide cards. Empty values render an em dash. */
export default function KeyValueGrid({ items, columns = 3 }: { items: KeyValueItem[]; columns?: 2 | 3 }) {
  return (
    <dl className={`m-0 grid grid-cols-2 gap-x-4 gap-y-3 ${columns === 3 ? "md:grid-cols-3" : ""}`}>
      {items.map((item) => (
        <div key={item.label} className={`min-w-0 ${item.wide ? "col-span-2 md:col-span-full" : ""}`}>
          <dt className="text-[13px] font-semibold text-slate-500 dark:text-slate-400">{item.label}</dt>
          <dd className="m-0 mt-0.5 break-words text-[16px] font-bold leading-6 text-slate-900 dark:text-slate-50">
            {item.value === undefined || item.value === null || item.value === "" ? "—" : item.value}
          </dd>
          {item.hint ? <p className="m-0 text-[13px] leading-5 text-slate-500 dark:text-slate-400">{item.hint}</p> : null}
        </div>
      ))}
    </dl>
  );
}
