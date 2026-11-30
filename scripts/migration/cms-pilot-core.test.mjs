import test from "node:test";
import assert from "node:assert/strict";
import { canonicalJson, digest, preparePublishedCms, verifyRows } from "./cms-pilot-core.mjs";
const doc = (slug="about", fields={published:{booleanValue:true},title:{stringValue:"পরীক্ষা"}}) => ({
  name:"projects/smart-khotiyan/databases/(default)/documents/landbdCmsPages/"+slug,
  updateTime:"2026-11-30T00:00:00.123456Z",fields
});
test("stable typed JSON digest with Bengali text and exact integer strings",()=>{
  const x={revision:{integerValue:"9007199254740993"},title:{stringValue:"পরীক্ষা"}};
  assert.equal(digest(x),digest({title:x.title,revision:x.revision}));
  assert.match(canonicalJson(x),/9007199254740993/);
});
test("only published known CMS records enter pilot",()=>{
  const x=preparePublishedCms([doc(),doc("notice",{published:{booleanValue:false}})]);
  assert.equal(x.rows.length,1);assert.equal(x.skipped,1);
  assert.equal(x.rows[0].path,"landbdCmsPages/about");
  assert.throws(()=>preparePublishedCms([doc("users")]),/Unknown or duplicate/);
  assert.throws(()=>preparePublishedCms([doc(),doc()]),/Unknown or duplicate/);
});
test("reject unreviewed fields and inconsistent identity",()=>{
  assert.throws(()=>preparePublishedCms([doc("about",{published:{booleanValue:true},privateKey:{stringValue:"synthetic"}})]),/Unreviewed/);
  assert.throws(()=>preparePublishedCms([doc("about",{published:{booleanValue:true},slug:{stringValue:"privacy"}})]),/slug mismatch/);
});
test("verify counts, exact timestamps and actual content digest",()=>{
  const {rows}=preparePublishedCms([doc()]);
  const r=rows[0];const stored={document_path:r.path,source_update_time:r.updateTime,payload_sha256:r.sha256,fields_json:r.fields};
  assert.doesNotThrow(()=>verifyRows(rows,[stored]));
  assert.throws(()=>verifyRows(rows,[]),/count mismatch/);
  assert.throws(()=>verifyRows(rows,[{...stored,fields_json:"{}"}]),/verification failed/);
});

import { readVerifiedCmsPage } from "./cms-verified-repository.mjs";
test("verified CMS read model pins a run, validates hashes and preserves domain values", async()=>{
  const run="12345678-1234-1234-1234-123456789abc";
  const fields={published:{booleanValue:true},title:{stringValue:"পরীক্ষা"},description:{stringValue:"বর্ণনা"},seoTitle:{stringValue:"শিরোনাম"},seoDescription:{stringValue:"বিবরণ"},revision:{integerValue:"2"},sections:{arrayValue:{values:[]}}};
  const row={slug:"about",source_update_time:"2026-11-30T00:00:00.123456Z",payload_sha256:digest(fields),fields_json:canonicalJson(fields)};
  const result=await readVerifiedCmsPage(async(sql,params)=>{assert.match(sql,/migration_verified_cms_pages/);assert.deepEqual(params,[run,"about"]);return [row]},run,"about");
  assert.equal(result.title,"পরীক্ষা");assert.equal(result.revision,2);
  await assert.rejects(readVerifiedCmsPage(async()=>[],"synthetic-cms-pilot-20261130","about"),/UUID required/);
  await assert.rejects(readVerifiedCmsPage(async()=>[],run,"about"),/unavailable/);
  await assert.rejects(readVerifiedCmsPage(async()=>[{...row,fields_json:"{}"}],run,"about"),/digest mismatch/);
});
