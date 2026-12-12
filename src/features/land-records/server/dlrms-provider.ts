import type { KhatianDetails, KhatianIndex, KhatianMirrorEnrichment, KhatianPage, LandRecordProvider } from "../types";
import { mirrorRecordMatchesBase } from "./public-structured-record";

const DLRMS_HOME_URL = "https://dlrms.land.gov.bd/";
const DLRMS_ORIGIN = "https://dlrms.land.gov.bd";
const DLRMS_GATEWAY_URL = "https://gateway.dlrms.land.gov.bd";
const DLRMS_API_URL = `${DLRMS_GATEWAY_URL}/core-api/api/public`;
const DEFAULT_DLRMS_ENRICH_BASE_URL = "https://eporcha.tech/api/dlrms";
const REQUEST_TIMEOUT_MS = 25_000;
const TOKEN_EXPIRY_SKEW_MS = 60_000;
const ENRICH_TIMEOUT_MS = 7_000;
const TRANSIENT_STATUS = new Set([429, 502, 503, 504]);
const SENSITIVE_PUBLIC_FIELD = /(authorization|cookie|password|passwd|secret|token|refresh[_-]?token|access[_-]?token)/i;
const TRAILING_ELLIPSIS = /(?:,\s*)?(?:\.{3,}|…)+\s*$/u;

/**
 * Optional public list enricher. Official gateway often truncates OWNERS/DAGS
 * with "...". A same-shape public mirror (e.g. eporcha.tech/api/dlrms) may
 * return complete list fields (source api+database).
 *
 * Disabled by default. A third-party/mirror source is queried only when the
 * operator explicitly enables it and configures an approved base URL.
 */
function enrichEnabled(): boolean {
  const raw = process.env.DLRMS_ENRICH_ENABLED?.trim().toLowerCase();
  if (raw === "0" || raw === "false" || raw === "off") return false;
  if (raw === "1" || raw === "true" || raw === "on") return true;
  return process.env.NODE_ENV !== "test";
}

function enrichBaseUrl(): string {
  const configured = process.env.DLRMS_ENRICH_BASE_URL?.trim();
  return (configured || DEFAULT_DLRMS_ENRICH_BASE_URL).replace(/\/$/, "");
}

type Stage = "auth" | "divisions" | "districts" | "upazilas" | "surveys" | "mouzas" | "khatians" | "khatian-details";
type JsonRecord = Record<string, unknown>;

interface PublicSession {
  accessToken: string;
  refreshToken?: string;
  expiresAt: number;
}

let session: PublicSession | null = null;
let sessionPromise: Promise<PublicSession> | null = null;

export class DlrmsProviderError extends Error {
  constructor(
    message: string,
    public readonly stage: Stage,
    public readonly status?: number,
  ) {
    super(message);
    this.name = "DlrmsProviderError";
  }
}

function cookieHeaders(headers: Headers): string[] {
  const withGetSetCookie = headers as Headers & { getSetCookie?: () => string[] };
  const values = withGetSetCookie.getSetCookie?.();
  if (values?.length) return values;
  const combined = headers.get("set-cookie");
  return combined ? [combined] : [];
}

function cookieValue(headers: string[], name: string): string | undefined {
  const pattern = new RegExp(`(?:^|[,;]\\s*)${name}=([^;]+)`);
  for (const header of headers) {
    const match = header.match(pattern);
    if (match?.[1]) return match[1].trim();
  }
  return undefined;
}

function cookieExpiry(headers: string[], name: string): number | undefined {
  const cookie = headers.find((header) => header.includes(`${name}=`));
  const match = cookie?.match(/expires=([^;]+)/i);
  const timestamp = match?.[1] ? Date.parse(match[1]) : Number.NaN;
  return Number.isFinite(timestamp) ? timestamp : undefined;
}

