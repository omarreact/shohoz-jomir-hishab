"use client";

import { useEffect, useState } from "react";
import { loadWaybackReleases, type WaybackLoadSource } from "./waybackConfig";
import { FALLBACK_WAYBACK_RELEASES, sortReleases, type WaybackRelease } from "./waybackReleases";

const FALLBACK_SORTED = sortReleases(FALLBACK_WAYBACK_RELEASES);

/** Release list for the selector: starts with the bundled list, upgrades to the live config. */
export function useWaybackReleases(enabled = true): {
  releases: WaybackRelease[];
  source: WaybackLoadSource | "loading";
} {
  const [state, setState] = useState<{ releases: WaybackRelease[]; source: WaybackLoadSource | "loading" }>({
    releases: FALLBACK_SORTED,
    source: "loading",
  });

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    void loadWaybackReleases().then((result) => {
      if (!cancelled) setState(result);
    });
    return () => {
      cancelled = true;
    };
  }, [enabled]);

  return state;
}
