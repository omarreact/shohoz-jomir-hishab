import "server-only";
import { importPKCS8, SignJWT } from "jose";
import type { CmsPage, CmsSlug } from "@/src/lib/cms-store";
import { parseSheetsCms } from "./googleSheetsCmsSchema";

let tokenCache: { value: string; expires: number } | undefined;
let pageCache: { value: Map<CmsSlug,CmsPage>; expires: number } | undefined;
let pending: Promise<Map<CmsSlug,CmsPage>> | undefined;

async function token() {
  if (tokenCache && tokenCache.expires > Date.now()) return tokenCache.value;
  const email=process.env.LANDBD_SHEETS_CLIENT_EMAIL;
  const raw=process.env.LANDBD_SHEETS_PRIVATE_KEY;
  if (!email || !raw) throw new Error("Google Sheets credentials not configured");
  const key=await importPKCS8(raw.replace(/\\n/g,"\n"),"RS256");
  const assertion=await new SignJWT({scope:"https://www.googleapis.com/auth/spreadsheets.readonly"})
    .setProtectedHeader({alg:"RS256",typ:"JWT"}).setIssuer(email)
    .setAudience("https://oauth2.googleapis.com/token").setIssuedAt().setExpirationTime("5m").sign(key);
  const response=await fetch("https://oauth2.googleapis.com/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({grant_type:"urn:ietf:params:oauth:grant-type:jwt-bearer",assertion}),redirect:"error",signal:AbortSignal.timeout(10000),cache:"no-store"});
  if(!response.ok)throw new Error("Google Sheets token exchange failed");
  const result=await response.json() as {access_token?:string;expires_in?:number};
  if(!result.access_token||typeof result.expires_in!=="number"||result.expires_in<=60)throw new Error("Google Sheets token invalid");
  tokenCache={value:result.access_token,expires:Date.now()+Math.min(result.expires_in-60,3000)*1000};
  return tokenCache.value;
}

async function loadPages() {
  const id=process.env.LANDBD_SHEETS_DOCUMENT_ID;
  if (!id || !/^[A-Za-z0-9_-]{20,100}$/.test(id)) throw new Error("Google Sheets document ID not configured");
  // Read only the fixed CMS range. Do not accept arbitrary client-selected ranges.
  const url=new URL("https://sheets.googleapis.com/v4/spreadsheets/"+id+"/values/"+encodeURIComponent("CMS_Pages!A1:I1000"));
  url.searchParams.set("valueRenderOption","FORMULA");
  const response=await fetch(url,{headers:{Authorization:"Bearer "+await token()},redirect:"error",signal:AbortSignal.timeout(10000),cache:"no-store"});
  if(!response.ok)throw new Error("Google Sheets read failed");
  const data=await response.json() as {values?:unknown};
  const pages=parseSheetsCms(data.values);
  pageCache={value:pages,expires:Date.now()+60000};
  return pages;
}

/** Preview-only, read-only CMS pilot. No writes, no authentication or pricing data. */
export async function getGoogleSheetsCmsPage(slug:CmsSlug):Promise<CmsPage|null> {
  if(process.env.LANDBD_ENV!=="preview" || process.env.LANDBD_CMS_SOURCE!=="google-sheets")throw new Error("Google Sheets preview disabled");
  if(pageCache && pageCache.expires>Date.now())return pageCache.value.get(slug)??null;
  pending??=loadPages().finally(()=>{pending=undefined;});
  return (await pending).get(slug)??null;
}
