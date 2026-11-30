import type { CmsPage, CmsSlug } from "@/src/lib/cms-store";

const HEADER = ["slug","title","description","sections_json","revision","published","seo_title","seo_description","updated_at"];
const SLUGS = new Set(["about","privacy","terms","faq","api-docs","homepage","navigation","footer","notice"]);

export function parseSheetsCms(values: unknown): Map<CmsSlug, CmsPage> {
  if (!Array.isArray(values) || !Array.isArray(values[0]) || JSON.stringify(values[0]) !== JSON.stringify(HEADER)) {
    throw new Error("Google Sheets CMS schema mismatch");
  }
  const pages = new Map<CmsSlug, CmsPage>();
  for (const row of values.slice(1)) {
    if (!Array.isArray(row)) throw new Error("Invalid CMS row");
    if (row.every(v => v === "" || v == null)) continue;
    if (row.length < 8 || row.length > 9 || typeof row[0] !== "string" || !SLUGS.has(row[0])) throw new Error("Invalid CMS row");
    const [slug,title,description,rawSections,revision,published,seoTitle,seoDescription,updatedAt=""] = row;
    if (pages.has(slug as CmsSlug) || typeof published !== "boolean" || !Number.isSafeInteger(revision) || revision < 0) throw new Error("Invalid CMS identity or state");
    const strings=[title,description,rawSections,seoTitle,seoDescription,updatedAt];
    if (strings.some(v => typeof v !== "string" || v.startsWith("=") || v.length > 50000)) throw new Error("Invalid CMS literal field");
    if (updatedAt && !Number.isFinite(Date.parse(updatedAt))) throw new Error("Invalid CMS date");
    const sections: unknown = JSON.parse(rawSections);
    if (!Array.isArray(sections) || sections.length > 40 || !sections.every(s => s && typeof s === "object" && typeof s.heading === "string" && typeof s.body === "string")) throw new Error("Invalid CMS sections");
    pages.set(slug as CmsSlug,{slug:slug as CmsSlug,title:published?title:"",description:published?description:"",sections:published?sections:[],revision,published,seoTitle:published?seoTitle:"",seoDescription:published?seoDescription:"",updatedAt:updatedAt||null});
  }
  return pages;
}
