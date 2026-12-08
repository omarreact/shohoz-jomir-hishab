import { rasterizePolygonMask } from "./polygonMask";
import { lngLatTo3857 } from "./webMercatorTiles";

/** Straightforward per-scanline reference (the original implementation). */
function reference(opts: Parameters<typeof rasterizePolygonMask>[0]): Uint8Array {
  const { rings, width, height, originX, originY, resolution } = opts;
  const mask = new Uint8Array(width * height);
  const pixelRings: number[][][] = [];
  for (const ring of rings) {
    const pr: number[][] = [];
    for (const c of ring) {
      const [x, y] = lngLatTo3857(Number(c[0]), Number(c[1]));
      pr.push([(x - originX) / resolution, (originY - y) / resolution]);
    }
    if (pr.length >= 3) pixelRings.push(pr);
  }
  let minY = height;
  let maxY = 0;
  for (const ring of pixelRings) for (const [, py] of ring) {
    minY = Math.min(minY, Math.floor(py));
    maxY = Math.max(maxY, Math.ceil(py));
  }
  minY = Math.max(0, minY);
  maxY = Math.min(height - 1, maxY);
  for (let y = minY; y <= maxY; y++) {
    const ys = y + 0.5;
    const nodes: number[] = [];
    for (const ring of pixelRings) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const yi = ring[i][1];
        const yj = ring[j][1];
        if (yi > ys !== yj > ys) nodes.push(ring[i][0] + ((ys - yi) * (ring[j][0] - ring[i][0])) / (yj - yi));
      }
    }
    nodes.sort((a, b) => a - b);
    for (let n = 0; n + 1 < nodes.length; n += 2) {
      let x0 = Math.ceil(nodes[n]);
      let x1 = Math.floor(nodes[n + 1]);
      if (x1 < 0 || x0 >= width) continue;
      x0 = Math.max(0, x0);
      x1 = Math.min(width - 1, x1);
      for (let x = x0; x <= x1; x++) mask[y * width + x] = 1;
    }
  }
  return mask;
}

describe("rasterizePolygonMask parity", () => {
  it("matches the reference on random multi-ring polygons (incl. clipped and integer-aligned edges)", () => {
    let s = 12345;
    const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
    const [ox, oy] = lngLatTo3857(90.4, 23.8);
    for (let t = 0; t < 40; t++) {
      const rings: number[][][] = [];
      for (let r = 0; r < 1 + Math.floor(rnd() * 6); r++) {
        const cx = 90.4 + (rnd() - 0.2) * 0.004;
        const cy = 23.8 - (rnd() - 0.2) * 0.004;
        const ring: number[][] = [];
        for (let k = 0; k < 3 + Math.floor(rnd() * 8); k++) ring.push([cx + (rnd() - 0.5) * 0.0015, cy + (rnd() - 0.5) * 0.0015]);
        rings.push(ring);
      }
      const o = { rings, width: 300, height: 260, originX: ox, originY: oy, resolution: 1.5 + rnd() };
      expect(Buffer.from(rasterizePolygonMask(o)).equals(Buffer.from(reference(o)))).toBe(true);
    }
  });
});
