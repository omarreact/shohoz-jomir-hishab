"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  ChevronRight,
  FileText,
  Globe,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  MapPin,
  PenTool,
  QrCode,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { Button } from "@/src/shared/ui/button";
import { useAuth } from "@/src/modules/auth/hooks/useAuth";
import { isStaffRole } from "@/src/modules/auth/roles";
import { getAdminNavigationRoles } from "@/src/shared/routing/route-registry";

type NavItem = {
  name: string;
  path: string;
  icon: React.ComponentType<{ size?: number | string; className?: string }>;
  roles: string[];
};

const ALL_NAV_ITEMS: NavItem[] = [
  { name: "ড্যাশবোর্ড", path: "/admin", icon: LayoutDashboard, roles: [...getAdminNavigationRoles("/admin")] },
  { name: "ব্লগ ম্যানেজমেন্ট", path: "/admin/blog", icon: PenTool, roles: [...getAdminNavigationRoles("/admin/blog")] },
  { name: "কাস্টম পেজ", path: "/admin/custom-pages", icon: FileText, roles: [...getAdminNavigationRoles("/admin/custom-pages")] },
  { name: "ইউজার ম্যানেজমেন্ট", path: "/admin/users", icon: Users, roles: [...getAdminNavigationRoles("/admin/users")] },
  { name: "অপারেশন ও স্বাস্থ্য", path: "/admin/operations", icon: BarChart3, roles: [...getAdminNavigationRoles("/admin/operations")] },
  { name: "ডেটা মনিটর", path: "/admin/data-monitor", icon: BarChart3, roles: [...getAdminNavigationRoles("/admin/data-monitor")] },
  { name: "মানচিত্র ভিজিটর", path: "/admin/map-visits", icon: MapPin, roles: [...getAdminNavigationRoles("/admin/map-visits")] },
  { name: "QR ভেরিফিকেশন", path: "/admin/qr-verification", icon: QrCode, roles: [...getAdminNavigationRoles("/admin/qr-verification")] },
  { name: "পেইজ অ্যাক্সেস", path: "/admin/page-access", icon: ShieldAlert, roles: [...getAdminNavigationRoles("/admin/page-access")] },
  { name: "অডিট লগ", path: "/admin/audit-log", icon: History, roles: [...getAdminNavigationRoles("/admin/audit-log")] },
  { name: "জাতীয় পরিচয়পত্র যাচাই", path: "/admin/nid-verification", icon: ShieldCheck, roles: [...getAdminNavigationRoles("/admin/nid-verification")] },
  { name: "টেস্ট এপিআই", path: "/admin/test-api", icon: Globe, roles: [...getAdminNavigationRoles("/admin/test-api")] },
  { name: "কনটেন্ট CMS", path: "/admin/cms", icon: FileText, roles: [...getAdminNavigationRoles("/admin/cms")] },
  { name: "বিক্রয় ও অর্ডার", path: "/admin/orders", icon: BarChart3, roles: [...getAdminNavigationRoles("/admin/orders")] },
  { name: "সেবা ও মূল্য", path: "/admin/services", icon: BarChart3, roles: [...getAdminNavigationRoles("/admin/services")] },
  { name: "পেমেন্ট গেটওয়ে", path: "/admin/settings/payment", icon: Settings, roles: [...getAdminNavigationRoles("/admin/settings/payment")] },
  { name: "নিরাপত্তা", path: "/admin/security", icon: ShieldAlert, roles: [...getAdminNavigationRoles("/admin/security")] },
  { name: "সেটিংস", path: "/admin/settings", icon: Settings, roles: [...getAdminNavigationRoles("/admin/settings")] },
];

