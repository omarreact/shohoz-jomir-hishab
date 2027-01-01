"use client";
import { toBanglaDigits } from "@/src/shared/i18n/bangla";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, BookOpen, Building2, Calculator, ChevronRight, Download, FileSearch, FileText, LandPlot, LayoutGrid, MapPinned, Ruler, Scale, Search, ShieldCheck, type LucideIcon } from "lucide-react";
import { LAND_SERVICES } from "@/src/shared/config/service-catalog";
import { useAuth } from "@/src/modules/auth/hooks/useAuth";
import { isStaffRole } from "@/src/modules/auth/roles";

const SERVICE_ICONS: Record<string, LucideIcon> = {
  "share-calculator": Calculator,
  "land-measurement": Ruler,
  faraez: Scale,
  "dlrms-khatian": FileSearch,
  "plot-profile": LandPlot,
  "purbachal-plots": Building2,
  "mouza-khatian-book": BookOpen,
  porcha: FileText,
  "geospatial-map": MapPinned,
  "mouza-map": Download,
  "rajuk-plot": MapPinned,
};
const CATEGORY_ORDER = ["খতিয়ান", "হিসাব", "মানচিত্র"] as const;
const CATEGORY_COPY: Record<(typeof CATEGORY_ORDER)[number], string> = {
  "খতিয়ান": "খতিয়ান ও রেকর্ড",
  "হিসাব": "জমির হিসাব",
  "মানচিত্র": "মানচিত্র",
};
/** Two jobs most visitors arrive for, shown first as large, plain-language tiles. */
const HERO_TASKS = [
  { id: "dlrms-khatian", title: "খতিয়ান খুঁজুন", copy: "মৌজা বেছে সরকারি খতিয়ান দেখুন", icon: FileSearch, light: false },
  { id: "land-measurement", title: "জমি মাপুন", copy: "শতাংশ, কাঠা, বিঘায় ফল", icon: Ruler, light: true },
  { id: "plot-profile", title: "জমির প্রোফাইল", copy: "দাগ দিয়ে খতিয়ান + রাজউক ম্যাপের প্লট একসাথে", icon: LandPlot, light: true, wide: true },
] as const;

