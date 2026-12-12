#!/usr/bin/env node
// Firestore -> D1 migration helper. READ-ONLY against Firestore (GET/list only).
// Credentials come from env: LANDBD_FIREBASE_PROJECT_ID / FIREBASE_PROJECT_ID,
// *_CLIENT_EMAIL, *_PRIVATE_KEY. Never prints credentials.
import { createSign } from "node:crypto";
import { writeFileSync, mkdirSync } from "node:fs";

const env = (k) => process.env["LANDBD_" + k] || process.env[k];
const PROJECT = env("FIREBASE_PROJECT_ID");
const EMAIL = env("FIREBASE_CLIENT_EMAIL");
let KEY = env("FIREBASE_PRIVATE_KEY") || "";
if (KEY.trim().startsWith("{")) { try { KEY = JSON.parse(KEY).private_key || ""; } catch { KEY = ""; } }
KEY = KEY.trim().replace(/^["']|["']$/g, "").replace(/\\n/g, "\n");
function requireCredentials() { if (!PROJECT || !EMAIL || !KEY.includes("PRIVATE KEY")) { console.error("missing Firebase credentials in env"); process.exit(2); } }
const BASE = "https://firestore.googleapis.com/v1/projects/" + (PROJECT || "unset") + "/databases/(default)/documents";

let token;
async function accessToken() {
  if (token) return token;
  requireCredentials();
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  // datastore scope; requests below are GET/list only.
  const unsigned = b64({ alg: "RS256", typ: "JWT" }) + "." + b64({ iss: EMAIL, sub: EMAIL, aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600, scope: "https://www.googleapis.com/auth/datastore" });
  const sig = createSign("RSA-SHA256").update(unsigned).sign(KEY).toString("base64url");
  const res = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: unsigned + "." + sig }) });
  if (!res.ok) throw new Error("token exchange failed " + res.status);
  token = (await res.json()).access_token;
  return token;
}
async function gget(url) {
  const res = await fetch(url, { headers: { authorization: "Bearer " + (await accessToken()) } });
  if (!res.ok) throw new Error("GET " + res.status + " " + url.replace(BASE, ""));
  return res.json();
}
async function gpost(url, body) { // listCollectionIds is a POST but read-only
  const res = await fetch(url, { method: "POST", headers: { authorization: "Bearer " + (await accessToken()), "content-type": "application/json" }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error("POST " + res.status);
  return res.json();
}
export async function listCollectionIds(parentPath = "") {
  const url = parentPath ? BASE + "/" + parentPath + ":listCollectionIds" : BASE + ":listCollectionIds";
  const ids = []; let pageToken;
  do { const j = await gpost(url, { pageSize: 300, pageToken }); ids.push(...(j.collectionIds || [])); pageToken = j.nextPageToken; } while (pageToken);
  return ids;
}
export async function listDocuments(collectionPath) {
  const docs = []; let pageToken;
  do {
    const u = new URL(BASE + "/" + collectionPath); u.searchParams.set("pageSize", "300"); if (pageToken) u.searchParams.set("pageToken", pageToken);
    const j = await gget(u.toString()); docs.push(...(j.documents || [])); pageToken = j.nextPageToken;
  } while (pageToken);
  return docs;
}
const rel = (name) => name.split("/documents/")[1];

// Walk all collections; subcollections are discovered per document.
export async function walk({ subcollections = true, onCollection } = {}) {
  const out = [];
  const queue = (await listCollectionIds()).map((c) => c);
  while (queue.length) {
    const col = queue.shift();
    const docs = await listDocuments(col);
    onCollection?.(col, docs.length);
    for (const d of docs) {
      out.push(d);
      if (subcollections) for (const sub of await listCollectionIds(rel(d.name))) queue.push(rel(d.name) + "/" + sub);
    }
  }
  return out;
}


// ---- D1 helpers (pure, offline) ----
const EXCLUDED_ROOTS = new Set(["landbdPrivateConfig", "config"]); // credentials: never copied
function decodeTyped(v) {
  if (!v || typeof v !== "object") return undefined;
  if ("nullValue" in v) return null;
  if ("booleanValue" in v) return v.booleanValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return Number(v.doubleValue);
  if ("timestampValue" in v) return v.timestampValue;
  if ("stringValue" in v) return v.stringValue;
  if ("referenceValue" in v) return v.referenceValue;
  if ("bytesValue" in v) return v.bytesValue;
  if ("geoPointValue" in v) return v.geoPointValue;
  if ("arrayValue" in v) return (v.arrayValue?.values || []).map(decodeTyped);
  if ("mapValue" in v) return Object.fromEntries(Object.entries(v.mapValue?.fields || {}).map(([k, x]) => [k, decodeTyped(x)]));
  return undefined;
}
const q = (s) => (s == null ? "NULL" : "'" + String(s).replace(/'/g, "''") + "'");
const EXCLUDED_PATHS = new Set(["siteSettings/rajuk_api_token"]); // credential stored in a settings doc
export function mirrorable(path) { const p = path.split("/"); return p.length >= 2 && p.length % 2 === 0 && !EXCLUDED_ROOTS.has(p[0]) && !EXCLUDED_PATHS.has(path); }
export function toUpsertSql(doc, syncedAt) {
  const parts = doc.path.split("/");
  const data = Object.fromEntries(Object.entries(doc.fields || {}).map(([k, v]) => [k, decodeTyped(v)]));
  return "INSERT INTO firestore_docs (path, collection, doc_id, fields_json, data_json, create_time, update_time, synced_at, source) VALUES (" +
    [q(doc.path), q(parts.slice(0, -1).join("/")), q(parts[parts.length - 1]), q(JSON.stringify(doc.fields || {})), q(JSON.stringify(data)), q(doc.createTime), q(doc.updateTime), q(syncedAt), "'backfill'"].join(", ") +
    ") ON CONFLICT(path) DO UPDATE SET fields_json = excluded.fields_json, data_json = excluded.data_json, create_time = excluded.create_time, update_time = excluded.update_time, synced_at = excluded.synced_at, source = excluded.source" +
    " WHERE firestore_docs.update_time IS NULL OR excluded.update_time IS NULL OR excluded.update_time >= firestore_docs.update_time;";
}
// Canonical JSON (sorted keys) so key order never causes false parity diffs.
const canon = (v) => Array.isArray(v) ? "[" + v.map(canon).join(",") + "]" : v && typeof v === "object" ? "{" + Object.keys(v).sort().map((k) => JSON.stringify(k) + ":" + canon(v[k])).join(",") + "}" : JSON.stringify(v);
export async function sha(s) { const { createHash } = await import("node:crypto"); return createHash("sha256").update(s).digest("hex"); }
export async function parity(exportDocs, d1Rows) {
  const src = new Map(); for (const d of exportDocs) if (mirrorable(d.path)) src.set(d.path, d);
  const dst = new Map(d1Rows.map((r) => [r.path, r]));
  const perCollection = {}; const diffs = [];
  const key = (p) => p.split("/").slice(0, -1).filter((_, i) => i % 2 === 0).join("/*/");
  for (const [path, d] of src) {
    const c = (perCollection[key(path)] ??= { firestore: 0, d1: 0, matched: 0 }); c.firestore++;
    const r = dst.get(path);
    if (!r) { diffs.push({ path, issue: "missing in D1" }); continue; }
    const d1Sha = r.sha ?? (await sha(canon(JSON.parse(r.fields_json))));
    if ((await sha(canon(d.fields || {}))) === d1Sha) c.matched++;
    else if (r.update_time && d.updateTime && r.update_time > d.updateTime) c.matched++; // newer dual-write in D1
    else diffs.push({ path, issue: "content differs" });
  }
  for (const [path] of dst) { const c = (perCollection[key(path)] ??= { firestore: 0, d1: 0, matched: 0 }); c.d1++; if (!src.has(path)) diffs.push({ path, issue: "extra in D1" }); }
  return { perCollection, diffs };
}

const mode = process.argv[2] || "--plan";
if (mode === "--inventory" || mode === "--export") {
  const counts = {};
  const docs = await walk({ subcollections: !process.argv.includes("--no-sub"), onCollection: (c, n) => { const key = c.split("/").filter((_, i) => i % 2 === 0).join("/*/"); counts[key] = (counts[key] || 0) + n; } });
  console.log(JSON.stringify({ totalDocs: docs.length, counts }, null, 1));
  if (mode === "--export") {
    const dir = process.argv[3] || "./private-export";
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    writeFileSync(dir + "/firestore-export.json", JSON.stringify(docs.map((d) => ({ path: rel(d.name), fields: d.fields || {}, createTime: d.createTime, updateTime: d.updateTime }))), { mode: 0o600 });
    console.log("export written to " + dir + " (contents not printed; keep it private, never commit it)");
  }
} else if (mode === "--to-sql") {
  const { readFileSync } = await import("node:fs");
  const docs = JSON.parse(readFileSync(process.argv[3], "utf8"));
  const now = new Date().toISOString();
  const lines = docs.filter((d) => mirrorable(d.path)).map((d) => toUpsertSql(d, now));
  writeFileSync(process.argv[4], lines.join("\n") + "\n", { mode: 0o600 });
  console.log(JSON.stringify({ statements: lines.length, skippedPrivate: docs.length - lines.length }));
} else if (mode === "--parity") {
  const { readFileSync } = await import("node:fs");
  const res = await parity(JSON.parse(readFileSync(process.argv[3], "utf8")), JSON.parse(readFileSync(process.argv[4], "utf8")));
  console.log(JSON.stringify({ perCollection: res.perCollection, diffCount: res.diffs.length, sampleDiffs: res.diffs.slice(0, 20).map((d) => ({ collection: d.path.split("/")[0], issue: d.issue })) }, null, 1));
} else {
  console.log([
    "Firestore -> D1 migration helper (read-only against Firestore).",
    "  --inventory [--no-sub]          count documents per collection",
    "  --export <dir>                  write a private JSON export (0600)",
    "  --to-sql <export.json> <out>    build idempotent D1 upserts (skips private config)",
    "  --parity <export.json> <d1.json> compare counts + SHA-256 of typed fields",
    "                                  (d1.json rows: {path, fields_json|sha, update_time})",
  ].join("\n"));
}
