"use client";

import { landRecordsApi } from "@/src/features/land-records/api";
import type { RajukPlotCollection, RajukPlotFeature } from "@/src/types/rajuk-runtime";
import { dagListContains, findDlrmsDag, joinRajukPlots, normalizeDagKey, normalizeJlKey, type MatchStatus } from "./plot-join";
import type { DlrmsKhatianMatch, DlrmsSide, PlotIdentity, RajukSide } from "./types";

const MAX_FULL_KHATIANS = 4;

/**
 * DLRMS side — real endpoints only:
 *   GET /api/land-records/khatians?surveyKey&jlNumberId&dagNumber   (index filtered by dag)
 *   GET /api/land-records/full-khatian/{survey}/{id}?dagNumber…        (owners, shares, dag rows)
 */
export async function fetchDlrmsSide(input: {
  identity: PlotIdentity;
  jlNumberId: number;
  mouzaId?: number;
  divisionBbsCode?: string;
  districtBbsCode?: string;
  upazilaBbsCode?: string;
}): Promise<DlrmsSide> {
  const dag = normalizeDagKey(input.identity.dag);
  const page = await landRecordsApi.khatians({
    surveyKey: input.identity.surveyKey,
    jlNumberId: input.jlNumberId,
    page: 1,
    pageSize: 20,
    dagNumber: dag,
  });
  // DLRMS' own dag filter is authoritative for the index; when the compact DAGS
  // column is filled we additionally drop rows that clearly do not list the dag.
  const items = page.items.filter((row) => !row.DAGS?.trim() || dagListContains(row.DAGS, dag));
  if (!items.length) return { status: "not_found", khatians: [], totalHits: 0 };

  const khatians: DlrmsKhatianMatch[] = await Promise.all(
    items.slice(0, MAX_FULL_KHATIANS).map(async (row): Promise<DlrmsKhatianMatch> => {
      try {
        const full = await landRecordsApi.fullKhatian(input.identity.surveyKey, row.ID, {
          dagNumber: dag,
          jlNumberId: input.jlNumberId,
          mouzaId: input.mouzaId,
          divisionBbsCode: input.divisionBbsCode,
          districtBbsCode: input.districtBbsCode,
          upazilaBbsCode: input.upazilaBbsCode,
          sourceMode: "enriched",
        });
        const dagRow = findDlrmsDag(full.dags, dag);
        return {
          khatianId: row.ID,
          khatianNo: full.base.KHATIAN_NO || row.KHATIAN_NO,
          owners: full.owners,
          dag: dagRow,
          totalLandRaw: full.base.TOTAL_LAND || row.TOTAL_LAND,
          full,
          dagConfirmed: Boolean(dagRow) || dagListContains(full.base.DAGS, dag),
        };
      } catch (error) {
        return {
          khatianId: row.ID,
          khatianNo: row.KHATIAN_NO,
          owners: row.OWNERS ? row.OWNERS.split(/[,،]/).map((name, i) => ({ occurrence: i + 1, name: name.trim(), source: "DLRMS_PUBLIC" as const })).filter((o) => o.name && !/^\.+$/.test(o.name)) : [],
          totalLandRaw: row.TOTAL_LAND,
          dagConfirmed: false,
          error: error instanceof Error ? error.message : "পূর্ণ খতিয়ান লোড হয়নি",
        };
      }
    }),
  );

  const confirmed = khatians.some((k) => k.dagConfirmed);
  const status: MatchStatus = confirmed ? "matched" : "partial";
  return {
    status,
    khatians,
    totalHits: page.total ?? items.length,
    note: items.length > MAX_FULL_KHATIANS ? `${items.length}টির মধ্যে প্রথম ${MAX_FULL_KHATIANS}টি খতিয়ান দেখানো হচ্ছে` : undefined,
  };
}

/**
 * RAJUK side — real endpoint only:
 *   GET /api/rajuk/query?action=plots&plot_no&jl&kind=all
 * RAJUK has no mouza+JL+dag index: the server filters plot_no exactly and the
 * JL inside `address_search`; mouza names are English there, so the mouza check
 * happens client-side in joinRajukPlots().
 */
export async function fetchRajukSide(identity: PlotIdentity, signal?: AbortSignal): Promise<RajukSide> {
  const dag = normalizeDagKey(identity.dag);
  const plotNo = dag.split("/")[0];
  const params = new URLSearchParams({
    action: "plots",
    plot_no: plotNo,
    jl: normalizeJlKey(identity.jl),
    kind: "all",
    limit: "50",
  });
  const response = await fetch(`/api/rajuk/query?${params.toString()}`, { signal, headers: { accept: "application/json" } });
  const body = (await response.json().catch(() => null)) as (RajukPlotCollection & { error?: string; code?: string }) | null;
  if (!response.ok || !body) {
    const reason = body?.code === "RAJUK_AUTH" ? "রাজউক সার্ভারে প্রবেশাধিকার পাওয়া যায়নি" : body?.error || `রাজউক সার্ভার সাড়া দেয়নি (${response.status})`;
    throw new Error(reason);
  }
  const features = (body.features ?? []).filter((f): f is RajukPlotFeature => Boolean(f?.geometry?.rings?.length));
  const join = joinRajukPlots(features, {
    mouza: identity.mouzaName,
    jl: identity.jl,
    dag: identity.dag,
    upazila: identity.upazilaName,
    surveyKey: identity.surveyKey,
  });
  return { status: join.status, join, features };
}
