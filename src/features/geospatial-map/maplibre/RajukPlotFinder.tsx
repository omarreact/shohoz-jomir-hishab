"use client";

import { useEffect, useState } from "react";
import { Loader2, Search } from "lucide-react";
import { DEFAULT_SURVEY_LAYER, SURVEY_LAYER_OPTIONS } from "./layerControlPolicy";
import type { RajukDistrict, RajukMauza, RajukUpazila } from "@/src/types/rajuk-runtime";

export type PlotSearchOptions = {
  kind: "all" | "rs" | "ms";
  mouza?: string;
  jl?: string;
  upazila?: string;
};

type Props = {
  plotNo: string;
  setPlotNo: (value: string) => void;
  searching: boolean;
  searchPlots: (options?: PlotSearchOptions) => void;
  vectorStatus: string;
  /** Shared survey layer (RS preselected). When omitted the finder keeps its own state. */
  surveyLayer?: PlotSearchOptions["kind"];
  onSurveyLayerChange?: (kind: PlotSearchOptions["kind"]) => void;
};

async function getOptions<T>(params: URLSearchParams, signal: AbortSignal): Promise<T[]> {
  const response = await fetch(`/api/rajuk/query?${params.toString()}`, { signal });
  const data = (await response.json().catch(() => null)) as { features?: T[]; error?: string } | null;
  if (!response.ok) throw new Error(data?.error || "উৎসের তালিকা আনা যায়নি");
  return Array.isArray(data?.features) ? data.features : [];
}

/**
 * RAJUK-like district > upazila > mouza finder, backed only by LandBD's
 * existing server-side RAJUK proxy. No ArcGIS token or secret reaches the UI.
 * Location selection is optional so the plain plot-number search still works
 * if the upstream location service is unavailable.
 */
