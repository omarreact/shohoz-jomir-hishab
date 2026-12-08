"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { AlertCircle, Crosshair, Download, ExternalLink, Images, Layers, Loader2, Satellite } from "lucide-react";
import AtlasWorkspaceHeader from "@/src/features/geospatial-map/components/AtlasWorkspaceHeader";
import WaybackDateSelector from "@/src/features/geospatial-map/wayback/WaybackDateSelector";
import { DEFAULT_WAYBACK_RELEASE, toBanglaDigits, type WaybackRelease } from "@/src/features/geospatial-map/wayback/waybackReleases";
import {
  SETTLEMENT_SOURCE_PAGE,
  intersectBounds,
  loadSettlementLayers,
  type SettlementLayer,
} from "../lib/settlementCatalog";
import { bestExportZoom, tileRange, TILE_LIMIT } from "../lib/xyz";
import { exportMosaic, type MosaicResult } from "../lib/exportMosaic";
import type { OrthoBase, OrthoView } from "./OrthophotoMap";

const OrthophotoMap = dynamic(() => import("./OrthophotoMap"), {
  ssr: false,
  loading: () => (
    <div role="status" className="grid h-full place-items-center bg-[#dfe7df] text-sm font-bold text-[#4d6c67]">
      <span className="inline-flex items-center gap-2"><Loader2 className="animate-spin" size={18} /> মানচিত্র লোড হচ্ছে…</span>
    </div>
  ),
});

const BASES: Array<{ key: OrthoBase; label: string }> = [
  { key: "satellite", label: "বর্তমান স্যাটেলাইট" },
  { key: "wayback", label: "ঐতিহাসিক" },
  { key: "street", label: "রাস্তা" },
];

const KIND_LABEL: Record<SettlementLayer["kind"], string> = {
  orthophoto: "অর্থোফটো",
  satellite: "স্যাটেলাইট",
  "survey-map": "জরিপ নকশা",
};

function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

const bn = (value: number) => toBanglaDigits(value);

