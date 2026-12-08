/** Small, dependency-free helpers to draw a RAJUK polygon (lng/lat rings) as SVG. */

export type Ring = number[][];

export function ringsBounds(rings: readonly Ring[]): { minX: number; minY: number; maxX: number; maxY: number } | null {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const ring of rings) for (const pt of ring) {
    if (pt.length < 2 || !Number.isFinite(pt[0]) || !Number.isFinite(pt[1])) continue;
    minX = Math.min(minX, pt[0]); maxX = Math.max(maxX, pt[0]);
    minY = Math.min(minY, pt[1]); maxY = Math.max(maxY, pt[1]);
  }
  return Number.isFinite(minX) ? { minX, minY, maxX, maxY } : null;
}

export function ringsCentroid(rings: readonly Ring[]): { lng: number; lat: number } | null {
  const b = ringsBounds(rings);
  return b ? { lng: (b.minX + b.maxX) / 2, lat: (b.minY + b.maxY) / 2 } : null;
}

const M_PER_DEG_LAT = 111_320;

/**
 * Project lng/lat rings into an SVG viewBox with equal metre scale on both
 * axes (equirectangular at the parcel latitude, fine for a single plot).
 * Returns path data plus the metres represented by `scaleBarPx` pixels.
 */
export function projectRings(
  rings: readonly Ring[],
  size: { width: number; height: number; padding?: number },
  frame?: readonly Ring[],
): { paths: string[]; metresPerPx: number } | null {
  const bounds = ringsBounds(frame && frame.length ? frame : rings);
  if (!bounds) return null;
  const pad = size.padding ?? 24;
  const lat0 = ((bounds.minY + bounds.maxY) / 2) * (Math.PI / 180);
  const mx = M_PER_DEG_LAT * Math.cos(lat0);
  const wM = Math.max((bounds.maxX - bounds.minX) * mx, 1e-6);
  const hM = Math.max((bounds.maxY - bounds.minY) * M_PER_DEG_LAT, 1e-6);
  const scale = Math.min((size.width - pad * 2) / wM, (size.height - pad * 2) / hM);
  const offX = (size.width - wM * scale) / 2;
  const offY = (size.height - hM * scale) / 2;
  const toXY = (pt: number[]) => {
    const x = offX + (pt[0] - bounds.minX) * mx * scale;
    const y = size.height - (offY + (pt[1] - bounds.minY) * M_PER_DEG_LAT * scale);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  };
  const paths = rings
    .filter((ring) => ring.length >= 3)
    .map((ring) => `M${ring.map(toXY).join("L")}Z`);
  return { paths, metresPerPx: 1 / scale };
}

/** Round a metre length to a "nice" scale-bar value (1, 2, 5 × 10^n). */
export function niceMetres(value: number): number {
  if (!(value > 0)) return 0;
  const exp = Math.floor(Math.log10(value));
  const base = value / 10 ** exp;
  const nice = base >= 5 ? 5 : base >= 2 ? 2 : 1;
  return nice * 10 ** exp;
}
