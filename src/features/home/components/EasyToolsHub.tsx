"use client";

import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Building2,
  Calculator,
  ChevronRight,
  FileSearch,
  FileText,
  HelpCircle,
  LandPlot,
  MapPinned,
  Phone,
  Ruler,
  Scale,
  ScrollText,
  Download,
  type LucideIcon,
} from "lucide-react";
import { FEATURE_ROUTES } from "@/src/shared/config/feature-routes";
import { LAND_SERVICES, type ServiceCategory } from "@/src/shared/config/service-catalog";

const SERVICE_ICONS: Record<string, LucideIcon> = {
  "share-calculator": Calculator,
  "land-measurement": Ruler,
  faraez: Scale,
  "dlrms-khatian": FileSearch,
  "plot-profile": LandPlot,
  "purbachal-plots": Building2,
  "mouza-khatian-book": ScrollText,
  porcha: FileText,
  "geospatial-map": MapPinned,
  "mouza-map": Download,
};

const GROUPS: { category: ServiceCategory; title: string; copy: string }[] = [
  { category: "খতিয়ান", title: "খতিয়ান ও রেকর্ড", copy: "জমির মালিকানার তথ্য খুঁজুন ও নথি তৈরি করুন" },
  { category: "হিসাব", title: "হিসাব", copy: "মাপ, হিস্যা ও উত্তরাধিকারের অংশ বের করুন" },
  { category: "মানচিত্র", title: "মানচিত্র", copy: "জমির অবস্থান ও মৌজার মানচিত্র দেখুন" },
];

const STEPS = [
  ["১", "সেবা বেছে নিন", "উপরের তালিকা বা খোঁজার ঘর থেকে আপনার কাজটি খুলুন।"],
  ["২", "তথ্য দিন", "জেলা, মৌজা, দাগ বা মাপ — যা চাওয়া হবে, ধাপে ধাপে দিন।"],
  ["৩", "ফল দেখুন ও যাচাই করুন", "ফল প্রিন্ট বা সংরক্ষণ করুন; দাপ্তরিক কাজে মূল রেকর্ড মিলিয়ে নিন।"],
] as const;

/** Desktop service directory: every public service, grouped by the job it does. */
export default function EasyToolsHub() {
  const services = LAND_SERVICES.filter((service) => service.id !== "survey-khatian" && service.id !== "rajuk-plot");

  return (
    <section id="tools" className="border-b border-[var(--border-color)] bg-[var(--card-bg)]" aria-labelledby="landbd-services-title">
      <div className="mx-auto max-w-[1280px] px-6 py-14 lg:px-8 lg:py-16">
        <div className="max-w-3xl">
          <h2 id="landbd-services-title" className="landbd-heading-2 text-[var(--foreground)]">সব সেবা</h2>
          <p className="mt-2 text-[18px] leading-8 text-[var(--muted-foreground)]">
            কাজের ধরন অনুযায়ী সাজানো। যেকোনো সেবায় ক্লিক করলে সরাসরি সেই কাজের পেজ খুলবে।
          </p>
        </div>

        <div className="mt-8 grid gap-5 lg:grid-cols-3">
          {GROUPS.map((group) => {
            const items = services.filter((service) => service.category === group.category);
            return (
              <section key={group.category} className="landbd-service-group" aria-label={group.title}>
                <header className="border-b border-[var(--border-color)] px-5 pb-4 pt-5">
                  <h3 className="text-[22px] font-bold text-[var(--foreground)]">{group.title}</h3>
                  <p className="mt-1 text-[16px] leading-7 text-[var(--muted-foreground)]">{group.copy}</p>
                </header>
                <ul className="p-2">
                  {items.map((service) => {
                    const Icon = SERVICE_ICONS[service.id] ?? FileText;
                    return (
                      <li key={service.id}>
                        <Link href={service.href} className="landbd-service-row group">
                          <span className="landbd-task-icon landbd-task-icon-sm"><Icon size={21} aria-hidden="true" /></span>
                          <span className="min-w-0 flex-1">
                            <strong className="block text-[18px] leading-7 text-[var(--foreground)]">{service.label}</strong>
                            <span className="block text-[15px] leading-6 text-[var(--muted-foreground)]">{service.summary}</span>
                          </span>
                          <ChevronRight size={20} className="shrink-0 text-[var(--muted-foreground)] transition group-hover:translate-x-0.5 group-hover:text-[var(--primary)]" aria-hidden="true" />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>

        <div className="mt-8 grid gap-5 lg:grid-cols-[1.4fr_.6fr]">
          <section className="landbd-card p-6" aria-labelledby="landbd-steps-title">
            <h3 id="landbd-steps-title" className="text-[22px] font-bold text-[var(--foreground)]">কীভাবে কাজ করে</h3>
            <ol className="mt-5 grid gap-4 md:grid-cols-3">
              {STEPS.map(([n, title, copy]) => (
                <li key={n} className="flex gap-3">
                  <span className="landbd-step-dot" aria-hidden="true">{n}</span>
                  <span>
                    <strong className="block text-[18px] text-[var(--foreground)]">{title}</strong>
                    <span className="mt-1 block text-[16px] leading-7 text-[var(--muted-foreground)]">{copy}</span>
                  </span>
                </li>
              ))}
            </ol>
          </section>

          <section className="landbd-card p-6" aria-labelledby="landbd-help-title">
            <h3 id="landbd-help-title" className="text-[22px] font-bold text-[var(--foreground)]">সাহায্য দরকার?</h3>
            <p className="mt-2 text-[16px] leading-7 text-[var(--muted-foreground)]">ভূমি বিষয়ক গাইড পড়ুন বা আমাদের সাথে যোগাযোগ করুন।</p>
            <div className="mt-4 grid gap-2">
              <Link href={FEATURE_ROUTES.blog} className="landbd-compact-link"><span className="inline-flex items-center gap-2"><BookOpen size={18} aria-hidden="true" />ভূমি গাইড ও ব্লগ</span><ArrowRight size={17} aria-hidden="true" /></Link>
              <Link href={FEATURE_ROUTES.faq} className="landbd-compact-link"><span className="inline-flex items-center gap-2"><HelpCircle size={18} aria-hidden="true" />সাধারণ প্রশ্নোত্তর</span><ArrowRight size={17} aria-hidden="true" /></Link>
              <Link href={FEATURE_ROUTES.contact} className="landbd-compact-link"><span className="inline-flex items-center gap-2"><Phone size={18} aria-hidden="true" />যোগাযোগ</span><ArrowRight size={17} aria-hidden="true" /></Link>
            </div>
          </section>
        </div>
      </div>
    </section>
  );
}
