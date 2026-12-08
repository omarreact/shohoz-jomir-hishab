/**
 * Decide which Web Mercator tiles intersect a set of WGS84 polygon rings.
 * Used to skip RAJUK cadastral tiles that lie outside the mouza, so the export
 * stays within the Cloudflare Workers external-subrequest budget.
 */

import { lngLatTo3857, tileOrigin3857 } from "./webMercatorTiles";

type Pt = [number, number];
type Rect = { xmin: number; ymin: number; xmax: number; ymax: number };

function pointInRect(p: Pt, r: Rect): boolean {
  return p[0] >= r.xmin && p[0] <= r.xmax && p[1] >= r.ymin && p[1] <= r.ymax;
}

/** Liang–Barsky segment vs axis-aligned rectangle. */
function segmentIntersectsRect(a: Pt, b: Pt, r: Rect): boolean {
  let t0 = 0;
  let t1 = 1;
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const checks: Array<[number, number]> = [
    [-dx, a[0] - r.xmin],
    [dx, r.xmax - a[0]],
    [-dy, a[1] - r.ymin],
    [dy, r.ymax - a[1]],
  ];
  for (const [p, q] of checks) {
    if (p === 0) {
      if (q < 0) return false;
      continue;
    }
    const t = q / p;
    if (p < 0) {
      if (t > t1) return false;
      if (t > t0) t0 = t;
    } else {
      if (t < t0) return false;
      if (t < t1) t1 = t;
    }
  }
  return true;
}

/** Even-odd point-in-polygon across all rings. */
function pointInRings(p: Pt, rings: Pt[][]): boolean {
  let inside = false;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i];
      const [xj, yj] = ring[j];
      if ((yi > p[1]) !== (yj > p[1])) {
        const x = ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi;
        if (p[0] < x) inside = !inside;
      }
    }
  }
  return inside;
}

export function rectIntersectsRings(rect: Rect, rings: Pt[][]): boolean {
  for (const ring of rings) {
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i];
      const b = ring[(i + 1) % ring.length];
      if (pointInRect(a, rect) || segmentIntersectsRect(a, b, rect)) return true;
    }
  }
  // Rectangle fully inside a polygon (no edge crosses it).
  const corners: Pt[] = [
    [rect.xmin, rect.ymin],
    [rect.xmax, rect.ymin],
    [rect.xmin, rect.ymax],
    [rect.xmax, rect.ymax],
  ];
  return corners.some((c) => pointInRings(c, rings));
}

export function ringsTo3857(rings: number[][][]): Pt[][] {
  const out: Pt[][] = [];
  for (const ring of rings) {
    const pr: Pt[] = [];
    for (const c of ring) {
      const lng = Number(c[0]);
      const lat = Number(c[1]);
      if (!Number.isFinite(lng) || !Number.isFinite(lat)) continue;
      pr.push(lngLatTo3857(lng, lat));
    }
    if (pr.length >= 3) out.push(pr);
  }
  return out;
}

export type TileRange = { minX: number; minY: number; maxX: number; maxY: number };

/**
 * Returns the set of `${x}/${y}` tile keys (within range) whose area intersects any ring.
 * Tile rectangles are expanded by `padPx` pixels so boundary lines/labels are not clipped.
 */
export function tilesIntersectingRings(
  rings3857: Pt[][],
  z: number,
  range: TileRange,
  tileSize = 256,
  padPx = 4,
): Set<string> {
  const keep = new Set<string>();
  for (let ty = range.minY; ty <= range.maxY; ty++) {
    for (let tx = range.minX; tx <= range.maxX; tx++) {
      const o = tileOrigin3857(z, tx, ty, tileSize);
      const pad = padPx * o.resolution;
      const rect: Rect = {
        xmin: o.originX - pad,
        ymax: o.originY + pad,
        xmax: o.originX + tileSize * o.resolution + pad,
        ymin: o.originY - tileSize * o.resolution - pad,
      };
      if (rectIntersectsRings(rect, rings3857)) keep.add(`${tx}/${ty}`);
    }
  }
  return keep;
}
