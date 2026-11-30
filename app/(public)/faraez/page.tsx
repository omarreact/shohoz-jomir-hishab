"use client";
import MobilePageIntro from "@/src/shared/components/MobilePageIntro";
import ServicePaywallGate from "@/src/components/services/ServicePaywallGate";

import { useState } from "react";
import dynamic from "next/dynamic";
import { Calculator, HelpCircle, ChevronDown, ChevronUp, MapPinned, ShieldCheck, Trash2 } from "lucide-react";
import AssetInput from "@/src/features/faraez/components/AssetInput";
import FamilyTreeInput from "@/src/features/faraez/components/FamilyTreeInput";
import { useFaraezCalculator } from "@/src/features/faraez/hooks/useFaraezCalculator";
import LatestBlogs from "@/src/shared/components/LatestBlogs";
import HeroBanner from "@/src/shared/ui/HeroBanner";
import { Card, CardContent } from "@/src/shared/ui/Card";

const FaraezResult = dynamic(() => import("@/src/features/faraez/components/FaraezResult"), {
  ssr: false,
  loading: () => (
    <div className="mt-4 p-5 text-center">
      <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-[var(--primary)] border-t-transparent" />
      <p className="mt-4 font-bold text-[var(--muted-foreground)]">বন্টননামা প্রস্তুত করা হচ্ছে...</p>
    </div>
  ),
});