/** Mobile service launcher: direct links, no redundant detail screen. */
export default function AllServicesWorkspace() {
  const { user, isLoggedIn } = useAuth();
  const isStaff = isLoggedIn && isStaffRole(user?.role);
  const [query, setQuery] = useState("");
  const services = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("bn-BD");
    return LAND_SERVICES
      .filter((service) => service.id !== "survey-khatian" && (isStaff || service.id !== "rajuk-plot"))
      .filter((item) => !q || [item.label, item.englishLabel, item.summary, item.category]
        .join(" ").toLocaleLowerCase("bn-BD").includes(q));
  }, [query, isStaff]);

  return (
    <section className="min-h-[calc(100dvh-5rem)] bg-[var(--canvas)] px-4 pb-12 pt-6 print:hidden sm:px-6" aria-labelledby="landbd-mobile-services-title">
      <div className="mx-auto max-w-3xl">
        <header className="mb-5">
          <p className="mb-2 inline-flex items-center gap-2 rounded-full bg-[var(--paddy-gold-soft)] px-3 py-1.5 text-[15px] font-bold text-[#7A4E0E]">
            <LayoutGrid size={16} aria-hidden="true" /> ল্যান্ডবিডি সেবা কেন্দ্র
          </p>
          <h1 id="landbd-mobile-services-title" className="text-[clamp(1.75rem,7vw,2.4rem)] font-bold leading-[1.3] text-[var(--foreground)]">
            আপনার জমির কাজ, সহজে
          </h1>
          <p className="mt-1 text-[17px] leading-7 text-[var(--muted-foreground)]">কী করতে চান, বেছে নিন — সরাসরি কাজের পেজ খুলবে।</p>
        </header>

        <div className="relative mb-6">
          <Search className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[var(--primary)]" size={22} aria-hidden="true" />
          <label htmlFor="landbd-mobile-service-search" className="sr-only">সেবা খুঁজুন</label>
          <input
            id="landbd-mobile-service-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="যেমন: খতিয়ান, মাপ, ফরায়েজ"
            className="min-h-14 w-full rounded-2xl border-2 border-[var(--border-color)] bg-[var(--card-bg)] pl-12 pr-4 text-[18px] text-[var(--foreground)] shadow-sm outline-none placeholder:text-[var(--muted-foreground)] focus-visible:border-[var(--primary)]"
          />
        </div>

        {!query.trim() ? (
          <div className="mb-7 grid grid-cols-2 gap-3" aria-label="প্রধান কাজ">
            {HERO_TASKS.map((task) => {
              const service = services.find((item) => item.id === task.id);
              if (!service) return null;
              const Icon = task.icon;
              return (
                <Link key={task.id} href={service.href} className={`${task.light ? "landbd-mobile-hero-task is-light" : "landbd-mobile-hero-task"}${"wide" in task && task.wide ? " is-wide" : ""}`}>
                  <Icon size={28} aria-hidden="true" />
                  <span>
                    <strong className="block text-[19px] leading-snug">{task.title}</strong>
                    <span className="mt-0.5 block text-[14px] leading-5 opacity-90">{task.copy}</span>
                  </span>
                </Link>
              );
            })}
          </div>
        ) : null}

        {CATEGORY_ORDER.map((category) => {
          const items = services.filter((item) => item.category === category);
          if (!items.length) return null;
          return (
            <section key={category} className="mb-7" aria-label={category}>
              <div className="mb-3 flex items-baseline justify-between gap-2">
                <h2 className="text-[21px] font-bold text-[var(--foreground)]">{CATEGORY_COPY[category]}</h2>
                <span className="text-[15px] text-[var(--muted-foreground)]">{toBanglaDigits(items.length)}টি সেবা</span>
              </div>
              <ul className="grid gap-2.5">
                {items.map((service) => {
                  const Icon = SERVICE_ICONS[service.id] ?? LayoutGrid;
                  return (
                    <li key={service.id}>
                      <Link
                        href={service.href}
                        aria-label={service.label}
                        className="landbd-mobile-task group focus-visible:outline-none"
                      >
                        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--brand-green-faint)] text-[var(--primary)]">
                          <Icon size={23} aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <strong className="block text-[18px] font-bold leading-7">{service.label}</strong>
                          <span className="line-clamp-2 block text-[15px] leading-6 text-[var(--muted-foreground)]">{service.summary}</span>
                        </span>
                        <ChevronRight size={22} className="shrink-0 text-[var(--primary)]" aria-hidden="true" />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}

        {services.length === 0 ? (
          <div role="status" className="rounded-2xl border border-[var(--border-color)] bg-[var(--card-bg)] px-5 py-8 text-center text-[var(--foreground)]">
            <p className="text-[18px] font-bold">এই নামে কোনো সেবা পাওয়া যায়নি</p>
            <p className="mt-1 text-[16px] text-[var(--muted-foreground)]">অন্য শব্দ লিখুন, যেমন: খতিয়ান, মাপ, হিস্যা বা ম্যাপ।</p>
            <button type="button" onClick={() => setQuery("")} className="mt-4 inline-flex min-h-12 items-center gap-2 rounded-xl bg-[var(--primary)] px-5 text-[17px] font-bold text-white">
              সব সেবা দেখুন <ArrowRight size={18} aria-hidden="true" />
            </button>
          </div>
        ) : null}
        <p className="mt-5 flex items-start gap-2 rounded-2xl bg-[var(--card-bg)] p-4 text-[15px] leading-6 border border-[var(--border-color)] text-[var(--muted-foreground)]">
          <ShieldCheck size={18} className="mt-0.5 shrink-0 text-[var(--primary)]" aria-hidden="true" />
          ভূমি সংক্রান্ত চূড়ান্ত সিদ্ধান্তের আগে সরকারি মূল রেকর্ড যাচাই করুন।
        </p>
      </div>
    </section>
  );
}