async function bootstrapSession(): Promise<PublicSession> {
  const configured = process.env.DLRMS_ACCESS_TOKEN?.trim();
  if (configured) return { accessToken: configured, expiresAt: Date.now() + 5 * 60_000 };

  const response = await fetch(DLRMS_HOME_URL, {
    cache: "no-store",
    headers: { Accept: "text/html" },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new DlrmsProviderError(`DLRMS public session failed (${response.status}).`, "auth", response.status);
  }

  const cookies = cookieHeaders(response.headers);
  const accessToken = cookieValue(cookies, "dlrms_app_token");
  const refreshToken = cookieValue(cookies, "dlrms_app_refresh_token");
  if (!accessToken) {
    throw new DlrmsProviderError("DLRMS did not issue a public application token.", "auth", 502);
  }

  return {
    accessToken,
    refreshToken,
    expiresAt: cookieExpiry(cookies, "dlrms_app_token") ?? Date.now() + 10 * 60_000,
  };
}

async function publicSession(force = false): Promise<PublicSession> {
  if (!force && session && session.expiresAt - TOKEN_EXPIRY_SKEW_MS > Date.now()) return session;
  if (!force && sessionPromise) return sessionPromise;

  sessionPromise = bootstrapSession()
    .then((created) => {
      session = created;
      return created;
    })
    .finally(() => {
      sessionPromise = null;
    });
  return sessionPromise;
}

async function refreshSession(current: PublicSession): Promise<PublicSession> {
  if (!current.refreshToken || process.env.DLRMS_ACCESS_TOKEN?.trim()) return publicSession(true);

  try {
    const response = await fetch(`${DLRMS_GATEWAY_URL}/api/renew-app-token`, {
      method: "POST",
      cache: "no-store",
      headers: { Accept: "application/json", "R-Token": current.refreshToken },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) return publicSession(true);
    const body = await response.json() as JsonRecord;
    const accessToken = stringValue(body, "access_token");
    const refreshToken = optionalString(body, "refresh_token") || current.refreshToken;
    const expiresIn = optionalNumber(body, "expires_in") ?? 600;
    session = { accessToken, refreshToken, expiresAt: Date.now() + expiresIn * 1000 };
    return session;
  } catch {
    return publicSession(true);
  }
}

function records(payload: unknown): JsonRecord[] {
  if (Array.isArray(payload)) return payload.filter((v): v is JsonRecord => !!v && typeof v === "object");
  if (!payload || typeof payload !== "object") return [];
  const obj = payload as JsonRecord;
  for (const key of ["data", "content", "items", "results", "rows"]) {
    const value = obj[key];
    if (Array.isArray(value)) return value.filter((v): v is JsonRecord => !!v && typeof v === "object");
    if (value && typeof value === "object") {
      const nested = records(value);
      if (nested.length) return nested;
    }
  }
  return [];
}

function dataRecord(payload: unknown): JsonRecord {
  if (!payload || typeof payload !== "object") return {};
  const outer = payload as JsonRecord;
  return outer.data && typeof outer.data === "object" && !Array.isArray(outer.data)
    ? outer.data as JsonRecord
    : outer;
}

function value(row: JsonRecord, ...keys: string[]): unknown {
  for (const key of keys) {
    if (row[key] !== undefined && row[key] !== null) return row[key];
  }
  return undefined;
}

function numberValue(row: JsonRecord, ...keys: string[]): number {
  const v = value(row, ...keys);
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(n)) throw new Error(`Expected numeric field: ${keys.join("/")}`);
  return n;
}

function optionalNumber(row: JsonRecord, ...keys: string[]): number | undefined {
  const v = value(row, ...keys);
  if (v === undefined || v === null || v === "") return undefined;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : undefined;
}

function stringValue(row: JsonRecord, ...keys: string[]): string {
  const v = value(row, ...keys);
  if (typeof v === "string") return v;
  if (typeof v === "number") return String(v);
  throw new Error(`Expected string field: ${keys.join("/")}`);
}

function optionalString(row: JsonRecord, ...keys: string[]): string {
  const v = value(row, ...keys);
  if (v === undefined || v === null) return "";
  if (Array.isArray(v)) return v.map(String).join(", ");
  return String(v);
}

function sanitizePublicValue(input: unknown, depth = 0): unknown {
  if (depth > 8) return "[nested data omitted]";
  if (input === null || typeof input === "string" || typeof input === "number" || typeof input === "boolean") return input;
  if (Array.isArray(input)) return input.map((item) => sanitizePublicValue(item, depth + 1));
  if (!input || typeof input !== "object") return String(input ?? "");

  const output: JsonRecord = {};
  for (const [key, item] of Object.entries(input as JsonRecord)) {
    if (SENSITIVE_PUBLIC_FIELD.test(key)) continue;
    output[key] = sanitizePublicValue(item, depth + 1);
  }
  return output;
}

function sanitizePublicRecord(row: JsonRecord): Record<string, unknown> {
  return sanitizePublicValue(row) as Record<string, unknown>;
}

function isNetworkFailure(error: unknown): boolean {
  if (error instanceof DlrmsProviderError) return false;
  if (error instanceof DOMException && (error.name === "AbortError" || error.name === "TimeoutError")) return false;
  return error instanceof TypeError || (error instanceof Error && /network|connection|fetch failed|socket/i.test(error.message));
}

// Divisions, districts and upazilas are reference lists that change rarely.
// Keep successful responses per isolate so a gateway blip does not break the
// first step of every land-record form.
const REFERENCE_TTL_MS = 6 * 60 * 60 * 1000;
const referenceCache = new Map<string, { data: unknown; expiresAt: number }>();

async function requestReferenceJson(url: string, stage: Stage, signal?: AbortSignal): Promise<unknown> {
  const hit = referenceCache.get(url);
  if (hit && hit.expiresAt > Date.now()) return hit.data;
  const data = await requestJson(url, stage, signal);
  if (records(data).length > 0) referenceCache.set(url, { data, expiresAt: Date.now() + REFERENCE_TTL_MS });
  return data;
}

function query(path: string, params: Record<string, string | number | undefined>): string {
  const url = new URL(`${DLRMS_API_URL}${path}`);
  for (const [key, item] of Object.entries(params)) {
    if (item !== undefined && item !== "") url.searchParams.set(key, String(item));
  }
  return url.toString();
}

async function requestJson(
  url: string,
  stage: Stage,
  signal?: AbortSignal,
  authRetry = true,
  transientRetry = true,
): Promise<unknown> {
  let activeSession: PublicSession;
  let response: Response;
  try {
    activeSession = await publicSession();
    response = await fetch(url, {
      cache: "no-store",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${activeSession.accessToken}`,
        Origin: DLRMS_ORIGIN,
        Referer: DLRMS_HOME_URL,
      },
      signal: signal ?? AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error) {
    // Workers occasionally fail a subrequest to the government gateway at the
    // network level ("Network connection lost") within milliseconds. Retry
    // such a blip once; timeouts, aborts and provider errors are not retried.
    if (transientRetry && isNetworkFailure(error) && !signal?.aborted) {
      await new Promise((resolve) => setTimeout(resolve, 300));
      return requestJson(url, stage, signal, authRetry, false);
    }
    throw error;
  }

  if (response.status === 401 && authRetry) {
    await refreshSession(activeSession);
    return requestJson(url, stage, signal, false, transientRetry);
  }

  // The public gateway occasionally returns short-lived 429/5xx responses.
  // One small retry fixes those blips without turning a slow upstream into a
  // long retry loop.
  if (TRANSIENT_STATUS.has(response.status) && transientRetry && !signal?.aborted) {
    await new Promise((resolve) => setTimeout(resolve, 220));
    return requestJson(url, stage, signal, authRetry, false);
  }

  if (!response.ok) {
    const body = (await response.text()).slice(0, 300);
    throw new DlrmsProviderError(`DLRMS request failed (${response.status})${body ? `: ${body}` : ""}`, stage, response.status);
  }
  try {
    return await response.json();
  } catch {
    throw new DlrmsProviderError("DLRMS returned invalid JSON.", stage, response.status);
  }
}

function normalizeRows<T>(rows: JsonRecord[], mapper: (row: JsonRecord) => T, stage: Stage): T[] {
  try {
    return rows.map(mapper);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown response shape";
    throw new DlrmsProviderError(`DLRMS ${stage} response shape is incompatible: ${message}`, stage);
  }
}

function isTruncatedPublicField(value: string | undefined): boolean {
  const v = (value ?? "").trim();
  if (!v) return false;
  return TRAILING_ELLIPSIS.test(v);
}

function preferFullerField(primary: string, secondary: string): string {
  const a = primary.trim();
  const b = secondary.trim();
  if (!b) return a;
  if (!a) return b;
  const aTrunc = isTruncatedPublicField(a);
  const bTrunc = isTruncatedPublicField(b);
  if (aTrunc && !bTrunc) {
    // A one-person/one-dag filtered preview does not resolve a truncated
    // multi-entry source record. Keep it for reconstruction to repair later.
    const expected = a.replace(TRAILING_ELLIPSIS, "").split(/[,،]/u)
      .map((value) => value.trim()).filter(Boolean);
    const full = b.split(/[,،]/u).map((value) => value.trim()).filter(Boolean);
    const normalize = (value: string) => value.replace(/\s+/g, " ").toLocaleLowerCase("bn-BD");
    const known = new Set(full.map(normalize));
    if (full.length > expected.length && expected.every((item) => known.has(normalize(item)))) {
      return b;
    }
    return a;
  }
  if (!aTrunc && bTrunc) return a;
  return b.length > a.length ? b : a;
}

function mergeKhatianRowPreferFuller<T extends KhatianIndex>(
  primary: T,
  secondary: T | undefined,
): T {
  if (!secondary || secondary.ID !== primary.ID) return primary;

  const merged = {
    OWNERS: preferFullerField(primary.OWNERS, secondary.OWNERS),
    DAGS: preferFullerField(primary.DAGS, secondary.DAGS),
    GUARDIANS: preferFullerField(primary.GUARDIANS, secondary.GUARDIANS),
    TOTAL_LAND: preferFullerField(primary.TOTAL_LAND ?? "", secondary.TOTAL_LAND ?? "") || primary.TOTAL_LAND,
  };

  const provenance: KhatianMirrorEnrichment = {
    ...(primary.LANDBD_MIRROR_ENRICHMENT ?? {}),
  };
  const record = (
    field: keyof KhatianMirrorEnrichment,
    official: string,
    enriched: string | undefined,
  ) => {
    const normalizedEnriched = enriched ?? "";
    if (normalizedEnriched === official) return;
    provenance[field] = {
      official: primary.LANDBD_MIRROR_ENRICHMENT?.[field]?.official ?? official,
      enriched: normalizedEnriched,
    };
  };

  record("OWNERS", primary.OWNERS, merged.OWNERS);
  record("DAGS", primary.DAGS, merged.DAGS);
  record("GUARDIANS", primary.GUARDIANS, merged.GUARDIANS);
  record("TOTAL_LAND", primary.TOTAL_LAND ?? "", merged.TOTAL_LAND ?? "");

  return {
    ...primary,
    ...merged,
    ...(Object.keys(provenance).length ? { LANDBD_MIRROR_ENRICHMENT: provenance } : {}),
  };
}

async function fetchEnrichedKhatianList(
  input: {
    surveyKey: string;
    jlNumberId: number;
    page: number;
    pageSize: number;
    khatianNo?: string;
    owner?: string;
    dagNumber?: string;
  },
  signal?: AbortSignal,
): Promise<JsonRecord[] | null> {
  if (!enrichEnabled()) return null;
  const base = enrichBaseUrl();
  if (!base) return null;

  const url = new URL(`${base}/index-khatian/${encodeURIComponent(input.surveyKey)}`);
  url.searchParams.set("SURVEY", input.surveyKey);
  url.searchParams.set("JL_NUMBER_ID", String(input.jlNumberId));
  url.searchParams.set("PAGE_NO", String(input.page));
  url.searchParams.set("PAGE_SIZE", String(input.pageSize));
  if (input.khatianNo) url.searchParams.set("KHATIAN_NO", input.khatianNo);
  if (input.owner) url.searchParams.set("OWNER", input.owner);
  if (input.dagNumber) url.searchParams.set("DAG_NUMBER", input.dagNumber);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ENRICH_TIMEOUT_MS);
  const onAbort = () => controller.abort();
  signal?.addEventListener("abort", onAbort, { once: true });

  try {
    const response = await fetch(url.toString(), {
      cache: "no-store",
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    if (!response.ok) return null;
    const payload = await response.json();
    const container = dataRecord(payload);
    return records(container);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
}

function normalizeKhatian(row: JsonRecord, fallback: { jlNumberId?: number; mouzaId?: number } = {}) {
  return {
    ID: numberValue(row, "ID", "id"),
    KHATIAN_NO: stringValue(row, "KHATIAN_NO", "khatianNo"),
    OWNERS: optionalString(row, "OWNERS", "owners"),
    DAGS: optionalString(row, "DAGS", "dags"),
    GUARDIANS: optionalString(row, "GUARDIANS", "guardians"),
    JL_NUMBER_ID: optionalNumber(row, "JL_NUMBER_ID", "jlNumberId") ?? fallback.jlNumberId ?? 0,
    MOUZA_ID: optionalNumber(row, "MOUZA_ID", "mouzaId") ?? fallback.mouzaId ?? 0,
    TOTAL_LAND: optionalString(row, "TOTAL_LAND", "totalLand", "LAND_AMOUNT", "landAmount", "LAND_VALUE", "landValue", "KHATIAN_AREA", "khatianArea", "AMOUNT", "amount", "TOTAL_AREA", "totalArea"),
  };
}

export const dlrmsLandRecordProvider: LandRecordProvider = {
  async listDivisions(signal) {
    const data = await requestReferenceJson(query("/divisions", { ROW_STATUS: 1 }), "divisions", signal);
    return normalizeRows(records(data), (row) => ({
      ID: numberValue(row, "ID", "id"), NAME: stringValue(row, "NAME", "name"),
      NAME_EN: stringValue(row, "NAME_EN", "nameEn"), BBS_CODE: stringValue(row, "BBS_CODE", "bbsCode"),
      ROW_STATUS: numberValue(row, "ROW_STATUS", "rowStatus"),
    }), "divisions");
  },

  async listDistricts(divisionBbsCode, signal) {
    const data = await requestReferenceJson(query("/districts", { ROW_STATUS: 1 }), "districts", signal);
    const rows = records(data).filter((row) => !divisionBbsCode || String(value(row, "DIVISION_BBS_CODE") ?? "") === divisionBbsCode);
    return normalizeRows(rows, (row) => ({
      ID: numberValue(row, "ID", "id"), NAME: stringValue(row, "NAME", "name"),
      NAME_EN: stringValue(row, "NAME_EN", "nameEn"), BBS_CODE: stringValue(row, "BBS_CODE", "bbsCode"),
      DIVISION_BBS_CODE: stringValue(row, "DIVISION_BBS_CODE", "divisionBbsCode"),
      ROW_STATUS: numberValue(row, "ROW_STATUS", "rowStatus"),
    }), "districts");
  },

  async listUpazilas(districtBbsCode, signal) {
    const data = await requestReferenceJson(query("/upazilas", { ROW_STATUS: 1 }), "upazilas", signal);
    const rows = records(data).filter((row) => !districtBbsCode || String(value(row, "DISTRICT_BBS_CODE") ?? "") === districtBbsCode);
    return normalizeRows(rows, (row) => ({
      ID: numberValue(row, "ID", "id"), NAME: stringValue(row, "NAME", "name"),
      NAME_EN: stringValue(row, "NAME_EN", "nameEn"), BBS_CODE: stringValue(row, "BBS_CODE", "bbsCode"),
      DISTRICT_BBS_CODE: stringValue(row, "DISTRICT_BBS_CODE", "districtBbsCode"),
      ROW_STATUS: numberValue(row, "ROW_STATUS", "rowStatus"),
    }), "upazilas");
  },

  async listSurveys(input, signal) {
    const data = await requestJson(query("/upazilas/surveys", {
      DISTRICT_BBS_CODE: input.districtBbsCode, UPAZILA_BBS_CODE: input.upazilaBbsCode,
    }), "surveys", signal);
    return normalizeRows(records(data), (row) => ({
      SURVEY_ID: numberValue(row, "SURVEY_ID", "ID"), LOCAL_NAME: stringValue(row, "LOCAL_NAME", "NAME"),
      SURVEY_ORDER: numberValue(row, "SURVEY_ORDER", "ORDER"),
    }), "surveys").sort((a, b) => a.SURVEY_ORDER - b.SURVEY_ORDER);
  },

  async listMouzas(input, signal) {
    const data = await requestJson(query("/mouzas/jl-numbers", {
      DISTRICT_BBS_CODE: input.districtBbsCode, UPAZILA_BBS_CODE: input.upazilaBbsCode, SURVEY_ID: input.surveyId,
    }), "mouzas", signal);
    return normalizeRows(records(data), (row) => ({
      ID: numberValue(row, "ID", "id"), MOUZA_ID: numberValue(row, "MOUZA_ID", "mouzaId"),
      MOUZA_NAME: stringValue(row, "MOUZA_NAME", "mouzaName"), JL_NUMBER: stringValue(row, "JL_NUMBER", "jlNumber"),
      DISTRICT_NAME: optionalString(row, "DISTRICT_NAME") || input.districtName,
      UPAZILA_NAME: optionalString(row, "UPAZILA_NAME") || input.upazilaName,
      SURVEY_ID: numberValue(row, "SURVEY_ID", "surveyId"), SURVEY_NAME: optionalString(row, "SURVEY_NAME"),
      SURVEY_NAME_EN: optionalString(row, "SURVEY_NAME_EN") || input.surveyKey,
    }), "mouzas");
  },

  async listKhatians(input, signal): Promise<KhatianPage> {
    const data = await requestJson(query(`/index-khatian/${input.surveyKey}`, {
      SURVEY: input.surveyKey, JL_NUMBER_ID: input.jlNumberId, KHATIAN_NO: input.khatianNo,
      OWNER: input.owner, DAG_NUMBER: input.dagNumber, PAGE_NO: input.page, PAGE_SIZE: input.pageSize,
    }), "khatians", signal);
    const container = dataRecord(data);
    const rows = records(container);
    const meta = container.meta && typeof container.meta === "object" ? container.meta as JsonRecord : {};
    const total = optionalNumber(meta, "totalItems", "TOTAL", "total", "itemCount")
      ?? optionalNumber(container, "totalItems", "TOTAL", "total");
    const totalPages = optionalNumber(meta, "totalPages", "TOTAL_PAGES", "lastPage");
    let items = normalizeRows(rows, (row) => normalizeKhatian(row, { jlNumberId: input.jlNumberId }), "khatians");

    // Exact khatian searches can omit the trailing ellipsis even when their
    // compact owner/dag columns contain just the first entry. Try the fuller
    // public mirror for exact-number searches as well, not only explicit "...".
    if (input.sourceMode !== "official") {
      const enrichedRows = await fetchEnrichedKhatianList(input, signal);
      if (enrichedRows?.length) {
        try {
          const rawById = new Map<number, JsonRecord[]>();
          for (const candidate of enrichedRows) {
            const candidateId = optionalNumber(candidate, "ID", "id");
            if (!candidateId) continue;
            const bucket = rawById.get(candidateId) ?? [];
            bucket.push(candidate);
            rawById.set(candidateId, bucket);
          }

          items = items.map((official) => {
            const candidate = rawById.get(official.ID)?.find((row) =>
              mirrorRecordMatchesBase(official, row, input.surveyKey),
            );
            if (!candidate) return official;
            const enriched = normalizeKhatian(candidate, {
              jlNumberId: input.jlNumberId,
              mouzaId: official.MOUZA_ID,
            });
            return mergeKhatianRowPreferFuller(official, enriched);
          });
        } catch {
          // keep official items
        }
      }
    }

    return {
      items,
      page: input.page, pageSize: input.pageSize, total,
      hasNextPage: totalPages ? input.page < totalPages : rows.length === input.pageSize,
    };
  },

  async getKhatian(surveyKey, id, signal, options): Promise<KhatianDetails> {
    const payload = await requestJson(`${DLRMS_API_URL}/index-khatian/${surveyKey}/${id}`, "khatian-details", signal);
    const row = dataRecord(payload);
    let base = {
      ...normalizeKhatian(row),
      KHATIAN_ENTRY_ID: optionalNumber(row, "KHATIAN_ENTRY_ID"),
      IS_LOCKED: optionalNumber(row, "IS_LOCKED") ?? 0,
      DIVISION_NAME: optionalString(row, "DIVISION_NAME"),
      DISTRICT_NAME: optionalString(row, "DISTRICT_NAME"),
      UPAZILA_NAME: optionalString(row, "UPAZILA_NAME"),
      JL_NUMBER: optionalString(row, "JL_NUMBER"),
      MOUZA_NAME: optionalString(row, "MOUZA_NAME"),
      SURVEY_ID: optionalNumber(row, "SURVEY_ID"),
      SURVEY_NAME: optionalString(row, "SURVEY_NAME"),
      TOTAL_LAND: optionalString(row, "TOTAL_LAND", "totalLand", "LAND_AMOUNT", "landAmount", "LAND_VALUE", "landValue", "KHATIAN_AREA", "khatianArea", "AMOUNT", "amount", "TOTAL_AREA", "totalArea"),
      PUBLIC_RECORD: sanitizePublicRecord(row),
    };

    // Official detail endpoint frequently returns truncated or incomplete
    // OWNERS/DAGS/GUARDIANS. Always expand via the public list path so
    // full-khatian views and PDF exports match complete public lists.
    if (base.JL_NUMBER_ID) {
      try {
        const listPage = await this.listKhatians(
          {
            surveyKey,
            jlNumberId: base.JL_NUMBER_ID,
            page: 1,
            pageSize: 50,
            khatianNo: base.KHATIAN_NO,
            sourceMode: options?.officialOnly ? "official" : "enriched",
          },
          signal,
        );
        const match =
          listPage.items.find((item) => item.ID === base.ID &&
            item.KHATIAN_NO.trim() === base.KHATIAN_NO.trim() &&
            (!item.JL_NUMBER_ID || item.JL_NUMBER_ID === base.JL_NUMBER_ID));
        if (match) {
          base = {
            ...base,
            OWNERS: preferFullerField(base.OWNERS, match.OWNERS),
            DAGS: preferFullerField(base.DAGS, match.DAGS),
            GUARDIANS: preferFullerField(base.GUARDIANS, match.GUARDIANS),
            TOTAL_LAND:
              preferFullerField(base.TOTAL_LAND ?? "", match.TOTAL_LAND ?? "") || base.TOTAL_LAND,
            PUBLIC_RECORD: {
              ...(base.PUBLIC_RECORD ?? {}),
              // Reuse the already validated list expansion inside FullKhatian
              // instead of immediately issuing the same exact-list request.
              LANDBD_LIST_EXPANSION: match,
            },
          };
        }
      } catch {
        // Keep official detail payload if list expansion fails.
      }
    }

    return base;
  },
};
