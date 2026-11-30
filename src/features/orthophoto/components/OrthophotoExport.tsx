"use client";

import { useRef, useState } from "react";
import { TILE_LIMIT, tileRange, tileUrl, referencing, type Bounds } from "../lib/xyz";

const keys = ["west", "south", "east", "north"] as const;
const labels = {west:"পশ্চিম দ্রাঘিমাংশ",south:"দক্ষিণ অক্ষাংশ",east:"পূর্ব দ্রাঘিমাংশ",north:"উত্তর অক্ষাংশ"};
const pause = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));
function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href=url; a.download=name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
async function imageTile(url: string, signal: AbortSignal) {
  const response = await fetch(url, { mode:"cors", credentials:"omit", signal, redirect:"error" });
  if (!response.ok) throw new Error("Tile HTTP " + response.status);
  if (!response.headers.get("content-type")?.startsWith("image/")) throw new Error("উৎসটি ইমেজ ফেরত দেয়নি।");
  const blob = await response.blob();
  if (blob.size > 4 * 1024 * 1024) throw new Error("টাইল অত্যধিক বড়।");
  return createImageBitmap(blob);
}
export default function OrthophotoExport() {
  const [fields,setFields]=useState({west:"",south:"",east:"",north:""});
  const [zoom,setZoom]=useState(22);
  const [allowed,setAllowed]=useState(false);
  const [busy,setBusy]=useState(false);
  const [status,setStatus]=useState("পাতিরা মৌজার যাচাইকৃত সীমানা দিন।");
  const [output,setOutput]=useState<{png:Blob;world:string;metadata:string}|null>(null);
  const controller=useRef<AbortController|null>(null);
  const bounds=Object.fromEntries(keys.map(k=>[k,fields[k].trim()===""?NaN:Number(fields[k])])) as Bounds;
  let range: ReturnType<typeof tileRange>|null=null;
  try {range=tileRange(bounds,zoom);} catch { /* inputs are incomplete */ }
  async function run(probe:boolean) {
    if (!range || !allowed || controller.current) return;
    if (!probe && range.count>TILE_LIMIT) {setStatus("এই জুমে একবারে রপ্তানির সীমা অতিক্রম করেছে। ছোট সীমানা বা কম জুম দিন।");return;}
    const r=range, z=zoom, c=new AbortController();
    controller.current=c;setBusy(true);setOutput(null);
    const timeout=setTimeout(()=>c.abort(),180000);
    let canvas:HTMLCanvasElement|undefined;
    try {
      if (probe) {
        const tile={z,x:Math.floor((r.minX+r.maxX)/2),y:Math.floor((r.minY+r.maxY)/2)};
        const bitmap=await imageTile(tileUrl(tile),c.signal);
        setStatus("নমুনা টাইল পাওয়া গেছে: "+bitmap.width+" × "+bitmap.height+" px। এটি native resolution বা সম্পূর্ণ coverage প্রমাণ করে না।");
        bitmap.close();return;
      }
      let size=0,done=0;
      for(let y=r.minY;y<=r.maxY;y++) for(let x=r.minX;x<=r.maxX;x++) {
        if(c.signal.aborted) throw new Error("বাতিল বা সময়সীমা শেষ।");
        const bitmap=await imageTile(tileUrl({z,x,y}),c.signal);
        try {
          if (!canvas) {
            size=bitmap.width;
            if (size!==bitmap.height || ![256,512].includes(size) ||
                r.columns*size>8192 || r.rows*size>8192 ||
                r.count*size*size>16777216) throw new Error("ইমেজ আকার এই ব্রাউজারের নিরাপদ সীমার বাইরে।");
            canvas=document.createElement("canvas");
            canvas.width=r.columns*size;canvas.height=r.rows*size;
          }
          if(bitmap.width!==size || bitmap.height!==size) throw new Error("টাইলের আকার অসঙ্গত।");
          const ctx=canvas.getContext("2d");
          if(!ctx) throw new Error("Canvas উপলব্ধ নয়।");
          ctx.drawImage(bitmap,(x-r.minX)*size,(y-r.minY)*size);
          setStatus("টাইল সংগ্রহ: "+(++done)+"/"+r.count);
        } finally {bitmap.close();}
        if(done<r.count) await pause(500);
      }
      if (!canvas || c.signal.aborted) throw new Error("রপ্তানি অসম্পূর্ণ।");
      const png=await new Promise<Blob>((resolve,reject)=>canvas!.toBlob(blob=>blob?resolve(blob):reject(new Error("PNG তৈরি ব্যর্থ।")),"image/png"));
      if(c.signal.aborted) throw new Error("রপ্তানি বাতিল।");
      const ref=referencing(r,z,size);
      setOutput({png,world:ref.worldFile,metadata:JSON.stringify({source:"https://settlement.gov.bd/Map/MapSearch",tileEndpoint:"https://tiles.settlement.gov.bd/Orthophoto/{z}/{x}/{y}",zoom:z,nativeResolutionVerified:false,scheme:"XYZ (assumed)",crs:ref.crs,requestedBounds:bounds,exportBounds4326:ref.bounds4326,exportBounds3857:ref.bounds3857,tileSize:size,tiles:r,coverage:"rectangular tile extent; mouza boundary and source pixel validity not verified",createdAt:new Date().toISOString()},null,2)});
      setStatus("সব অনুরোধকৃত টাইল সফলভাবে PNG-তে যুক্ত হয়েছে। মৌজার সম্পূর্ণতা স্বাধীনভাবে যাচাই করা হয়নি।");
    }catch(error){setStatus("রপ্তানি বন্ধ: "+(error instanceof Error?error.message:"অজানা ত্রুটি")+"। CORS, সার্ভারের সীমা ও উৎসের প্রাপ্যতা যাচাই করুন। অসম্পূর্ণ PNG প্রকাশ করা হয়নি।");}
    finally{clearTimeout(timeout);if(canvas){canvas.width=0;canvas.height=0;}controller.current=null;setBusy(false);}
  }
  const button="rounded-xl bg-emerald-800 px-4 py-3 font-semibold text-white disabled:opacity-40";
  return <section className="mx-auto max-w-4xl space-y-5 p-4 md:p-8">
    <header><p className="text-sm font-semibold text-emerald-700">LandBD · পরীক্ষামূলক GIS টুল</p><h1 className="text-2xl font-bold md:text-3xl">অর্থোফটো PNG এক্সপোর্ট</h1><p>লক্ষ্য: পাতিরা মৌজা। সরকারি উৎসের টাইল অনুমতি সাপেক্ষে মূল পিক্সেল আকারে যুক্ত করুন।</p></header>
    <div className="space-y-4 rounded-2xl border border-slate-300 bg-white p-5">
      <a className="text-emerald-800 underline" href="https://settlement.gov.bd/Map/MapSearch" target="_blank" rel="noreferrer">সরকারি Settlement ম্যাপ খুলুন</a>
      <p className="text-sm">যাচাইকৃত মৌজা সীমানা এখনো সংযুক্ত নয়। WGS84-এ সীমানার চারটি মান দিন। XYZ প্রক্ষেপণ ও native zoom উৎস থেকে নিশ্চিত করা বাকি।</p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {keys.map(k=><label key={k} className="grid gap-1">{labels[k]}<input className="rounded-lg border border-slate-300 p-2" type="number" step="any" disabled={busy} value={fields[k]} onChange={e=>{setOutput(null);setFields(v=>({...v,[k]:e.target.value}));}}/></label>)}
      </div>
      <label className="grid gap-1">টাইল জুম<select className="rounded-lg border border-slate-300 p-2" value={zoom} disabled={busy} onChange={e=>{setOutput(null);setZoom(Number(e.target.value));}}>{Array.from({length:8},(_,i)=>15+i).map(z=><option key={z}>{z}</option>)}</select></label>
      <p>{range?"টাইল: "+range.count+" · "+range.columns+" × "+range.rows:"সীমানা অসম্পূর্ণ"} · সীমা {TILE_LIMIT} টাইল, ১৬ মেগাপিক্সেল</p>
      <label className="flex items-start gap-2"><input type="checkbox" checked={allowed} disabled={busy} onChange={e=>setAllowed(e.target.checked)}/> উৎসের ডাউনলোড ও পুনর্ব্যবহারের অনুমতি আছে।</label>
      <div className="flex flex-wrap gap-2"><button className={button} disabled={busy||!range||!allowed} onClick={()=>void run(true)}>নমুনা টাইল পরীক্ষা</button><button className={button} disabled={busy||!range||!allowed||range.count>TILE_LIMIT} onClick={()=>void run(false)}>মূল পিক্সেলে PNG তৈরি</button>{busy&&<button className="rounded-xl border px-4 py-3" onClick={()=>controller.current?.abort()}>বাতিল</button>}</div>
      <p role="status" aria-live="polite" className="rounded-lg bg-slate-100 p-3 text-sm">{status}</p>
      {output&&<div className="flex flex-wrap gap-2"><button className={button} onClick={()=>save(output.png,"Patira-Orthophoto.png")}>PNG ডাউনলোড</button><button className={button} onClick={()=>save(new Blob([output.world],{type:"text/plain"}),"Patira-Orthophoto.pgw")}>PGW (EPSG:3857)</button><button className={button} onClick={()=>save(new Blob([output.metadata],{type:"application/json"}),"Patira-Orthophoto.json")}>Metadata JSON</button></div>}
    </div>
    <p className="text-sm text-slate-600">টাইলের পিক্সেল পুনরায় স্কেল করা হয় না। PNG একটি আয়তাকার mosaic; আইনি মৌজা সীমানা নয়। সরাসরি CORS অনুরোধ ব্যর্থ হলে কোনো proxy বা বিকল্প ছবি ব্যবহার করা হয় না। বৃহৎ full-mouza export-এর জন্য অনুমোদিত offline pipeline দরকার হতে পারে।</p>
  </section>;
}
