/**
 * Pure join logic for the জমির প্রোফাইল (/plot-profile) page.
 *
 * DLRMS (public khatian index) and RAJUK (ArcGIS plot layers) share no
 * identifier. The only common identity is the cadastral triple
 *   mouza + JL number + dag/plot number.
 *
 * - DLRMS mouza names are Bangla ("সম্ভুপুরা"), RAJUK names are English
 *   ("Shambhupura") inside `address_search` = "450, Shambhupura -JL 285, Sonargaon Upazila".
 * - Digits may arrive in Bangla or ASCII, with padding ("JL 026") or prefixes ("RS-450").
 *
 * Therefore JL + dag are compared exactly after digit normalization, and the
 * mouza name is compared phonetically (romanized consonant skeleton). No
 * network access and no UI here, so it is fully unit-testable.
 */
import { normalizeMouzaName } from "@/src/features/land-records/lib/mouza-normalize";

export type MatchStatus = "matched" | "partial" | "not_found";
export type RajukLayerKind = "rs" | "ms";

export const MATCH_STATUS_LABELS: Record<MatchStatus, string> = {
  matched: "মিলেছে",
  partial: "আংশিক",
  not_found: "পাওয়া যায়নি",
};

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";
const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";

/** Bangla/Arabic-Indic digits → ASCII, NFC, collapse all whitespace (incl. NBSP). */
export function normalizeDigitsAndSpace(value: unknown): string {
  return String(value ?? "")
    .normalize("NFC")
    .replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d)))
    .replace(/[\s\u00a0\u200b\u200c\u200d]+/g, " ")
    .trim();
}

/** "০২৮৫" / "JL-285" / " 285 " → "285". Empty when no digits. */
export function normalizeJlKey(value: unknown): string {
  const digits = normalizeDigitsAndSpace(value).replace(/\D/g, "");
  return digits ? digits.replace(/^0+/, "") || "0" : "";
}

/**
 * Dag/plot key. Strips survey prefixes (RS-, MS-, BRS-) and padding.
 * Sub-plot suffixes ("450/1") keep their part after a slash so that 450 and
 * 450/1 are not silently merged.
 */
export function normalizeDagKey(value: unknown): string {
  const text = normalizeDigitsAndSpace(value)
    .replace(/^(?:RS|MS|BRS|BS|CS|SA)\s*[-:]?\s*/i, "")
    .replace(/\s*\/\s*/g, "/");
  const match = text.match(/^(\d+)(?:\/(\d+))?/);
  if (!match) return "";
  const main = match[1].replace(/^0+/, "") || "0";
  return match[2] ? `${main}/${match[2].replace(/^0+/, "") || "0"}` : main;
}

/**
 * Phonetic mouza key: romanize (shared normalizer), then keep a consonant
 * skeleton so "সম্ভুপুরা" (smbhupura) ≈ "Shambhupura" and
 * "জুরাইন" ≈ "Jurain". Vowels, h-aspiration, y and doubled letters are dropped.
 */
export function mouzaSkeleton(value: unknown): string {
  const roman = normalizeMouzaName(normalizeDigitsAndSpace(value));
  if (!roman) return "";
  return roman
    .replace(/[^a-z0-9]/g, "")
    .replace(/w/g, "b")
    .replace(/v/g, "b")
    .replace(/z/g, "j")
    .replace(/q/g, "k")
    .replace(/x/g, "ks")
    .replace(/c(?!h)/g, "k")
    .replace(/[aeiouyh]/g, "")
    .replace(/(.)\1+/g, "$1");
}

export function mouzaNamesLooselyMatch(left: unknown, right: unknown): boolean {
  const a = normalizeMouzaName(left);
  const b = normalizeMouzaName(right);
  if (a && b && a === b) return true;
  const sa = mouzaSkeleton(left);
  const sb = mouzaSkeleton(right);
  return Boolean(sa && sb && sa.length >= 2 && sa === sb);
}

export type JoinKey = { mouza: string; jl: string; dag: string };

/** Canonical key string, e.g. "smbpr|285|450". */
export function buildJoinKey(input: { mouza: unknown; jl: unknown; dag: unknown }): string {
  return [mouzaSkeleton(input.mouza), normalizeJlKey(input.jl), normalizeDagKey(input.dag)].join("|");
}

/** "450, Shambhupura -JL 285, Sonargaon Upazila" */
export function parseRajukAddress(value: unknown): { plot: string; mouza: string; jl: string; admin: string } | null {
  const raw = normalizeDigitsAndSpace(value);
  const m = raw.match(/^([^,]+),\s*(.+?)\s*-\s*JL\s*([0-9]+)\s*(?:,\s*(.*))?$/i);
  if (!m) return null;
  return { plot: normalizeDagKey(m[1]), mouza: m[2].trim(), jl: normalizeJlKey(m[3]), admin: (m[4] ?? "").trim() };
}

