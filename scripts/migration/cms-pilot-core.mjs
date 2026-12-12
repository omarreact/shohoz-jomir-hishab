import { createHash } from "node:crypto";

export const SOURCE = "smart-khotiyan";
export const COLLECTION = "landbdCmsPages";
export const STAGE_ID = "fa4b13e9-c750-48f6-98d2-a642c8f25641";
const slugs = new Set(["about","privacy","terms","faq","api-docs","homepage","navigation","footer","notice"]);
const allowed = new Set(["slug","title","description","sections","published","seoTitle","seoDescription","revision","updatedAt"]);

export function canonicalJson(value) {
  if (Array.isArray(value)) return "[" + value.map(canonicalJson).join(",") + "]";
  if (value !== null && typeof value === "object") return "{" + Object.keys(value).sort().map(k => JSON.stringify(k) + ":" + canonicalJson(value[k])).join(",") + "}";
  const encoded = JSON.stringify(value);
  if (encoded === undefined) throw new Error("Unsupported JSON value");
  return encoded;
}
export function digest(value) { return createHash("sha256").update(canonicalJson(value)).digest("hex"); }
const object = v => v !== null && typeof v === "object" && !Array.isArray(v);
const only = (v, keys) => object(v) && Object.keys(v).every(k => keys.includes(k));
const typedString = v => only(v, ["stringValue"]) && typeof v.stringValue === "string";
function validField(key, value) {
  if (["slug","title","description","seoTitle","seoDescription"].includes(key)) return typedString(value);
  if (key === "published") return only(value, ["booleanValue"]) && typeof value.booleanValue === "boolean";
  if (key === "revision") return only(value, ["integerValue"]) && typeof value.integerValue === "string" && /^\d+$/.test(value.integerValue);
  if (key === "updatedAt") return typedString(value) || (only(value, ["nullValue"]) && value.nullValue === null);
  if (key === "sections") {
    if (!only(value, ["arrayValue"]) || !only(value.arrayValue, ["values"])) return false;
    const entries = value.arrayValue.values ?? [];
    return Array.isArray(entries) && entries.length <= 40 && entries.every(item =>
      only(item, ["mapValue"]) && only(item.mapValue, ["fields"]) &&
      only(item.mapValue.fields, ["heading","body"]) &&
      typedString(item.mapValue.fields.heading) && typedString(item.mapValue.fields.body));
  }
  return false;
}
export function preparePublishedCms(documents) {
  if (!Array.isArray(documents) || documents.length > slugs.size) throw new Error("Unexpected CMS inventory size");
  const prefix = "projects/" + SOURCE + "/databases/(default)/documents/" + COLLECTION + "/";
  const seen = new Set(), rows = [];
  let skipped = 0;
  for (const d of documents) {
    if (!object(d) || typeof d.name !== "string" || !d.name.startsWith(prefix)) throw new Error("Unexpected source document");
    const slug = d.name.slice(prefix.length);
    if (!slugs.has(slug) || seen.has(slug)) throw new Error("Unknown or duplicate CMS slug");
    seen.add(slug);
    if (!object(d.fields) || !validField("published",d.fields.published)) throw new Error("Missing explicit publication state");
    if (d.fields.published.booleanValue !== true) { skipped++; continue; }
    if (!Object.keys(d.fields).every(k => allowed.has(k) && validField(k,d.fields[k]))) throw new Error("Unreviewed CMS field or type; import blocked");
    if (d.fields.slug && d.fields.slug.stringValue !== slug) throw new Error("CMS slug mismatch");
    if (typeof d.updateTime !== "string" || !Number.isFinite(Date.parse(d.updateTime))) throw new Error("Missing source update time");
    const fields = canonicalJson(d.fields);
    if (Buffer.byteLength(fields) > 90_000) throw new Error("CMS row exceeds pilot request budget");
    rows.push({path:COLLECTION+"/"+slug,updateTime:d.updateTime,fields,sha256:digest(d.fields)});
  }
  return {rows,skipped};
}
export function verifyRows(expected, stored) {
  if (expected.length !== stored.length) throw new Error("Document count mismatch");
  const map = new Map(stored.map(r => [r.document_path,r]));
  if (map.size !== stored.length) throw new Error("Duplicate stored paths");
  for (const e of expected) {
    const r = map.get(e.path);
    if (!r || r.source_update_time !== e.updateTime || r.payload_sha256 !== e.sha256 ||
        digest(JSON.parse(r.fields_json)) !== e.sha256) throw new Error("Read-back verification failed");
  }
}
