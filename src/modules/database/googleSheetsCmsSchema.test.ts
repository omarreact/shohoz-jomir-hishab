import { parseSheetsCms } from "./googleSheetsCmsSchema";

const headers=["slug","title","description","sections_json","revision","published","seo_title","seo_description","updated_at"];
const row=["about","পরীক্ষা","বর্ণনা",'[{"heading":"শিরোনাম","body":"কনটেন্ট"}]',0,true,"SEO","Description",""];

describe("Google Sheets CMS pilot",()=>{
 test("parses typed Bengali content and hides unpublished text",()=>{
  expect(parseSheetsCms([headers,row]).get("about")).toMatchObject({slug:"about",title:"পরীক্ষা",published:true,revision:0,sections:[{heading:"শিরোনাম",body:"কনটেন্ট"}]});
  const hidden=[...row];hidden[5]=false;
  expect(parseSheetsCms([headers,hidden]).get("about")).toMatchObject({title:"",description:"",sections:[],published:false});
 });
 test("rejects unexpected schema, duplicates and formulas",()=>{
  expect(()=>parseSheetsCms([["wrong"],row])).toThrow();
  expect(()=>parseSheetsCms([headers,row,row])).toThrow();
  const formula=[...row];formula[1]="=IMPORTDATA(\"https://example.com\")";
  expect(()=>parseSheetsCms([headers,formula])).toThrow();
  const invalid=[...row];invalid[5]="TRUE";
  expect(()=>parseSheetsCms([headers,invalid])).toThrow();
 });
});
