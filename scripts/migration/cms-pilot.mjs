#!/usr/bin/env node
// Run only from an approved Node 22 environment. Never log data or credentials.
import { randomUUID } from "node:crypto";
import { SOURCE, COLLECTION, STAGE_ID, preparePublishedCms, verifyRows } from "./cms-pilot-core.mjs";

const mode = process.argv[2] ?? "--plan";
if (process.argv.length > 3 || !["--plan","--read-source","--import-stage"].includes(mode)) {
  console.error("Usage: node scripts/migration/cms-pilot.mjs [--plan|--read-source|--import-stage]");
  process.exit(1);
}
if (mode === "--plan") {
  console.log(JSON.stringify({mode,source:SOURCE,collection:COLLECTION,destination:STAGE_ID,scope:"published CMS pages only",sourceWrites:false,stageWrites:false},null,2));
  process.exit(0);
}

async function sourceRows() {
  if (process.env.LANDBD_MIGRATION_SOURCE_PROJECT !== SOURCE) throw new Error("Explicit source project mismatch");
  const { applicationDefault } = await import("firebase-admin/app");
  const { access_token } = await applicationDefault().getAccessToken();
  const url = new URL("https://firestore.googleapis.com/v1/projects/"+SOURCE+"/databases/(default)/documents/"+COLLECTION);
  url.searchParams.set("pageSize","100");
  const response = await fetch(url,{headers:{Authorization:"Bearer "+access_token},redirect:"error",signal:AbortSignal.timeout(30000)});
  if (!response.ok) throw new Error("Source read failed ("+response.status+")");
  const data = await response.json();
  if (data.nextPageToken) throw new Error("Unexpected pagination; review collection before importing");
  return preparePublishedCms(data.documents ?? []);
}

const account = process.env.CLOUDFLARE_ACCOUNT_ID;
const token = process.env.CLOUDFLARE_API_TOKEN;
async function query(sql, params=[]) {
  const res = await fetch("https://api.cloudflare.com/client/v4/accounts/"+account+"/d1/database/"+STAGE_ID+"/query",{
    method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},
    body:JSON.stringify({sql,params}),redirect:"error",signal:AbortSignal.timeout(30000)
  });
  if (!res.ok) throw new Error("Stage D1 request failed ("+res.status+")");
  const body=await res.json();
  if (!body.success || !Array.isArray(body.result) || body.result.length!==1 || !body.result[0].success) throw new Error("Stage D1 query failed");
  return body.result[0].results ?? [];
}
async function importStage(rows) {
  if (account !== "815dd6892edc628128dc65a992086cf9" || !token) throw new Error("Approved staging account/token required");
  if (process.env.LANDBD_MIGRATION_TARGET !== STAGE_ID) throw new Error("Explicit staging target mismatch");
  if (!rows.length) throw new Error("No published source documents; no empty import");
  const runId=randomUUID();
  await query("INSERT INTO migration_runs(run_id,source_project,state,created_at) VALUES(?,?,?,?)",[runId,SOURCE,"importing",new Date().toISOString()]);
  try {
    for (const r of rows) {
      await query("INSERT INTO firestore_stage_documents(run_id,document_path,collection_path,source_update_time,payload_sha256,fields_json) VALUES(?,?,?,?,?,?)",[runId,r.path,COLLECTION,r.updateTime,r.sha256,r.fields]);
    }
    await query("UPDATE migration_runs SET state='verifying' WHERE run_id=? AND state='importing'",[runId]);
    const stored=await query("SELECT document_path,source_update_time,payload_sha256,fields_json FROM firestore_stage_documents WHERE run_id=? AND collection_path=?",[runId,COLLECTION]);
    verifyRows(rows,stored);
    const checkedAt=new Date().toISOString();
    await query("INSERT INTO migration_collection_checks(run_id,collection_path,source_count,target_count,verified_at) VALUES(?,?,?,?,?)",[runId,COLLECTION,String(rows.length),String(stored.length),checkedAt]);
    await query("UPDATE migration_runs SET state='verified',completed_at=? WHERE run_id=? AND state='verifying'",[checkedAt,runId]);
    return {runId,verified:stored.length};
  } catch {
    await query("UPDATE migration_runs SET state='failed',completed_at=? WHERE run_id=? AND state IN ('importing','verifying')",[new Date().toISOString(),runId]).catch(()=>{});
    throw new Error("Stage import failed; review run "+runId+" before retrying");
  }
}
try {
  const {rows,skipped}=await sourceRows();
  const report={mode,source:SOURCE,collection:COLLECTION,publishedCount:rows.length,unpublishedSkipped:skipped,payloadBytes:rows.reduce((n,r)=>n+Buffer.byteLength(r.fields),0)};
  if (mode==="--import-stage") Object.assign(report,await importStage(rows));
  console.log(JSON.stringify(report,null,2));
} catch (err) {
  // Do not dump SDK/API error objects: they can contain authorization headers.
  console.error(err instanceof Error && /^(Source read failed|Stage import failed|Explicit|Approved|No published|Unexpected|Unknown or duplicate|Missing|Unreviewed|CMS |Stage D1)/.test(err.message) ? err.message : "Migration pilot failed; verify approved credentials, connectivity and source schema");
  process.exitCode=1;
}
