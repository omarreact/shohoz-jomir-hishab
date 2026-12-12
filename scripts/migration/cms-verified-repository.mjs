import { SOURCE, COLLECTION, digest, preparePublishedCms } from "./cms-pilot-core.mjs";

// Staging-only read model. A reviewed migration run must be explicitly pinned.
export async function readVerifiedCmsPage(query, runId, slug) {
  if (typeof runId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(runId)) throw new Error("Explicit verified run UUID required");
  if (!["about","privacy","terms","faq","api-docs","homepage","navigation","footer","notice"].includes(slug)) throw new Error("Unknown CMS slug");
  const rows = await query("SELECT slug, source_update_time, payload_sha256, fields_json FROM migration_verified_cms_pages WHERE run_id=? AND slug=?", [runId,slug]);
  if (rows.length !== 1 || rows[0].slug !== slug) throw new Error("Verified CMS page unavailable");
  const row=rows[0], fields=JSON.parse(row.fields_json);
  if (digest(fields)!==row.payload_sha256) throw new Error("CMS digest mismatch");
  const checked=preparePublishedCms([{name:"projects/"+SOURCE+"/databases/(default)/documents/"+COLLECTION+"/"+slug,updateTime:row.source_update_time,fields}]);
  if (checked.rows.length!==1) throw new Error("CMS page is not published");
  const strings=["title","description","seoTitle","seoDescription"];
  if (strings.some(k=>typeof fields[k]?.stringValue!=="string") || !fields.sections || !fields.revision) throw new Error("CMS domain fields incomplete");
  const revision=Number(fields.revision.integerValue);
  if (!Number.isSafeInteger(revision)||revision<0) throw new Error("CMS revision cannot be represented safely");
  return {slug,revision,title:fields.title.stringValue,description:fields.description.stringValue,seoTitle:fields.seoTitle.stringValue,seoDescription:fields.seoDescription.stringValue,published:true,updatedAt:fields.updatedAt?.stringValue??null,sections:(fields.sections.arrayValue.values??[]).map(v=>({heading:v.mapValue.fields.heading.stringValue,body:v.mapValue.fields.body.stringValue}))};
}