export default function RajukPlotFinder({ plotNo, setPlotNo, searching, searchPlots, vectorStatus, surveyLayer, onSurveyLayerChange }: Props) {
  const [localKind, setLocalKind] = useState<PlotSearchOptions["kind"]>(DEFAULT_SURVEY_LAYER);
  const kind = surveyLayer ?? localKind;
  const setKind = (next: PlotSearchOptions["kind"]) => {
    setLocalKind(next);
    onSurveyLayerChange?.(next);
  };
  const [districts, setDistricts] = useState<RajukDistrict[]>([]);
  const [upazilas, setUpazilas] = useState<RajukUpazila[]>([]);
  const [mouzas, setMouzas] = useState<RajukMauza[]>([]);
  const [districtGuid, setDistrictGuid] = useState("");
  const [upazilaGuid, setUpazilaGuid] = useState("");
  const [mouzaGuid, setMouzaGuid] = useState("");
  const [loadingLevel, setLoadingLevel] = useState<"district" | "upazila" | "mouza" | null>("district");
  const [lookupError, setLookupError] = useState("");
  const layerKind = kind === "ms" ? "ms" : "rs";
  const selectedUpazila = upazilas.find((item) => item.t_guid === upazilaGuid);
  const selectedMouza = mouzas.find((item) => item.m_guid === mouzaGuid);

  const handleKindChange = (nextKind: PlotSearchOptions["kind"]) => {
    const nextLayerKind = nextKind === "ms" ? "ms" : "rs";
    const sourceChanged = nextLayerKind !== layerKind;
    setKind(nextKind);
    if (!sourceChanged) return;
    setDistrictGuid("");
    setUpazilaGuid("");
    setMouzaGuid("");
    setDistricts([]);
    setUpazilas([]);
    setMouzas([]);
    setLookupError("");
    setLoadingLevel("district");
  };

  const handleDistrictChange = (value: string) => {
    setDistrictGuid(value);
    setUpazilaGuid("");
    setMouzaGuid("");
    setUpazilas([]);
    setMouzas([]);
    setLookupError("");
    setLoadingLevel(value ? "upazila" : null);
  };

  const handleUpazilaChange = (value: string) => {
    setUpazilaGuid(value);
    setMouzaGuid("");
    setMouzas([]);
    setLookupError("");
    setLoadingLevel(value ? "mouza" : null);
  };

  useEffect(() => {
    const controller = new AbortController();
    void getOptions<RajukDistrict>(
      new URLSearchParams({ action: "districts", kind: layerKind }),
      controller.signal,
    )
      .then(setDistricts)
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setLookupError(error instanceof Error ? error.message : "জেলার তালিকা পাওয়া যায়নি");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingLevel(null);
      });
    return () => controller.abort();
  }, [layerKind]);

  useEffect(() => {
    if (!districtGuid) return;
    const controller = new AbortController();
    void getOptions<RajukUpazila>(
      new URLSearchParams({ action: "upazilas", kind: layerKind, d_guid: districtGuid }),
      controller.signal,
    )
      .then(setUpazilas)
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setLookupError(error instanceof Error ? error.message : "উপজেলার তালিকা পাওয়া যায়নি");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingLevel(null);
      });
    return () => controller.abort();
  }, [districtGuid, layerKind]);

  useEffect(() => {
    if (!upazilaGuid) return;
    const controller = new AbortController();
    void getOptions<RajukMauza>(
      new URLSearchParams({ action: "mouzas", kind: layerKind, t_guid: upazilaGuid }),
      controller.signal,
    )
      .then(setMouzas)
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setLookupError(error instanceof Error ? error.message : "মৌজার তালিকা পাওয়া যায়নি");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingLevel(null);
      });
    return () => controller.abort();
  }, [upazilaGuid, layerKind]);

  const fieldClass = "min-h-12 w-full rounded-md border border-[var(--border-color)] bg-white px-3 text-base font-semibold text-[var(--foreground)] outline-none focus-visible:border-[var(--primary)] focus-visible:ring-2 focus-visible:ring-[var(--primary)]/20 disabled:cursor-not-allowed disabled:bg-[var(--secondary)]";

  return (
    <form
      className="space-y-3 border-b border-[var(--border-color)] bg-white px-4 py-4"
      onSubmit={(event) => {
        event.preventDefault();
        // A partially selected hierarchy should not silently broaden the query.
        if (districtGuid && !upazilaGuid) { setLookupError("জেলার পর উপজেলা নির্বাচন করুন"); return; }
        if (upazilaGuid && !mouzaGuid) { setLookupError("উপজেলার পর মৌজা নির্বাচন করুন"); return; }
        setLookupError("");
        searchPlots({
          kind,
          upazila: selectedUpazila?.upazila_ps,
          mouza: selectedMouza?.mauza,
          jl: selectedMouza ? String(selectedMouza.jl_no) : undefined,
        });
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-black text-[var(--primary)]">দাগ / Plot অনুসন্ধান</h2>
        {loadingLevel && <Loader2 size={15} aria-label="তালিকা লোড হচ্ছে" className="animate-spin text-[var(--primary)]" />}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label htmlFor="rajuk-search-kind" className="mb-1 block text-base font-bold text-[var(--muted-foreground)]">জরিপ স্তর</label>
          <select id="rajuk-search-kind" className={fieldClass} value={kind} onChange={(event) => handleKindChange(event.target.value as PlotSearchOptions["kind"])}>
            {SURVEY_LAYER_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="rajuk-search-district" className="mb-1 block text-base font-bold text-[var(--muted-foreground)]">জেলা</label>
          <select id="rajuk-search-district" className={fieldClass} value={districtGuid} onChange={(event) => handleDistrictChange(event.target.value)}>
            <option value="">সব জেলা</option>
            {districts.map((item) => <option key={item.d_guid} value={item.d_guid}>{item.m_district}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="rajuk-search-upazila" className="mb-1 block text-base font-bold text-[var(--muted-foreground)]">থানা / উপজেলা</label>
          <select id="rajuk-search-upazila" className={fieldClass} value={upazilaGuid} disabled={!districtGuid} onChange={(event) => handleUpazilaChange(event.target.value)}>
            <option value="">উপজেলা নির্বাচন</option>
            {upazilas.map((item) => <option key={item.t_guid} value={item.t_guid}>{item.upazila_ps}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="rajuk-search-mouza" className="mb-1 block text-base font-bold text-[var(--muted-foreground)]">মৌজা</label>
          <select id="rajuk-search-mouza" className={fieldClass} value={mouzaGuid} disabled={!upazilaGuid} onChange={(event) => setMouzaGuid(event.target.value)}>
            <option value="">মৌজা নির্বাচন</option>
            {mouzas.map((item) => <option key={item.m_guid} value={item.m_guid}>{item.mauza} · JL {item.jl_no}</option>)}
          </select>
        </div>
      </div>
      <label htmlFor="atlas-dag-search" className="block text-base font-bold text-[var(--muted-foreground)]">RS / MS দাগ নম্বর</label>
      <div className="flex gap-2">
        <input id="atlas-dag-search" inputMode="numeric" value={plotNo} onChange={(event) => setPlotNo(event.target.value)} placeholder="যেমন: 349 / ৩৪৯" className={fieldClass + " min-w-0 flex-1"} />
        <button type="submit" disabled={searching || !plotNo.trim()} className="inline-flex min-h-12 shrink-0 items-center gap-1 rounded-md bg-[var(--primary)] px-3 text-base font-bold text-white transition hover:bg-[var(--brand-gold-strong)] disabled:opacity-50">
          {searching ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />} খুঁজুন
        </button>
      </div>
      {lookupError && <p role="alert" className="rounded-md bg-[#fff1ed] px-2.5 py-2 text-base leading-7 text-[#a43a24]">{lookupError}। শুধু দাগ নম্বর দিয়েও খোঁজা যাবে।</p>}
      {vectorStatus && <p role="status" className="text-base leading-7 text-[var(--muted-foreground)]">{vectorStatus}</p>}
      <p className="text-base leading-7 text-[var(--muted-foreground)]">উৎস: LandBD-এর বিদ্যমান RAJUK GIS সংযোগ। এলাকার বাইরে ফলাফল নাও থাকতে পারে।</p>
    </form>
  );
}
