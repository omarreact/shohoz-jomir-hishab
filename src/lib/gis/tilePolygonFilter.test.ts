import { rectIntersectsRings, ringsTo3857, tilesIntersectingRings } from "./tilePolygonFilter";
import { lngLatTo3857, tileOrigin3857 } from "./webMercatorTiles";

const sq = (x0: number, y0: number, x1: number, y1: number): Array<[number, number]> => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
  [x0, y0],
];

describe("tilePolygonFilter", () => {
  it("detects overlap, containment and separation", () => {
    const rect = { xmin: 0, ymin: 0, xmax: 10, ymax: 10 };
    expect(rectIntersectsRings(rect, [sq(5, 5, 20, 20)])).toBe(true); // partial overlap
    expect(rectIntersectsRings(rect, [sq(-5, -5, 50, 50)])).toBe(true); // polygon covers rect
    expect(rectIntersectsRings(rect, [sq(2, 2, 3, 3)])).toBe(true); // polygon inside rect
    expect(rectIntersectsRings(rect, [sq(11, 11, 20, 20)])).toBe(false); // separate
    // Thin diagonal sliver crossing the rect without vertices inside.
    const sliver: Array<[number, number]> = [[-5, 4], [15, 6], [15, 6.1], [-5, 4.1]];
    expect(rectIntersectsRings(rect, [sliver])).toBe(true);
  });

  it("keeps only tiles touched by the polygon and drops bbox corner tiles", () => {
    const z = 17;
    // Build a 5x6 tile grid like Badda at z17 and put an L-shaped polygon in it.
    const range = { minX: 100, minY: 200, maxX: 104, maxY: 205 };
    const o = tileOrigin3857(z, range.minX, range.minY);
    const ts = 256 * o.resolution;
    // L shape in 3857: left column (all rows) + bottom row.
    const X = (tx: number) => o.originX + tx * ts;
    const Y = (ty: number) => o.originY - ty * ts;
    const lShape: Array<[number, number]> = [
      [X(0.2), Y(0.2)],
      [X(1.0), Y(0.2)],
      [X(1.0), Y(5.0)],
      [X(4.8), Y(5.0)],
      [X(4.8), Y(5.8)],
      [X(0.2), Y(5.8)],
      [X(0.2), Y(0.2)],
    ];
    const keep = tilesIntersectingRings([lShape], z, range, 256, 0);
    // Edges on tile boundaries conservatively keep both neighbouring tiles.
    expect(keep.size).toBe(18);
    expect(keep.has("100/200")).toBe(true);
    expect(keep.has("104/205")).toBe(true);
    expect(keep.has("104/200")).toBe(false); // top-right corner of bbox is outside the L
    expect(keep.has("102/202")).toBe(false);
  });

  it("converts lng/lat rings to EPSG:3857", () => {
    const rings = ringsTo3857([[[90.4, 23.8], [90.41, 23.8], [90.41, 23.81], [90.4, 23.8]]]);
    expect(rings).toHaveLength(1);
    expect(rings[0][0]).toEqual(lngLatTo3857(90.4, 23.8));
  });
});
