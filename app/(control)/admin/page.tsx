"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import CommerceKpis from "@/src/components/admin/CommerceKpis";
import {
  Activity,
  BarChart3,
  Blocks,
  Database,
  FileText,
  PenTool,
  RefreshCw,
  Users,
  Zap,
  Map,
} from "lucide-react";
import { useAuth } from "@/src/modules/auth/hooks/useAuth";
import { isAdminRole } from "@/src/modules/auth/roles";

type Tone = "green" | "amber" | "red" | "slate" | "blue";

type KpiCard = {
  title: string;
  value: string;
  helper: string;
  icon: typeof Users;
  tone: Tone;
};

type StatusRow = {
  name: string;
  detail: string;
  status: string;
  tone: Tone;
  href?: string;
};

type RajukDiagnose = {
  ok: boolean;
  authMode?: string;
  serverTokenGenerated?: boolean;
  portalTokenConfigured?: boolean;
  portalCredentialsConfigured?: boolean;
  serverTokenConfigured?: boolean;
  publicConfigFallback?: string;
  upstashConfigured?: boolean;
  error?: string;
  fix?: string;
  note?: string;
  checkedAt?: string;
};

const toneCard: Record<Tone, string> = {
  green:
    "bg-white dark:bg-slate-900 border border-emerald-500/25 border-l-4 border-l-emerald-500",
  amber:
    "bg-white dark:bg-slate-900 border border-amber-500/25 border-l-4 border-l-amber-500",
  red: "bg-white dark:bg-slate-900 border border-red-500/25 border-l-4 border-l-red-500",
  slate:
    "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 border-l-4 border-l-slate-400",
  blue: "bg-white dark:bg-slate-900 border border-blue-500/25 border-l-4 border-l-blue-500",
};

const tonePill: Record<Tone, string> = {
  green:
    "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
  amber:
    "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
  red: "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20",
  slate:
    "bg-slate-500/10 text-slate-600 dark:text-slate-300 border-slate-500/20",
  blue: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20",
};

const AUTH_MODE_BN: Record<string, string> = {
  "public-config": "পাবলিক config.json",
  "server-token": "সার্ভার টোকেন",
  "portal-token": "পোর্টাল টোকেন",
  "portal-credentials": "ইউজারনেম/পাসওয়ার্ড",
  none: "কোনো অথ নেই",
};

function KpiSkeleton() {
  return (
    <div className="min-w-0 rounded-xl p-4 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm animate-pulse">
      <div className="flex items-center justify-between gap-4">
        <div className="flex-1 space-y-3">
          <div className="h-3 w-24 max-w-full rounded-full bg-slate-200 dark:bg-slate-700" />
          <div className="h-8 w-16 rounded-lg bg-slate-200 dark:bg-slate-700" />
          <div className="h-3 w-28 max-w-full rounded-full bg-slate-200 dark:bg-slate-700" />
        </div>
        <div className="h-14 w-14 rounded-2xl bg-slate-200 dark:bg-slate-700" />
      </div>
    </div>
  );
}

function StatusSkeleton() {
  return (
    <div className="space-y-4">
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="rounded-2xl p-5 border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 animate-pulse flex justify-between gap-4"
        >
          <div className="space-y-2 flex-1">
            <div className="h-4 w-32 max-w-full rounded bg-slate-200 dark:bg-slate-700" />
            <div className="h-3 w-48 max-w-full rounded bg-slate-200 dark:bg-slate-700" />
          </div>
          <div className="h-8 w-20 rounded-full bg-slate-200 dark:bg-slate-700" />
        </div>
      ))}
    </div>
  );
}

