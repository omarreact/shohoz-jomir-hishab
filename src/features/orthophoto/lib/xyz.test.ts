import { tileRange, referencing } from "./xyz";
describe("orthophoto XYZ",()=>{
  it("rejects invalid bounds and zooms outside 10–22",()=>{
    expect(()=>tileRange({west:90,south:24,east:89,north:25},22)).toThrow();
    expect(()=>tileRange({west:90,south:24,east:91,north:25},23)).toThrow();
    expect(()=>tileRange({west:90,south:24,east:91,north:25},9)).toThrow();
  });
  it("computes coordinate metadata and pixel center for one tile",()=>{
    const r=tileRange({west:0.001,south:0.001,east:0.002,north:0.002},15);
    expect(r.count).toBe(1);
    const ref=referencing(r,15,256);
    expect(ref.bounds4326.west).toBeCloseTo(0);
    expect(ref.bounds4326.south).toBeCloseTo(0);
    const lines=ref.worldFile.trim().split("\n").map(Number);
    expect(lines[3]).toBe(-lines[0]);
    expect(lines[4]).toBeCloseTo(ref.bounds3857.west+lines[0]/2);
  });
});