export default function FaraezPage() {
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [unsupportedDescendants, setUnsupportedDescendants] = useState(false);
  const {
    religion,
    setReligion,
    gender,
    setGender,
    assets,
    setAssets,
    gisPlot,
    heirs,
    setHeirs,
    results,
    errorMessage,
    exportRef,
    calculate,
    clearCalculation,
  } = useFaraezCalculator();

  return (
    <ServicePaywallGate serviceId="faraez">
      <MobilePageIntro eyebrow="উত্তরাধিকার হিসাব" title="ফারায়েজ বণ্টন" description="সম্পত্তির পরিমাণ, ওয়ারিশ ও প্রযোজ্য তথ্য দিয়ে অংশ হিসাব করুন।" />
      <div className="hidden md:block"><HeroBanner
        align="center"
        badge="উত্তরাধিকার ক্যালকুলেটর"
        title={<><span>স্মার্ট </span><span className="accent-text">ফারায়েজ</span><span> ও বন্টন</span></>}
        description="ওয়ারিশ ও সম্পদের তথ্য দিয়ে উত্তরাধিকারী অংশের সহায়ক হিসাব করুন।"
        pattern="none"
      /></div>

      <div className="landbd-service-workspace mx-auto max-w-7xl px-3 py-5 sm:px-6 sm:py-12 lg:px-8 fade-in visible">
        <div className="mx-auto max-w-6xl">
          <div className="mb-5 grid gap-2 sm:grid-cols-3" aria-label="ফারায়েজ হিসাবের ধাপ">
            {[
              ["১", "মূল তথ্য", true],
              ["২", "ওয়ারিশ", true],
              ["৩", "বণ্টন", results.length > 0],
            ].map(([number, label, complete]) => (
              <div
                key={String(label)}
                className={`flex items-center gap-3 rounded-[12px] border px-3 py-2.5 ${
                  complete
                    ? "border-[color-mix(in_srgb,var(--primary)_20%,var(--border-color))] bg-[var(--brand-green-faint)]"
                    : "border-[var(--border-color)] bg-white"
                }`}
              >
                <span className={`flex h-8 w-8 items-center justify-center rounded-lg text-xs font-black ${
                  complete ? "bg-[var(--primary)] text-white" : "bg-[var(--muted)] text-[var(--muted-foreground)]"
                }`}>{number}</span>
                <span>
                  <span className="block text-sm font-extrabold uppercase tracking-wide text-[var(--muted-foreground)]">ধাপ {number}</span>
                  <strong className="block text-base text-[var(--foreground)]">{label}</strong>
                </span>
              </div>
            ))}
          </div>

          <Card className="mb-8 overflow-hidden">
            <button
              type="button"
              aria-expanded={isGuideOpen}
              aria-controls="faraez-usage-guide"
              onClick={() => setIsGuideOpen((value) => !value)}
              className="flex w-full items-center justify-between p-5 text-left font-bold text-foreground transition-colors hover:bg-muted/50 focus:outline-none"
            >
              <div className="flex items-center"><HelpCircle size={20} className="mr-3 text-primary" /> কীভাবে ব্যবহার করবেন? (নির্দেশিকা)</div>
              {isGuideOpen ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
            </button>
            {isGuideOpen ? (
              <div id="faraez-usage-guide" className="border-t border-border bg-muted/30 p-5 leading-relaxed text-muted-foreground">
                <ol className="ml-2 list-inside list-decimal space-y-2">
                  <li>প্রথমে <strong className="text-foreground">ধর্ম এবং মৃত ব্যক্তির লিঙ্গ</strong> নির্বাচন করুন।</li>
                  <li>তালিকা থেকে মৃত ব্যক্তির <strong className="text-foreground">ওয়ারিশদের সংখ্যা</strong> নির্ধারণ করুন।</li>
                  <li><strong className="text-foreground">সম্পত্তির বিবরণ</strong> অংশে জমি, স্বর্ণ বা নগদ অর্থ দিন।</li>
                  <li>সবশেষে <strong className="text-foreground">সম্পত্তি বন্টন করুন</strong> বাটনে ক্লিক করুন।</li>
                </ol>
              </div>
            ) : null}
          </Card>

          {gisPlot ? (
            <Card className="mb-8 border-primary/30 bg-primary/5">
              <CardContent className="p-5">
                <div className="flex items-start gap-3">
                  <ShieldCheck className="mt-0.5 text-primary" size={22} />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 font-bold text-foreground"><MapPinned size={16} /> মানচিত্র থেকে নির্বাচিত প্লট</div>
                    <p className="mt-1 text-sm text-muted-foreground">এই জমির পরিমাণ সার্ভার-যাচাইকৃত জিআইএস প্লট থেকে এসেছে এবং লক করা আছে।</p>
                    <div className="mt-4 grid grid-cols-2 gap-3 text-sm md:grid-cols-4">
                      <div><span className="text-muted-foreground">প্লট আইডি</span><div className="font-bold">{gisPlot.plot.plotId}</div></div>
                      <div><span className="text-muted-foreground">আরএস</span><div className="font-bold">{gisPlot.plot.rs || "—"}</div></div>
                      <div><span className="text-muted-foreground">জমি (শতাংশ)</span><div className="font-bold text-primary">{gisPlot.plot.a}</div></div>
                      <div><span className="text-muted-foreground">উৎস</span><div className="font-bold">মানচিত্র</div></div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ) : null}

          <Card className="mb-8">
            <CardContent className="flex flex-col justify-between gap-6 p-4 sm:p-6 md:flex-row">
              <div className="flex-1">
                <label className="mb-3 block text-sm font-bold uppercase tracking-wider text-muted-foreground">ধর্ম (আইন)</label>
                <div className="flex rounded-[12px] border border-border bg-[var(--canvas)] p-1">
                  <button type="button" aria-pressed={religion === "muslim"} onClick={() => setReligion("muslim")} className={`flex-1 rounded-[10px] min-h-11 px-3 py-2 text-base font-bold transition-colors ${religion === "muslim" ? "bg-primary text-primary-foreground shadow-[var(--shadow-xs)]" : "text-muted-foreground"}`}>মুসলিম</button>
                  <button type="button" aria-pressed={religion === "hindu"} onClick={() => setReligion("hindu")} className={`flex-1 rounded-[10px] min-h-11 px-3 py-2 text-base font-bold transition-colors ${religion === "hindu" ? "bg-primary text-primary-foreground shadow-[var(--shadow-xs)]" : "text-muted-foreground"}`}>হিন্দু (দায়ভাগ)</button>
                </div>
              </div>
              <div className="flex-1">
                <label className="mb-3 block text-sm font-bold uppercase tracking-wider text-muted-foreground">মৃত ব্যক্তির লিঙ্গ</label>
                <div className="flex rounded-[12px] border border-border bg-[var(--canvas)] p-1">
                  <button type="button" aria-pressed={gender === "male"} onClick={() => { if (gender === "male") return; setGender("male"); setHeirs((value) => ({ ...value, spouse: 0 })); }} className={`flex-1 rounded-[10px] min-h-11 px-3 py-2 text-base font-bold transition-colors ${gender === "male" ? "bg-foreground text-background shadow-[var(--shadow-xs)]" : "text-muted-foreground"}`}>পুরুষ</button>
                  <button type="button" aria-pressed={gender === "female"} onClick={() => { if (gender === "female") return; setGender("female"); setHeirs((value) => ({ ...value, spouse: 0 })); }} className={`flex-1 rounded-[10px] min-h-11 px-3 py-2 text-base font-bold transition-colors ${gender === "female" ? "bg-foreground text-background shadow-[var(--shadow-xs)]" : "text-muted-foreground"}`}>মহিলা</button>
                </div>
              </div>
            </CardContent>
          </Card>

          {religion === "muslim" && <section className="mb-5 rounded-xl border border-[var(--border-color)] bg-white p-4 text-sm leading-7"><h2 className="font-bold text-[var(--primary)]">উত্তরাধিকার হিসাবের বিধি ও সীমাবদ্ধতা</h2><p>নির্ধারিত অংশ, আসাবা, আউল ও রদ নীতির ধারণার জন্য <a href="https://uttoradhikar.gov.bd/" target="_blank" rel="noreferrer" className="font-semibold text-[var(--primary)] underline">সরকারি উত্তরাধিকার ক্যালকুলেটর</a> দেখুন। মৃত পুত্র বা কন্যার বংশধর, পুত্রের পুত্র বা কন্যা এবং অন্যান্য জটিল ক্ষেত্রে এই সংস্করণে পূর্ণ সমর্থন নেই। এই ধরনের ওয়ারিশ থাকলে সরল হিসাবকে চূড়ান্ত বণ্টন হিসেবে ব্যবহার করবেন না।</p><label className="mt-3 flex items-start gap-2 font-semibold"><input type="checkbox" className="mt-1" checked={unsupportedDescendants} onChange={event => { setUnsupportedDescendants(event.target.checked); setHeirs(value => ({ ...value })); }} /> পুত্রের পুত্র/কন্যা বা মৃত সন্তানের জীবিত বংশধর আছেন</label>{unsupportedDescendants && <p role="alert" className="mt-2 font-bold text-rose-700">এই ক্ষেত্রে সম্পূর্ণ ওয়ারিশ শাখা সমর্থিত না হওয়ায় হিসাব বন্ধ রাখা হয়েছে।</p>}</section>}
          <div className="space-y-5">
            <FamilyTreeInput heirs={heirs} setHeirs={setHeirs} gender={gender} />
            <AssetInput assets={assets} setAssets={setAssets} landLocked={Boolean(gisPlot)} />
          </div>

          <div className="mb-8 mt-12 flex flex-col justify-center gap-3 text-center sm:flex-row">
            <button type="button" onClick={calculate} disabled={religion === "muslim" && unsupportedDescendants} className="landbd-primary-button disabled:opacity-50 flex min-h-12 items-center justify-center px-8 py-3.5 text-base font-black"><Calculator size={24} className="mr-3" /> সম্পত্তি বন্টন করুন</button>
            <button type="button" onClick={() => { setUnsupportedDescendants(false); clearCalculation(); }} className="landbd-secondary-button flex min-h-12 items-center justify-center px-6 py-3.5 font-bold text-[var(--muted-foreground)]"><Trash2 size={20} className="mr-2" /> হিসাব পরিষ্কার করুন</button>
          </div>

          {errorMessage ? (
            <div role="alert" aria-live="assertive" className="mb-5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-bold leading-7 text-rose-800">
              <p className="mb-2 font-black">হিসাব করার আগে তথ্য ঠিক করুন</p>
              <p>{errorMessage}</p>
            </div>
          ) : null}

          {results.length > 0 ? (
            <div className="mt-12 fade-in visible">
              <FaraezResult results={results} exportRef={exportRef} religion={religion} />
            </div>
          ) : null}
        </div>

        <div className="mt-20 hidden md:block"><LatestBlogs /></div>
      </div>
    </ServicePaywallGate>
  );
}
