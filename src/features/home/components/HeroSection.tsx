"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, FileSearch, Landmark, LandPlot, Ruler, Scale, ShieldCheck, MapPinned, Moon, Sun, type LucideIcon } from "lucide-react";
import InteractiveCommandCenter from "@/src/features/home/components/InteractiveCommandCenter";
import { FEATURE_ROUTES } from "@/src/shared/config/feature-routes";

type PrimaryTask = { href: string; title: string; copy: string; action: string; icon: LucideIcon };

/** The three jobs most landowners arrive for, written as plain Bangla actions. */
const PRIMARY_TASKS: PrimaryTask[] = [
  {
    href: FEATURE_ROUTES.dlrmsKhatian,
    title: "খতিয়ান খুঁজুন",
    copy: "বিভাগ, জেলা, উপজেলা ও মৌজা বেছে সরকারি প্রকাশিত খতিয়ান দেখুন।",
    action: "অনুসন্ধান শুরু করুন",
    icon: FileSearch,
  },
  {
    href: FEATURE_ROUTES.plotProfile,
    title: "জমির প্রোফাইল দেখুন",
    copy: "দাগ নম্বর দিয়ে খতিয়ানের মালিক-হিস্যা ও রাজউক ম্যাপের প্লট একসাথে।",
    action: "প্রোফাইল খুলুন",
    icon: LandPlot,
  },
  {
    href: FEATURE_ROUTES.landMeasurement,
    title: "জমি মাপুন",
    copy: "দৈর্ঘ্য-প্রস্থ দিন; শতাংশ, কাঠা, বিঘা ও একরে ফল পান।",
    action: "মাপ দিন",
    icon: Ruler,
  },
  {
    href: FEATURE_ROUTES.records,
    title: "হিস্যা হিসাব করুন",
    copy: "খতিয়ানের জমিতে প্রত্যেক মালিকের অংশ ও প্রাপ্য জমি বের করুন।",
    action: "হিসাব করুন",
    icon: Scale,
  },
];

export default function HeroSection() {
  const [darkPreview, setDarkPreview] = useState(false);
  return (
    <section className="landbd-hero landbd-reference-hero relative overflow-visible border-b border-[var(--border-color)]" data-preview-tone={darkPreview ? "dark" : "light"} aria-labelledby="landbd-home-title">
      <div className="relative mx-auto max-w-[1440px] px-6 pb-8 pt-8 lg:px-8 lg:pb-10 lg:pt-10">
        <div className="mb-4 flex justify-end"><button type="button" onClick={() => setDarkPreview(v => !v)} aria-pressed={darkPreview} className="landbd-secondary-button inline-flex items-center gap-2 px-4 py-2">{darkPreview ? <Sun size={20} aria-hidden /> : <Moon size={20} aria-hidden />}{darkPreview ? "লাইট প্রিভিউ" : "ডার্ক প্রিভিউ"}</button></div>
        <div className="grid gap-8 lg:grid-cols-[1.15fr_.85fr] lg:items-center">
          <div className="max-w-2xl">
            <p className="landbd-eyebrow">
              <Landmark size={18} aria-hidden="true" />
              বাংলায় ডিজিটাল ভূমি সেবা
            </p>
            <h1 id="landbd-home-title" className="landbd-display mt-4 text-[var(--foreground)]">
              জমির কাজ, <span className="text-[var(--primary)]">সহজে ও স্পষ্টভাবে</span>
            </h1>
            <p className="mt-5 max-w-xl text-[19px] leading-[1.8] text-[var(--muted-foreground)]">
              খতিয়ান অনুসন্ধান, জমির মাপ, হিস্যা ও ফরায়েজ হিসাব এবং মৌজা মানচিত্র — সহজ বাংলায়, ধাপে ধাপে।
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href={FEATURE_ROUTES.dlrmsKhatian} className="landbd-primary-button inline-flex min-h-12 items-center gap-2 px-5 py-3 font-bold"><FileSearch size={21} aria-hidden /> সেবা খুঁজুন</Link>
              <Link href={FEATURE_ROUTES.landMap} className="landbd-secondary-button inline-flex min-h-12 items-center gap-2 px-5 py-3 font-bold"><MapPinned size={21} aria-hidden /> ম্যাপ দেখুন</Link>
            </div>
            <div className="relative z-20 mt-6">
              <h2 className="mb-3 text-[20px] font-bold text-[var(--foreground)]">কী খুঁজছেন?</h2>
              <InteractiveCommandCenter />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2" aria-label="প্রধান কাজ">
            {PRIMARY_TASKS.map((task, index) => {
              const Icon = task.icon;
              return (
                <Link key={task.href} href={task.href} className="landbd-task-card group">
                  <span className="landbd-task-number" aria-hidden="true">{["১", "২", "৩", "৪"][index]}</span>
                  <span className="landbd-task-icon"><Icon size={26} aria-hidden="true" /></span>
                  <span className="min-w-0 flex-1">
                    <strong className="block text-[21px] leading-snug text-[var(--foreground)]">{task.title}</strong>
                    <span className="mt-1 block text-[16px] leading-7 text-[var(--muted-foreground)]">{task.copy}</span>
                    <span className="mt-2 inline-flex items-center gap-1.5 text-[16px] font-bold text-[var(--primary)]">
                      {task.action}
                      <ArrowRight size={17} className="transition group-hover:translate-x-1" aria-hidden="true" />
                    </span>
                  </span>
                </Link>
              );
            })}
          </div>
        </div>

        <ul className="landbd-trust-strip mt-10" aria-label="ব্যবহারের আগে জেনে নিন">
          <li><ShieldCheck size={20} aria-hidden="true" /> খতিয়ানের তথ্য সরকারি ডিএলআরএমএস-এর প্রকাশিত উৎস থেকে</li>
          <li><FileSearch size={20} aria-hidden="true" /> খতিয়ান অনুসন্ধান বিনামূল্যে</li>
          <li><Landmark size={20} aria-hidden="true" /> চূড়ান্ত সিদ্ধান্তের আগে ভূমি অফিসের মূল রেকর্ড যাচাই করুন</li>
        </ul>
      </div>
    </section>
  );
}
