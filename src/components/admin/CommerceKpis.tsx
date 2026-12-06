"use client";

import { useEffect, useState } from "react";
import { formatBdtPrice, formatDisplayValue } from "@/src/lib/bangla-formatter";

type Metrics = { serviceCount: number; paidServiceCount: number; publishedCmsPages: number; revenueBdt: number; paidOrders: number };
export default function CommerceKpis() {
  const [data, setData] = useState<Metrics | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    let alive = true;
    const controller = new AbortController();
    void fetch("/api/admin/commerce/stats", { cache: "no-store", signal: controller.signal })
      .then(r => r.ok ? r.json() : Promise.reject(new Error("Metrics unavailable")))
      .then((d: Metrics) => {
        if (alive) { setData(d); setStatus("ready"); }
      })
      .catch(() => { if (alive) setStatus("error"); });
    return () => { alive = false; controller.abort(); };
  }, []);

  const cards = data ? [
    { title: "মোট সেবা", value: formatDisplayValue(data.serviceCount), detail: "পেইড সেবা: " + formatDisplayValue(data.paidServiceCount) },
    { title: "প্রকাশিত CMS পাতা", value: formatDisplayValue(data.publishedCmsPages), detail: "Firestore থেকে" },
    { title: "পেইড অর্ডার", value: formatDisplayValue(data.paidOrders), detail: "যাচাইকৃত পেমেন্ট" },
    { title: "মোট আয়", value: formatBdtPrice(data.revenueBdt), detail: "যাচাইকৃত BDT লেনদেন" },
  ] : [];

  return <section lang="bn" className="min-w-0 space-y-3" aria-label="বাণিজ্যিক সারাংশ" aria-busy={status === "loading"}>
    <h2 className="text-lg font-bold">বাণিজ্যিক সারাংশ</h2>
    {status === "error" ? <p role="status" className="rounded-xl border border-[var(--border-color)] bg-white p-4 text-sm text-[var(--muted-foreground)]">বাণিজ্যিক তথ্য এখন পাওয়া যাচ্ছে না।</p> :
      <div className="grid min-w-0 grid-cols-1 gap-3 min-[480px]:grid-cols-2 2xl:grid-cols-4">
        {status === "loading" ? Array.from({ length: 4 }, (_, i) => <div key={i} className="h-28 animate-pulse rounded-xl border border-[var(--border-color)] bg-white" />) :
          cards.map(card => <article key={card.title} className="min-w-0 rounded-xl border border-[var(--border-color)] bg-white p-4 shadow-sm">
            <p className="text-sm text-slate-600">{card.title}</p>
            <p className="mt-2 break-words text-2xl font-bold tabular-nums text-[var(--primary)]">{card.value}</p>
            <p className="mt-1 text-xs text-slate-600">{card.detail}</p>
          </article>)}
      </div>}
  </section>;
}