/**
 * Which RAJUK plot layer corresponds to a DLRMS survey.
 * RS → RS plot layer (FeatureServer/0). In Dhaka the city survey (Mohanagar,
 * published in DLRMS as BRS/BDS) is the RAJUK "MS" layer (FeatureServer/5).
 * CS/SA/PETY/DIARA have no RAJUK geometry.
 */
export function rajukKindsForSurvey(surveyKey: string | undefined): RajukLayerKind[] {
  const key = String(surveyKey ?? "").toUpperCase();
  if (key === "RS") return ["rs"];
  if (key === "BRS" || key === "BDS" || key === "BS") return ["ms", "rs"];
  return [];
}

export type RajukFeatureLike = {
  attributes?: Record<string, unknown> | null;
  geometry?: { rings?: number[][][] } | null;
};

export type RajukCandidate<F extends RajukFeatureLike = RajukFeatureLike> = {
  feature: F;
  kind: RajukLayerKind;
  plot: string;
  jl: string;
  mouza: string;
  admin: string;
  areaAcre: number | null;
  checks: { dag: boolean; jl: boolean; mouza: boolean; admin: boolean | null; layer: boolean };
  score: number;
};

export type RajukJoinResult<F extends RajukFeatureLike = RajukFeatureLike> = {
  status: MatchStatus;
  selected: RajukCandidate<F> | null;
  candidates: RajukCandidate<F>[];
  reasons: string[];
};

function featureKind(attrs: Record<string, unknown>): RajukLayerKind {
  if (attrs._layer_source === "ms" || attrs.plot_kind === "ms") return "ms";
  if (attrs._layer_source === "rs" || attrs.plot_kind === "rs") return "rs";
  return attrs.ms_plot_no && !attrs.rs_plot_no ? "ms" : "rs";
}

function str(v: unknown): string {
  return v == null ? "" : String(v).trim();
}

export function describeRajukFeature<F extends RajukFeatureLike>(feature: F): Omit<RajukCandidate<F>, "checks" | "score"> {
  const attrs = feature.attributes ?? {};
  const parsed = parseRajukAddress(attrs.address_search);
  const kind = featureKind(attrs);
  const plot = normalizeDagKey(
    (kind === "ms" ? attrs.ms_plot_no : attrs.rs_plot_no) ?? attrs.plot_no ?? parsed?.plot,
  ) || parsed?.plot || normalizeDagKey(attrs.plot_no);
  const jl = normalizeJlKey(parsed?.jl || attrs.jl_no || attrs.rs_jl_no);
  const mouza = parsed?.mouza || str(attrs.mauza) || str(attrs.rs_mauza_name);
  const admin = parsed?.admin || str(attrs.thana_upazila) || str(attrs.upazila_ps);
  const acre = Number(attrs.area_acre);
  return { feature, kind, plot, jl, mouza, admin, areaAcre: Number.isFinite(acre) && acre > 0 ? acre : null };
}

function adminKey(value: unknown): string {
  return mouzaSkeleton(
    normalizeDigitsAndSpace(value).replace(/\b(?:upazila|thana|revenue circle|circle|city corporation)\b/gi, "")
      .replace(/(?:উপজেলা|থানা|রাজস্ব সার্কেল|সার্কেল)/g, ""),
  );
}

/**
 * Score RAJUK features against the DLRMS identity and decide match status.
 *
 * matched   – exactly one candidate with dag + JL + mouza agreeing (layer-compatible).
 * partial   – dag + JL agree but mouza name could not be confirmed, OR several
 *             candidates tie, OR the only match is on a different survey layer.
 * not_found – no RAJUK plot with this dag in this JL.
 */