export default function AdminDashboard() {
  const { user } = useAuth();
  const admin = isAdminRole(user?.role);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [kpis, setKpis] = useState<KpiCard[]>([]);
  const [statusRows, setStatusRows] = useState<StatusRow[]>([]);
  const [rajuk, setRajuk] = useState<RajukDiagnose | null>(null);

  const serviceCards = useMemo(() => {
    const all = [
      {
        title: "ব্লগ ম্যানেজমেন্ট",
        description: "পোস্ট তৈরি, সম্পাদনা ও প্রকাশ নিয়ন্ত্রণ করুন।",
        href: "/admin/blog",
        icon: PenTool,
        adminOnly: false,
      },
      {
        title: "কাস্টম পেজ",
        description: "স্থির পেজ ও কন্টেন্ট পরিচালনা করুন।",
        href: "/admin/custom-pages",
        icon: FileText,
        adminOnly: false,
      },
      {
        title: "ডেটা মনিটর",
        description: "Rajuk, Firebase ও LandBD API-র অবস্থা দেখুন।",
        href: "/admin/data-monitor",
        icon: BarChart3,
        adminOnly: true,
      },
      {
        title: "ইউজার ম্যানেজমেন্ট",
        description: "রোল ও অ্যাক্সেস নিয়ন্ত্রণ করুন।",
        href: "/admin/users",
        icon: Users,
        adminOnly: true,
      },
      {
        title: "সেটিংস",
        description: "সাইট কনফিগ ও রক্ষণাবেক্ষণ মোড।",
        href: "/admin/settings",
        icon: Database,
        adminOnly: true,
      },
    ];
    return all.filter((c) => (c.adminOnly ? admin : true));
  }, [admin]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/dashboard-kpis", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "ড্যাশবোর্ড ডেটা লোড হয়নি");

      let diagnose: RajukDiagnose | null = null;
      if (admin) {
        try {
          const dRes = await fetch("/api/rajuk/auth/diagnose", { cache: "no-store" });
          diagnose = (await dRes.json()) as RajukDiagnose;
          setRajuk(diagnose);
        } catch {
          setRajuk(null);
        }
      } else {
        setRajuk(null);
      }

      const blogCount =
        typeof data.blogCount === "number" ? data.blogCount : null;
      const pageCount =
        typeof data.pageCount === "number" ? data.pageCount : null;
      const userCount =
        typeof data.userCount === "number" ? data.userCount : null;
      const rajukSet = data.rajukTokenSet === true;
      const maintenance = data.maintenanceMode === true;
      const dbOk = data.database?.connected === true;
      const healthStatus = data.healthStatus as string | null;
      const latency =
        typeof data.database?.latency === "number"
          ? data.database.latency
          : null;

      const nextKpis: KpiCard[] = [];

      if (userCount != null) {
        nextKpis.push({
          title: "মোট ইউজার",
          value: userCount.toLocaleString("bn-BD"),
          helper: "রেজিস্টার্ড অ্যাকাউন্ট",
          icon: Users,
          tone: "blue",
        });
      }

      nextKpis.push({
        title: "ব্লগ পোস্ট",
        value: blogCount != null ? blogCount.toLocaleString("bn-BD") : "—",
        helper:
          pageCount != null
            ? `${pageCount.toLocaleString("bn-BD")} কাস্টম পেজ`
            : "কন্টেন্ট",
        icon: FileText,
        tone: "green",
      });

      if (diagnose) {
        const modeLabel =
          AUTH_MODE_BN[diagnose.authMode || ""] || diagnose.authMode || "—";
        nextKpis.push({
          title: "রাজউক অথ",
          value: diagnose.ok ? "সচল" : "ব্যর্থ",
          helper: modeLabel,
          icon: Map,
          tone: diagnose.ok ? "green" : "red",
        });
      } else if (data.rajukTokenSet != null) {
        nextKpis.push({
          title: "রাজউক টোকেন",
          value: rajukSet ? "সেট" : "নেই",
          helper: rajukSet ? "কনফিগার করা আছে" : "সেটিংস থেকে যোগ করুন",
          icon: Zap,
          tone: rajukSet ? "green" : "amber",
        });
      }

      if (healthStatus != null) {
        nextKpis.push({
          title: "সিস্টেম হেলথ",
          value:
            healthStatus === "healthy"
              ? "সচল"
              : healthStatus === "degraded"
                ? "দুর্বল"
                : "বন্ধ",
          helper:
            latency != null
              ? `DB ${latency} ms`
              : maintenance
                ? "রক্ষণাবেক্ষণ মোড চালু"
                : "Firestore",
          icon: Activity,
          tone:
            healthStatus === "healthy"
              ? "green"
              : healthStatus === "degraded"
                ? "amber"
                : "red",
        });
      }

      if (nextKpis.length < 2 && pageCount != null) {
        nextKpis.push({
          title: "কাস্টম পেজ",
          value: pageCount.toLocaleString("bn-BD"),
          helper: "সম্পাদনাযোগ্য পেজ",
          icon: FileText,
          tone: "slate",
        });
      }

      setKpis(nextKpis);

      if (data.database != null || data.rajukTokenSet != null || diagnose) {
        const rows: StatusRow[] = [
          {
            name: "Firebase / Firestore",
            detail: dbOk
              ? "ইউজার, ব্লগ ও সেটিংস সিঙ্ক সচল"
              : "ডাটাবেস সংযোগ যাচাই করুন",
            status: dbOk ? "সচল" : "সমস্যা",
            tone: dbOk ? "green" : "red",
            href: "/admin/data-monitor",
          },
        ];

        if (diagnose) {
          const modeLabel =
            AUTH_MODE_BN[diagnose.authMode || ""] || diagnose.authMode || "অজানা";
          rows.push({
            name: "RAJUK GIS অথ",
            detail: diagnose.ok
              ? `মোড: ${modeLabel} · টোকেন জেনারেট: ${diagnose.serverTokenGenerated ? "হ্যাঁ" : "না"}`
              : diagnose.error || "অথ ব্যর্থ — diagnose দেখুন",
            status: diagnose.ok ? "সচল" : "ব্যর্থ",
            tone: diagnose.ok ? "green" : "red",
            href: "/admin/data-monitor",
          });
        } else {
          rows.push({
            name: "Rajuk Token (Firestore)",
            detail: rajukSet
              ? "সাইট সেটিংসে টোকেন সংরক্ষিত"
              : "টোকেন সেট করা হয়নি",
            status: rajukSet ? "কনফিগারড" : "অনুপস্থিত",
            tone: rajukSet ? "green" : "amber",
            href: "/admin/settings",
          });
        }

        rows.push({
          name: "রক্ষণাবেক্ষণ মোড",
          detail: maintenance
            ? "পাবলিক সাইট লক থাকতে পারে"
            : "পাবলিক সাইট উন্মুক্ত",
          status: maintenance ? "চালু" : "বন্ধ",
          tone: maintenance ? "amber" : "green",
          href: "/admin/settings",
        });

        setStatusRows(rows);
      } else {
        setStatusRows([
          {
            name: "কন্টেন্ট ওয়ার্কস্পেস",
            detail: "ব্লগ ও কাস্টম পেজ সম্পাদনা করতে দ্রুত এক্সেস ব্যবহার করুন",
            status: "প্রস্তুত",
            tone: "green",
            href: "/admin/blog",
          },
        ]);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "লোড ব্যর্থ");
      setKpis([]);
      setStatusRows([]);
      setRajuk(null);
    } finally {
      setLoading(false);
    }
  }, [admin]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="min-w-0 space-y-6" data-admin-panel="true">
      <div className="flex flex-col items-start justify-between gap-5 rounded-2xl border border-[var(--border-color)] bg-white p-5 shadow-sm sm:p-6 2xl:flex-row 2xl:items-center">
        <div>
          <p className="mb-2 text-xs font-bold tracking-wide text-[var(--primary)]">অ্যাডমিন ওয়ার্কস্পেস / সারসংক্ষেপ</p>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--foreground)] mb-2 sm:text-3xl">
            অ্যাডমিন ড্যাশবোর্ড
          </h1>
          <p className="text-slate-500 dark:text-slate-400">
            {admin
              ? "ইউজার, কন্টেন্ট, RAJUK ও সিস্টেম স্বাস্থ্য — লাইভ ডেটা।"
              : "ব্লগ ও পেজ পরিচালনা — আপনার ওয়ার্কস্পেস।"}
            {user?.role ? (
              <span className="ml-2 text-xs font-semibold text-[#006a4e]">
                ({user.role})
              </span>
            ) : null}
          </p>
        </div>
        <div className="flex gap-3 flex-wrap">
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className="px-4 py-2.5 rounded-xl font-bold border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all shadow-sm inline-flex items-center gap-2 disabled:opacity-60"
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
            রিফ্রেশ
          </button>
          {admin && (
            <Link href="/admin/data-monitor" className="text-decoration-none">
              <span className="landbd-primary-button inline-flex min-h-11 items-center justify-center px-5 text-sm font-bold">ডেটা মনিটর</span>
            </Link>
          )}
          <Link href="/" className="text-decoration-none">
            <span className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--border-color)] bg-[var(--card-bg)] px-5 text-sm font-bold text-[var(--foreground)]">ওয়েবসাইটে যান</span>
          </Link>
        </div>
      </div>



      {error && (
        <div className="mb-6 rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300 flex items-center justify-between gap-3">
          <span>{error}</span>
          <button type="button" className="font-bold underline" onClick={() => void load()}>
            আবার চেষ্টা
          </button>
        </div>
      )}

      <section aria-label="সিস্টেমের মূল সূচক" aria-busy={loading} className="space-y-3">
        <h2 className="text-lg font-bold">সিস্টেমের মূল সূচক</h2>
        <div className="grid min-w-0 grid-cols-1 gap-3 min-[480px]:grid-cols-2 2xl:grid-cols-4">
        {loading
          ? [0, 1, 2, 3].map((i) => <KpiSkeleton key={i} />)
          : kpis.map((stat) => {
              const Icon = stat.icon;
              return (
                <div
                  key={stat.title}
                  className={`min-w-0 rounded-xl p-4 shadow-sm flex items-start justify-between gap-3 ${toneCard[stat.tone]}`}
                >
                  <div className="min-w-0">
                    <p className="mb-1 text-sm font-medium text-slate-500 dark:text-slate-400">
                      {stat.title}
                    </p>
                    <h2 className="text-2xl font-bold tabular-nums mb-1 text-slate-900 dark:text-white break-words">
                      {stat.value}
                    </h2>
                    <small className="font-medium text-slate-500 dark:text-slate-400">
                      {stat.helper}
                    </small>
                  </div>
                  <div className="shrink-0 bg-[#006a4e]/10 text-[#006a4e] p-2.5 rounded-lg">
                    <Icon size={22} />
                  </div>
                </div>
              );
            })}
        </div>
      </section>

      {admin && <CommerceKpis />}

      {admin && rajuk && !loading && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 shadow-sm">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Map size={20} className="text-[#006a4e]" />
                RAJUK ইন্টিগ্রেশন হেলথ
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                লাইভ অথ চেক · টোকেন মান কখনো দেখানো হয় না
                {rajuk.checkedAt
                  ? ` · ${new Date(rajuk.checkedAt).toLocaleString("bn-BD")}`
                  : ""}
              </p>
            </div>
            <span
              className={`shrink-0 rounded-full border px-4 py-1.5 text-sm font-bold ${tonePill[rajuk.ok ? "green" : "red"]}`}
            >
              {rajuk.ok ? "সচল" : "ব্যর্থ"}
            </span>
          </div>
          <dl className="mt-5 grid min-w-0 gap-3 sm:grid-cols-2 2xl:grid-cols-3 text-sm">
            <div className="rounded-xl bg-slate-50 dark:bg-slate-950/50 px-4 py-3 border border-slate-100 dark:border-slate-800">
              <dt className="text-slate-500 dark:text-slate-400">অথ মোড</dt>
              <dd className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                {AUTH_MODE_BN[rajuk.authMode || ""] || rajuk.authMode || "—"}
              </dd>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-950/50 px-4 py-3 border border-slate-100 dark:border-slate-800">
              <dt className="text-slate-500 dark:text-slate-400">সার্ভার টোকেন</dt>
              <dd className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                {rajuk.serverTokenGenerated ? "জেনারেট সফল" : "না"}
              </dd>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-950/50 px-4 py-3 border border-slate-100 dark:border-slate-800">
              <dt className="text-slate-500 dark:text-slate-400">Env টোকেন / ক্রেডেনশিয়াল</dt>
              <dd className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                {[
                  rajuk.serverTokenConfigured && "server",
                  rajuk.portalTokenConfigured && "portal",
                  rajuk.portalCredentialsConfigured && "user/pass",
                ]
                  .filter(Boolean)
                  .join(", ") || "শুধু public config"}
              </dd>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-950/50 px-4 py-3 border border-slate-100 dark:border-slate-800">
              <dt className="text-slate-500 dark:text-slate-400">Upstash Redis</dt>
              <dd className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                {rajuk.upstashConfigured ? "কনফিগারড" : "অফ"}
              </dd>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-950/50 px-4 py-3 border border-slate-100 dark:border-slate-800 sm:col-span-2">
              <dt className="text-slate-500 dark:text-slate-400">পাবলিক কনফিগ ফলব্যাক</dt>
              <dd className="mt-0.5 font-mono text-xs font-semibold text-slate-900 dark:text-white break-all">
                {rajuk.publicConfigFallback || "—"}
              </dd>
            </div>
          </dl>
          {rajuk.error && (
            <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
              {rajuk.error}
              {rajuk.fix ? ` — ${rajuk.fix}` : ""}
            </p>
          )}
          {rajuk.note && !rajuk.error && (
            <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">{rajuk.note}</p>
          )}
          <div className="mt-4 flex flex-wrap gap-3">
            <Link
              href="/geospatial-map"
              className="text-sm font-semibold text-[#006a4e] no-underline hover:underline"
            >
              রাজউক GIS ম্যাপ খুলুন →
            </Link>
            <Link
              href="/admin/data-monitor"
              className="text-sm font-semibold text-[#006a4e] no-underline hover:underline"
            >
              ডেটা মনিটর →
            </Link>
          </div>
        </div>
      )}

      <div className="grid min-w-0 grid-cols-1 2xl:grid-cols-3 gap-4">
        <div className="min-w-0 2xl:col-span-2">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm h-full p-4 sm:p-6">
            <div className="mb-4">
              <h2 className="font-bold text-xl text-slate-900 dark:text-white mb-2">
                {admin ? "সিস্টেম অবস্থা" : "কাজের সারাংশ"}
              </h2>
              <p className="text-slate-500 dark:text-slate-400 mb-0">
                {admin
                  ? "Firebase, রাজউক ও রক্ষণাবেক্ষণ — বিস্তারিত লিংক সহ।"
                  : "কন্টেন্ট ওয়ার্কস্পেসের দ্রুত অবস্থা।"}
              </p>
            </div>

            {loading ? (
              <StatusSkeleton />
            ) : (
              <div className="space-y-4">
                {statusRows.map((row) => {
                  const inner = (
                    <div className="bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800 rounded-xl p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-[#006a4e]/40 transition-colors">
                      <div>
                        <div className="font-bold text-slate-900 dark:text-white mb-1 text-lg">
                          {row.name}
                        </div>
                        <div className="text-slate-500 dark:text-slate-400 text-sm">
                          {row.detail}
                          {row.href ? (
                            <span className="ml-2 text-[#006a4e] font-semibold text-xs">
                              বিস্তারিত →
                            </span>
                          ) : null}
                        </div>
                      </div>
                      <span
                        className={`px-4 py-2 rounded-full font-bold text-sm shrink-0 border ${tonePill[row.tone]}`}
                      >
                        {row.status}
                      </span>
                    </div>
                  );
                  return row.href ? (
                    <Link key={row.name} href={row.href} className="block no-underline">
                      {inner}
                    </Link>
                  ) : (
                    <div key={row.name}>{inner}</div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="min-w-0 2xl:col-span-1">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm h-full p-4 sm:p-6">
            <div className="flex items-center gap-3 mb-4">
              <Blocks size={24} className="text-[#006a4e]" />
              <h2 className="font-bold text-xl text-slate-900 dark:text-white mb-0">
                দ্রুত এক্সেস
              </h2>
            </div>

            <div className="space-y-4">
              {serviceCards.map((item) => {
                const Icon = item.icon;
                return (
                  <Link key={item.title} href={item.href} className="block group">
                    <div className="bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800 rounded-xl p-3 sm:p-4 flex items-center justify-between group-hover:border-[#006a4e]/50 transition-colors">
                      <div>
                        <div className="font-bold text-slate-900 dark:text-white mb-1 group-hover:text-[#006a4e] transition-colors">
                          {item.title}
                        </div>
                        <div className="text-slate-500 dark:text-slate-400 text-sm">
                          {item.description}
                        </div>
                      </div>
                      <Icon
                        size={24}
                        className="text-slate-400 group-hover:text-[#006a4e] transition-colors shrink-0 ml-4"
                      />
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
