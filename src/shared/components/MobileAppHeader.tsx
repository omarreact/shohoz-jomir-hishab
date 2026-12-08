"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, MapPinned, ShieldCheck, UserRound } from "lucide-react";
import { useAuth } from "@/src/modules/auth/hooks/useAuth";
import { isStaffRole } from "@/src/modules/auth/roles";
import { FEATURE_ROUTES, FEATURE_LABELS } from "@/src/shared/config/feature-routes";
import { NAV_SECTIONS, isFeatureRouteActive } from "@/src/shared/config/navigation";

/** Mobile header titles for the map pages, matching each page's own <title> (without " | LandBD").
 * /geospatial-map uses a shorter title so it fits the phone header bar. */
export const MAP_PAGE_MOBILE_TITLES: ReadonlyArray<readonly [route: string, title: string]> = [
  ["/geospatial-map", "জিআইএস ম্যাপ"],
  ["/mouza-map", "মৌজা ম্যাপ: প্রিভিউ ও ডাউনলোড"],
  ["/orthophoto", "অর্থোফটো ও জরিপ চিত্র"],
  ["/rajuk-test", "রাজউক প্লট যাচাই"],
];

export function mapPageMobileTitle(pathname: string): string | null {
  const match = MAP_PAGE_MOBILE_TITLES.find(([route]) => pathname === route || pathname.startsWith(`${route}/`));
  return match ? match[1] : null;
}

/** Native-style mobile app bar. Normal-flow except the full-screen GIS workspace. */
export default function MobileAppHeader() {
  const pathname = usePathname() || "/";
  const { user, isLoggedIn } = useAuth();
  const onMap = pathname.startsWith("/geospatial-map") || pathname.startsWith("/lios-map");
  const activeKey = NAV_SECTIONS.flatMap((section) => section.keys)
    .find((key) => isFeatureRouteActive(pathname, FEATURE_ROUTES[key]));
  const title = mapPageMobileTitle(pathname) ?? (pathname === "/"
    ? "LandBD"
    : pathname === FEATURE_ROUTES.allServices
      ? "সকল সেবা"
      : (activeKey ? FEATURE_LABELS[activeKey].bn : "LandBD"));
  const accountHref = isLoggedIn && isStaffRole(user?.role)
    ? FEATURE_ROUTES.admin
    : isLoggedIn ? FEATURE_ROUTES.home : FEATURE_ROUTES.login;

  return (
    <header
      className={[
        "landbd-mobile-appbar min-[1180px]:hidden print:hidden",
        onMap ? "absolute inset-x-0 top-0 z-[1150]" : "sticky top-0 z-[1150]",
      ].join(" ")}
    >
      <div className="mx-auto flex h-[4.25rem] max-w-[1600px] items-center gap-2.5 px-3 sm:px-4">
        <Link
          href="/"
          aria-label="ল্যান্ডবিডি হোম"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-[var(--brand-gold)] text-[var(--primary-foreground)] no-underline shadow-sm"
        >
          {onMap ? <MapPinned size={21} /> : <Home size={21} />}
        </Link>
        <div className="min-w-0 flex-1">
          <p className="hidden truncate text-[14px] text-[var(--muted-foreground)] sm:block">
            ল্যান্ডবিডি · ডিজিটাল ভূমি সেবা
          </p>
          <p className="truncate text-[19px] font-bold leading-tight text-[var(--foreground)]">{title}</p>
        </div>
        <Link
          href={accountHref}
          aria-label={isLoggedIn ? "আমার অ্যাকাউন্ট" : "লগইন"}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] border border-[var(--border-color)] bg-[var(--card-bg)] text-[var(--primary)] no-underline"
        >
          {isLoggedIn && isStaffRole(user?.role) ? <ShieldCheck size={21} /> : <UserRound size={21} />}
        </Link>
      </div>
    </header>
  );
}
