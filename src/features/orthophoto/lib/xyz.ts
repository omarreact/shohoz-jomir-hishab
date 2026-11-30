export const TILE_ORIGIN = "https://tiles.settlement.gov.bd/Orthophoto";
export const EARTH_HALF = 20037508.342789244;
export const TILE_LIMIT = 256;
export type Bounds = { west: number; south: number; east: number; north: number };
export type Tile = { x: number; y: number; z: number };
const MAX_LAT = 85.0511287798066;
export function tileRange(b: Bounds, z: number) {
  if (!Number.isInteger(z) || z < 15 || z > 22 ||
      !Object.values(b).every(Number.isFinite) ||
      b.west < -180 || b.east > 180 || b.west >= b.east ||
      b.south < -MAX_LAT || b.north > MAX_LAT || b.south >= b.north) {
    throw new Error("সঠিক WGS84 সীমানা ও জুম ১৫–২২ দিন।");
  }
  const n = 2 ** z;
  const x = (lon: number) => (lon + 180) / 360 * n;
  const y = (lat: number) => (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * n;
  const clamp = (v: number) => Math.max(0, Math.min(n - 1, v));
  const minX = clamp(Math.floor(x(b.west))), maxX = clamp(Math.ceil(x(b.east)) - 1);
  const minY = clamp(Math.floor(y(b.north))), maxY = clamp(Math.ceil(y(b.south)) - 1);
  return { minX, maxX, minY, maxY, columns: maxX-minX+1, rows: maxY-minY+1, count: (maxX-minX+1)*(maxY-minY+1) };
}
export function tileUrl(t: Tile) {
  return TILE_ORIGIN + "/" + t.z + "/" + t.x + "/" + t.y;
}
export function referencing(r: ReturnType<typeof tileRange>, z: number, size: number) {
  const span = 2 * EARTH_HALF / 2 ** z, pixel = span / size;
  const west = -EARTH_HALF + r.minX * span, north = EARTH_HALF - r.minY * span;
  const east = west + r.columns * span, south = north - r.rows * span;
  const lon = (x: number) => x / EARTH_HALF * 180;
  const lat = (y: number) => Math.atan(Math.sinh(y / EARTH_HALF * Math.PI)) * 180 / Math.PI;
  return { crs: "EPSG:3857", pixelSize: pixel, bounds3857: { west, south, east, north },
    bounds4326: { west: lon(west), south: lat(south), east: lon(east), north: lat(north) },
    worldFile: [pixel, 0, 0, -pixel, west+pixel/2, north-pixel/2].join("\n")+"\n" };
}