const NAV_GROUPS = [
  { title: "ওয়ার্কস্পেস", paths: ["/admin", "/admin/users", "/admin/operations"] },
  { title: "কন্টেন্ট ও প্রকাশনা", paths: ["/admin/blog", "/admin/custom-pages", "/admin/cms"] },
  { title: "জিআইএস ও যাচাই", paths: ["/admin/data-monitor", "/admin/map-visits", "/admin/qr-verification", "/admin/nid-verification", "/admin/test-api"] },
  { title: "বাণিজ্য", paths: ["/admin/orders", "/admin/services", "/admin/settings/payment"] },
  { title: "সিস্টেম ও নিরাপত্তা", paths: ["/admin/page-access", "/admin/audit-log", "/admin/security", "/admin/settings"] },
] as const;

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const [showAllModules, setShowAllModules] = useState(false);
  const [adminQuery, setAdminQuery] = useState("");
  const pathname = usePathname();
  const router = useRouter();
  const { user, isLoggedIn, loading: authChecking, logout } = useAuth();

  useEffect(() => {
    if (authChecking) return;
    if (!isLoggedIn) {
      router.replace("/login?from=" + encodeURIComponent(pathname || "/admin"));
      return;
    }
    if (user?.role && !isStaffRole(user.role)) {
      router.replace("/403");
    }
  }, [authChecking, isLoggedIn, pathname, router, user?.role]);

  const userRole = user?.role ?? null;
  const userName = user?.name ?? user?.email?.split("@")[0] ?? "";
  const navItems = useMemo(() => {
    if (!userRole) return [];
    return ALL_NAV_ITEMS.filter((item) => item.roles.includes(userRole));
  }, [userRole]);

  const isCurrent = (path: string) =>
    pathname === path || (path !== "/admin" && pathname.startsWith(path + "/"));

  const activeItem = [...navItems].sort((a, b) => b.path.length - a.path.length).find((item) => isCurrent(item.path));
  const currentTitle = activeItem?.name ?? "ড্যাশবোর্ড";

  const query = adminQuery.trim().toLowerCase();
  const visibleItems = navItems.filter((item) =>
    !query || (item.name + " " + item.path).toLowerCase().includes(query),
  );

  function closeInlineNavigation() {
    setShowAllModules(false);
    setAdminQuery("");
  }

  async function handleLogout() {
    await logout();
    router.replace("/login");
  }

  if (authChecking || !isLoggedIn || (userRole && !isStaffRole(userRole))) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--background)]">
        <div className="h-9 w-9 animate-spin rounded-full border-4 border-[var(--brand-gold-soft)] border-t-[var(--brand-gold)]" />
      </div>
    );
  }

  return (
    <div className="landbd-admin-shell flex min-h-[100dvh] min-w-0 flex-col bg-[#f3f6f4] text-[var(--foreground)]">
      <a href="#admin-content" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-white focus:p-3">মূল কন্টেন্টে যান</a>
      <header className="sticky top-0 z-30 flex h-16 min-w-0 items-center justify-between gap-2 border-b border-[var(--border-color)] bg-white px-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <button type="button" onClick={() => setShowAllModules(open => !open)}
            aria-label={showAllModules ? "মডিউল বন্ধ করুন" : "মডিউল খুলুন"}
            aria-controls="admin-module-grid" aria-expanded={showAllModules}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--border-color)] hover:bg-[var(--muted)] lg:hidden">
            {showAllModules ? <X size={20} /> : <Menu size={20} />}
          </button>
          <Link href="/admin" onClick={closeInlineNavigation} aria-label="LandBD Admin ড্যাশবোর্ড"
            className="flex min-w-0 items-center gap-2 no-underline lg:w-[15rem]">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--primary)] text-white"><ShieldCheck size={22}/></span>
            <span className="hidden min-w-0 sm:block">
              <span className="block text-lg font-black leading-tight text-[var(--foreground)]">LandBD</span>
              <span className="block text-xs font-semibold leading-tight text-[var(--muted-foreground)]">অ্যাডমিন কনসোল</span>
            </span>
          </Link>
          <div className="flex min-w-0 items-center gap-2 border-l border-[var(--border-color)] pl-3">
            <span className="hidden text-sm text-[var(--muted-foreground)] xl:inline">ওয়ার্কস্পেস</span>
            <ChevronRight size={16} className="hidden shrink-0 text-slate-400 xl:block"/>
            <span className="truncate text-sm font-bold sm:text-base">{currentTitle}</span>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <Link href="/" aria-label="লাইভ সাইট" title="লাইভ সাইট" className="inline-flex h-10 items-center gap-2 rounded-lg border border-[var(--border-color)] px-2.5 text-sm font-semibold text-[var(--foreground)] no-underline hover:bg-[var(--muted)]"><Globe size={17}/><span className="hidden md:inline">লাইভ সাইট</span></Link>
          <div className="flex min-w-0 items-center gap-2 border-l border-[var(--border-color)] pl-2 sm:pl-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--brand-green-soft)] font-bold text-[var(--primary)]" aria-hidden="true">{userName.charAt(0).toUpperCase() || "A"}</span>
            <div className="hidden max-w-36 min-w-0 md:block"><p className="truncate text-sm font-bold" title={userName}>{userName}</p><p className="truncate text-xs text-[var(--muted-foreground)]">{userRole}</p></div>
          </div>
          <Button type="button" variant="ghost" onClick={handleLogout} className="h-10 min-w-10 px-2 text-red-600 hover:bg-red-50 hover:text-red-700" aria-label="লগআউট" title="লগআউট"><LogOut size={18}/><span className="hidden xl:inline">লগআউট</span></Button>
        </div>
      </header>

      <div className="grid min-w-0 flex-1 grid-cols-1 items-start lg:grid-cols-[16rem_minmax(0,1fr)]">
        <aside id="admin-module-grid" className={`${showAllModules ? "block" : "hidden"} min-w-0 border-b border-[var(--border-color)] bg-white lg:sticky lg:top-16 lg:block lg:h-[calc(100dvh-4rem)] lg:overflow-y-auto lg:border-r lg:border-b-0`} aria-label="অ্যাডমিন সাইডবার">
          <div className="space-y-5 p-3 sm:p-4">
            <div className="flex items-center gap-2 rounded-xl border border-[var(--border-color)] bg-[#f5f8f6] px-3 focus-within:ring-2 focus-within:ring-[var(--primary)]/30">
              <Search size={17} className="shrink-0 text-[var(--muted-foreground)]"/>
              <label htmlFor="admin-module-query" className="sr-only">অ্যাডমিন মডিউল খুঁজুন</label>
              <input id="admin-module-query" type="search" autoComplete="off" value={adminQuery} onChange={event=>setAdminQuery(event.target.value)} placeholder="মডিউল খুঁজুন…" className="h-11 min-w-0 w-full bg-transparent text-sm outline-none placeholder:text-[var(--muted-foreground)]"/>
            </div>
            <nav aria-label="অ্যাডমিন মডিউল" className="space-y-5">
              {NAV_GROUPS.map(group => {
                const items = group.paths.flatMap(path => visibleItems.filter(item => item.path === path));
                if (!items.length) return null;
                return <section key={group.title} className="space-y-1">
                  <h2 className="px-3 pb-1 text-xs font-bold text-[var(--muted-foreground)]">{group.title}</h2>
                  {items.map(item => {
                    const Icon = item.icon;
                    const selected = activeItem?.path === item.path;
                    return <Link key={item.path} href={item.path} onClick={closeInlineNavigation} aria-current={selected ? "page" : undefined}
                      className={`flex min-h-11 min-w-0 items-center gap-3 rounded-lg border px-3 py-2 text-sm font-semibold no-underline transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] ${selected ? "border-[var(--brand-green-soft)] bg-[var(--brand-green-soft)] text-[var(--primary)]" : "border-transparent text-[var(--brand-ink-soft)] hover:bg-[var(--brand-green-faint)] hover:text-[var(--primary)]"}`}>
                      <Icon size={18} className="shrink-0"/><span className="min-w-0 flex-1 break-words">{item.name}</span>{selected && <ChevronRight size={15} className="shrink-0"/>}
                    </Link>;
                  })}
                </section>;
              })}
              {!visibleItems.length && <p role="status" className="px-3 text-sm text-[var(--muted-foreground)]">কোনো মডিউল পাওয়া যায়নি</p>}
            </nav>
          </div>
          <div className="border-t border-[var(--border-color)] p-4 text-xs text-[var(--muted-foreground)]">LandBD · ভূমি ব্যবস্থাপনা</div>
        </aside>
        <main id="admin-content" className="min-w-0 w-full max-w-[100rem] justify-self-center p-3 sm:p-6 xl:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