export default function OrthophotoWorkspace() {
  const [layers, setLayers] = useState<SettlementLayer[]>([]);
  const [catalogState, setCatalogState] = useState<"loading" | "network" | "fallback">("loading");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [opacity, setOpacity] = useState(1);
  const [base, setBase] = useState<OrthoBase>("satellite");
  const [waybackRelease, setWaybackRelease] = useState<WaybackRelease>(DEFAULT_WAYBACK_RELEASE);
  const [focusToken, setFocusToken] = useState(0);
  const [view, setView] = useState<OrthoView | null>(null);
  const [tileStatus, setTileStatus] = useState<{ loading: boolean; failed: number }>({ loading: false, failed: 0 });
  const [allowed, setAllowed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [exportError, setExportError] = useState("");
  const [output, setOutput] = useState<MosaicResult | null>(null);
  const controller = useRef<AbortController | null>(null);

  useEffect(() => {
    const abort = new AbortController();
    loadSettlementLayers(fetch, abort.signal)
      .then(({ layers: loaded, source }) => {
        setLayers(loaded);
        setCatalogState(source);
        if (loaded[0]) {
          setSelectedId(loaded[0].id);
          setFocusToken((token) => token + 1);
        }
      })
      .catch(() => { /* aborted on unmount */ });
    return () => abort.abort();
  }, []);

  useEffect(() => () => controller.current?.abort(), []);

  const selected = layers.find((layer) => layer.id === selectedId) ?? null;

  const selectLayer = useCallback((id: string) => {
    setSelectedId(id);
    setOutput(null);
    setExportError("");
    setFocusToken((token) => token + 1);
  }, []);

  const plan = useMemo(() => {
    if (!selected || !view) return null;
    const area = intersectBounds(view.bounds, selected.bounds);
    if (!area) return { area: null, zoom: null, count: 0 } as const;
    const bounds = { west: area[0], south: area[1], east: area[2], north: area[3] };
    const zoom = bestExportZoom(bounds, selected.minzoom, Math.min(selected.maxzoom, Math.max(Math.ceil(view.zoom) + 2, selected.minzoom)));
    const count = zoom === null ? 0 : tileRange(bounds, zoom).count;
    return { area: bounds, zoom, count } as const;
  }, [selected, view]);

  async function runExport() {
    if (!selected || !plan?.area || plan.zoom === null || !allowed || controller.current) return;
    const abort = new AbortController();
    controller.current = abort;
    setBusy(true);
    setOutput(null);
    setExportError("");
    setProgress("টাইল সংগ্রহ শুরু হচ্ছে…");
    const timeout = setTimeout(() => abort.abort(), 180_000);
    try {
      const result = await exportMosaic(selected, plan.area, plan.zoom, abort.signal, (done, total) =>
        setProgress(`টাইল সংগ্রহ: ${bn(done)}/${bn(total)}`),
      );
      setOutput(result);
      setProgress(
        result.empty
          ? `PNG তৈরি হয়েছে (${bn(result.tiles)}টি টাইল, এর মধ্যে ${bn(result.empty)}টিতে ছবি নেই — সেগুলো স্বচ্ছ রাখা হয়েছে)।`
          : `PNG তৈরি হয়েছে (${bn(result.tiles)}টি টাইল)।`,
      );
    } catch (error) {
      setProgress("");
      setExportError(abort.signal.aborted ? "রপ্তানি বাতিল বা সময়সীমা শেষ হয়েছে।" : error instanceof Error ? error.message : "রপ্তানি ব্যর্থ হয়েছে।");
    } finally {
      clearTimeout(timeout);
      controller.current = null;
      setBusy(false);
    }
  }

  const fileBase = selected ? `LandBD-${selected.id}-z${plan?.zoom ?? ""}` : "LandBD-orthophoto";
  const inside = Boolean(plan?.area);
  const tooFarOut = Boolean(selected && view && view.zoom < selected.minzoom);

  return (
    <main className="flex min-h-[100dvh] flex-col bg-[#f5f3ec] font-sans text-[#223e42]">
      <AtlasWorkspaceHeader active="ortho" />
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <section className="relative h-[58dvh] min-h-[320px] w-full lg:order-2 lg:h-auto lg:min-h-[calc(100dvh-68px)] lg:flex-1" aria-label="মানচিত্র">
          <OrthophotoMap
            layers={layers}
            selectedId={selectedId}
            onSelect={selectLayer}
            opacity={opacity}
            base={base}
            waybackRelease={waybackRelease}
            focusToken={focusToken}
            onView={setView}
            onTileStatus={setTileStatus}
          />
          <div className="pointer-events-none absolute left-3 top-3 z-[500] flex max-w-[calc(100%-5rem)] flex-col gap-2">
            {tileStatus.loading ? (
              <span role="status" className="inline-flex w-fit items-center gap-2 rounded-full bg-white/95 px-3 py-1.5 text-xs font-bold text-[#245b60] shadow">
                <Loader2 className="animate-spin" size={14} /> ছবি লোড হচ্ছে…
              </span>
            ) : null}
            {selected && view && !inside ? (
              <span role="status" className="w-fit rounded-xl bg-[#173b40]/90 px-3 py-2 text-xs font-bold text-white shadow">
                {selected.name}-এর এলাকা এখন দেখা যাচ্ছে না। বাম পাশের “এখানে যান” চাপুন।
              </span>
            ) : null}
          </div>
        </section>

        <aside className="w-full space-y-4 overflow-y-auto p-4 lg:order-1 lg:h-[calc(100dvh-68px)] lg:w-[400px] lg:shrink-0 lg:border-r lg:border-[#e1e5dc]">
          <header>
            <p className="inline-flex items-center gap-1.5 rounded-full bg-[#e7eee8] px-3 py-1 text-[11px] font-black text-[#245b60]"><Images size={13} /> সরকারি জরিপ ছবি</p>
            <h1 className="mt-2 text-2xl font-black leading-tight">অর্থোফটো ও জরিপ চিত্র</h1>
            <p className="mt-1 text-sm leading-6 text-[#5d7470]">
              ভূমি রেকর্ড ও জরিপ অধিদপ্তরের (DLRS) প্রকাশিত অর্থোফটো ও স্যাটেলাইট ছবি স্যাটেলাইট ম্যাপের ওপর দেখুন, আর দৃশ্যমান অংশ স্থানাঙ্কসহ PNG হিসেবে নামান।
            </p>
          </header>

          <section aria-labelledby="ortho-layers" className="rounded-[22px] border border-[#e1e5dc] bg-white p-4">
            <h2 id="ortho-layers" className="flex items-center gap-2 text-sm font-black"><Layers size={16} /> ছবির স্তর</h2>
            {catalogState === "loading" ? (
              <p role="status" className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-[#5d7470]"><Loader2 size={15} className="animate-spin" /> তালিকা আনা হচ্ছে…</p>
            ) : (
              <>
                {catalogState === "fallback" ? (
                  <p role="status" className="mt-2 rounded-xl bg-[#fff6e9] p-2 text-xs font-semibold leading-5 text-[#8a5a2b]">
                    সরকারি তালিকা এই মুহূর্তে পাওয়া যায়নি; সংরক্ষিত তালিকা দেখানো হচ্ছে। ছবি সরাসরি সরকারি সার্ভার থেকেই আসবে।
                  </p>
                ) : null}
                <ul className="mt-3 space-y-2">
                  {layers.map((layer) => {
                    const active = layer.id === selectedId;
                    return (
                      <li key={layer.id}>
                        <div className={`flex items-center gap-2 rounded-2xl border p-2.5 ${active ? "border-[#193d43] bg-[#eef4f0]" : "border-[#e1e5dc]"}`}>
                          <button
                            type="button"
                            aria-pressed={active}
                            data-testid={`ortho-layer-${layer.id}`}
                            onClick={() => selectLayer(layer.id)}
                            className="min-w-0 flex-1 text-left"
                          >
                            <span className="block truncate text-sm font-black">{layer.name}</span>
                            <span className="block text-[11px] font-semibold text-[#6b807c]">{KIND_LABEL[layer.kind]} · জুম {bn(layer.minzoom)}–{bn(layer.maxzoom)}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => selectLayer(layer.id)}
                            className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-full border border-[#c9d6cf] px-3 text-xs font-bold text-[#245b60] hover:bg-white"
                            aria-label={`${layer.name} এলাকায় যান`}
                          >
                            <Crosshair size={14} /> এখানে যান
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
                <label className="mt-3 block text-xs font-black text-[#496761]" htmlFor="ortho-opacity">
                  স্বচ্ছতা: {bn(Math.round(opacity * 100))}%
                </label>
                <input id="ortho-opacity" type="range" min={0.2} max={1} step={0.05} value={opacity} onChange={(e) => setOpacity(Number(e.target.value))} className="mt-1 w-full accent-[#193d43]" />
                {tooFarOut ? <p className="mt-2 text-xs font-semibold text-[#8a5a2b]">এই স্তর জুম {bn(selected!.minzoom)}-এর নিচে দেখা যায় না, আরও জুম ইন করুন।</p> : null}
              </>
            )}
          </section>

          <section aria-labelledby="ortho-base" className="rounded-[22px] border border-[#e1e5dc] bg-white p-4">
            <h2 id="ortho-base" className="flex items-center gap-2 text-sm font-black"><Satellite size={16} /> বেসম্যাপ</h2>
            <div className="mt-3 grid grid-cols-3 gap-1.5" role="group" aria-label="বেসম্যাপ">
              {BASES.map((option) => (
                <button
                  key={option.key}
                  type="button"
                  data-testid={`ortho-basemap-${option.key}`}
                  aria-pressed={base === option.key}
                  onClick={() => setBase(option.key)}
                  className={`min-h-10 rounded-xl px-2 text-xs font-black ${base === option.key ? "bg-[#193d43] text-white" : "bg-[#eef2eb] text-[#365b5c]"}`}
                >
                  {option.label}
                </button>
              ))}
            </div>
            {base === "wayback" ? (
              <WaybackDateSelector idPrefix="ortho-wayback" value={waybackRelease.releaseNumber} onChange={setWaybackRelease} className="mt-3" />
            ) : null}
          </section>

          <section aria-labelledby="ortho-export" className="rounded-[22px] border border-[#e1e5dc] bg-white p-4">
            <h2 id="ortho-export" className="flex items-center gap-2 text-sm font-black"><Download size={16} /> দৃশ্যমান অংশ PNG হিসেবে নামান</h2>
            <p className="mt-2 text-xs leading-5 text-[#5d7470]">
              মানচিত্রে যেটুকু দেখা যাচ্ছে (নির্বাচিত স্তরের সীমার ভেতরে) সেটুকু মূল পিক্সেলে একটি PNG হবে, সাথে PGW (EPSG:3857) ও তথ্য ফাইল।
            </p>
            <p className="mt-2 text-xs font-bold text-[#2f5558]" data-testid="ortho-export-plan">
              {!selected
                ? "আগে একটি স্তর বেছে নিন।"
                : !plan?.area
                  ? "নির্বাচিত স্তরের এলাকা এখন মানচিত্রে নেই।"
                  : plan.zoom === null
                    ? `এলাকা অনেক বড়। আরও জুম ইন করুন (সীমা ${bn(TILE_LIMIT)} টাইল)।`
                    : `জুম ${bn(plan.zoom)} · ${bn(plan.count)}টি টাইল`}
            </p>
            <label className="mt-3 flex items-start gap-2 text-xs font-semibold leading-5">
              <input type="checkbox" className="mt-0.5" checked={allowed} disabled={busy} onChange={(e) => setAllowed(e.target.checked)} />
              উৎসের শর্ত মেনে ব্যক্তিগত/যাচাইয়ের কাজে ব্যবহার করব। এটি আইনি মৌজা সীমানা বা দলিল নয়।
            </label>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                data-testid="ortho-export"
                onClick={() => void runExport()}
                disabled={busy || !allowed || !plan?.area || plan.zoom === null}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#193d43] px-4 text-sm font-black text-white disabled:opacity-40"
              >
                {busy ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />} PNG তৈরি করুন
              </button>
              {busy ? (
                <button type="button" onClick={() => controller.current?.abort()} className="min-h-11 rounded-xl border border-[#c9d6cf] px-4 text-sm font-bold">বাতিল</button>
              ) : null}
            </div>
            {progress ? <p role="status" aria-live="polite" className="mt-3 rounded-xl bg-[#eef4f0] p-2.5 text-xs font-semibold">{progress}</p> : null}
            {exportError ? (
              <p role="alert" className="mt-3 flex items-start gap-2 rounded-xl bg-[#fdecea] p-2.5 text-xs font-semibold text-[#9b2c1f]"><AlertCircle size={15} className="mt-0.5 shrink-0" />{exportError}</p>
            ) : null}
            {output ? (
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={() => save(output.png, `${fileBase}.png`)} className="min-h-10 rounded-xl bg-[#2f6b4f] px-3 text-xs font-black text-white">PNG ডাউনলোড</button>
                <button type="button" onClick={() => save(new Blob([output.world], { type: "text/plain" }), `${fileBase}.pgw`)} className="min-h-10 rounded-xl border border-[#c9d6cf] px-3 text-xs font-black">PGW</button>
                <button type="button" onClick={() => save(new Blob([output.metadata], { type: "application/json" }), `${fileBase}.json`)} className="min-h-10 rounded-xl border border-[#c9d6cf] px-3 text-xs font-black">তথ্য (JSON)</button>
              </div>
            ) : null}
          </section>

          <p className="text-xs leading-5 text-[#6b807c]">
            উৎস: <a className="font-bold text-[#245b60] underline" href={SETTLEMENT_SOURCE_PAGE} target="_blank" rel="noreferrer">ভূমি রেকর্ড ও জরিপ অধিদপ্তর <ExternalLink size={11} className="inline" /></a>। সরকার যে এলাকাগুলোর ছবি প্রকাশ করেছে শুধু সেগুলোই দেখা যায়; বাকি জায়গায় Esri স্যাটেলাইট ছবি থাকে।
          </p>
        </aside>
      </div>
    </main>
  );
}
