/**
 * Visitor PNG exports are capped at 2048 px. On the Workers Free plan the export is limited by the
 * 50-subrequest budget (zoom 17 for large mouzas), so 6144 produced the same pixels as 2048 but cost
 * up to ~2 s of CPU and triggered Cloudflare Error 1102. Admins keep the full range.
 */
export const VISITOR_MAX_DIM = 2048;

export function clampVisitorMaxDim(requested: number | undefined): number {
  const n = Number(requested);
  if (!Number.isFinite(n)) return VISITOR_MAX_DIM;
  return Math.min(Math.max(Math.round(n), 256), VISITOR_MAX_DIM);
}