export function joinRajukPlots<F extends RajukFeatureLike>(
  features: readonly F[],
  identity: { mouza: string; jl: string; dag: string; upazila?: string; surveyKey?: string },
): RajukJoinResult<F> {
  const reasons: string[] = [];
  const wantDag = normalizeDagKey(identity.dag);
  const wantJl = normalizeJlKey(identity.jl);
  if (!wantDag) return { status: "not_found", selected: null, candidates: [], reasons: ["দাগ নম্বর সঠিক নয়"] };
  if (!wantJl) return { status: "not_found", selected: null, candidates: [], reasons: ["জেএল নম্বর পাওয়া যায়নি"] };

  const layers = rajukKindsForSurvey(identity.surveyKey);
  const seen = new Set<string>();
  const candidates: RajukCandidate<F>[] = [];
  for (const feature of features) {
    const base = describeRajukFeature(feature);
    const attrs = feature.attributes ?? {};
    const uniq = str(attrs.p_guid) || `${base.kind}:${str(attrs.objectid)}:${base.plot}:${base.jl}`;
    if (seen.has(uniq)) continue;
    seen.add(uniq);
    const dag = base.plot === wantDag;
    const jl = base.jl === wantJl;
    if (!dag || !jl) continue;
    const mouza = mouzaNamesLooselyMatch(base.mouza, identity.mouza);
    const admin = identity.upazila && base.admin ? adminKey(base.admin) === adminKey(identity.upazila) : null;
    const layer = layers.length === 0 ? false : layers.includes(base.kind);
    const score = 4 + (mouza ? 4 : 0) + (layer ? 2 : 0) + (admin ? 1 : 0);
    candidates.push({ ...base, checks: { dag, jl, mouza, admin, layer }, score });
  }
  candidates.sort((a, b) => b.score - a.score || a.kind.localeCompare(b.kind));

  if (!candidates.length) {
    reasons.push(`রাজউক ম্যাপে জেএল ${wantJl}-এ দাগ ${wantDag} পাওয়া যায়নি`);
    if (!layers.length) reasons.push("এই জরিপের (যেমন সিএস/এসএ) কোনো রাজউক জ্যামিতি নেই");
    return { status: "not_found", selected: null, candidates, reasons };
  }

  const top = candidates[0];
  const tied = candidates.filter((c) => c.score === top.score);
  const full = top.checks.mouza && top.checks.layer;
  if (full && tied.length === 1) {
    reasons.push("মৌজা, জেএল ও দাগ — তিনটিই মিলেছে");
    return { status: "matched", selected: top, candidates, reasons };
  }
  if (!top.checks.mouza) reasons.push(`মৌজার নাম নিশ্চিত হয়নি (রাজউক: ${top.mouza || "—"})`);
  if (!top.checks.layer) reasons.push(`জরিপ স্তর ভিন্ন (রাজউক ${top.kind.toUpperCase()} প্লট)`);
  if (tied.length > 1) reasons.push(`${tied.length}টি সমান সম্ভাব্য প্লট — প্রথমটি দেখানো হচ্ছে`);
  return { status: "partial", selected: top, candidates, reasons };
}

export type DlrmsDagLike = { dagNo: string; landType?: string; agriculturalType?: string; totalAreaRaw?: string; khatianAreaRaw?: string; remarks?: string };

/** Find the DLRMS dag row for the requested dag, tolerant of digits/prefix/padding. */
export function findDlrmsDag<D extends DlrmsDagLike>(dags: readonly D[] | undefined, dag: string): D | undefined {
  const want = normalizeDagKey(dag);
  if (!want) return undefined;
  return (dags ?? []).find((row) => normalizeDagKey(row.dagNo) === want);
}

/** "সাহেব আলী,করিম" or "432, 450 ,  ৭৯৮" → normalized dag list. */
export function dagListContains(list: unknown, dag: string): boolean {
  const want = normalizeDagKey(dag);
  if (!want) return false;
  return normalizeDigitsAndSpace(list)
    .split(/[,;\n،]+/)
    .some((part) => normalizeDagKey(part) === want);
}

/**
 * Combined status for the page chip: geometry and record must both be found
 * for "মিলেছে"; one side only is "আংশিক"; neither is "পাওয়া যায়নি".
 */
export function overallStatus(dlrms: MatchStatus, rajuk: MatchStatus): MatchStatus {
  if (dlrms === "matched" && rajuk === "matched") return "matched";
  if (dlrms === "not_found" && rajuk === "not_found") return "not_found";
  return "partial";
}

export type PlotProfileQuery = {
  division?: string;
  district?: string;
  upazila?: string;
  survey?: string;
  mouza?: string;
  dag?: string;
};

const QUERY_KEYS: (keyof PlotProfileQuery)[] = ["division", "district", "upazila", "survey", "mouza", "dag"];

/** Shareable deep link (used by the QR code in the PDF). */
export function plotProfilePath(query: PlotProfileQuery): string {
  const params = new URLSearchParams();
  for (const key of QUERY_KEYS) {
    const value = normalizeDigitsAndSpace(query[key] ?? "");
    if (value) params.set(key, value);
  }
  const qs = params.toString();
  return qs ? `/plot-profile?${qs}` : "/plot-profile";
}

export function parsePlotProfileQuery(search: URLSearchParams | Record<string, string | string[] | undefined>): PlotProfileQuery {
  const get = (key: string): string | undefined => {
    const raw = search instanceof URLSearchParams ? search.get(key) : search[key];
    const value = Array.isArray(raw) ? raw[0] : raw;
    const clean = normalizeDigitsAndSpace(value ?? "");
    return clean && clean.length <= 40 && /^[0-9A-Za-z/ -]+$/.test(clean) ? clean : undefined;
  };
  const out: PlotProfileQuery = {};
  for (const key of QUERY_KEYS) {
    const value = get(key);
    if (value) out[key] = value;
  }
  return out;
}

/** Bangla digits for display. */
export function toBanglaDigits(value: unknown): string {
  return String(value ?? "").replace(/[0-9]/g, (d) => BN_DIGITS[Number(d)]);
}
