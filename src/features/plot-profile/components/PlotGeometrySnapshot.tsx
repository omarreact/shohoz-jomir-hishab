import { niceMetres, projectRings, type Ring } from "../lib/geometry";
import { toBanglaDigits } from "../lib/plot-join";

/**
 * Vector "map snapshot" of the RAJUK parcel drawn from its own geometry.
 * Used in the PDF (html2canvas cannot read cross-origin map tiles) and as a
 * no-JS/no-tile fallback. Neighbouring candidate parcels are drawn faintly.
 */
export default function PlotGeometrySnapshot({
  rings,
  neighbours = [],
  label,
  width = 360,
  height = 260,
}: {
  rings: Ring[];
  neighbours?: Ring[][];
  label?: string;
  width?: number;
  height?: number;
}) {
  const frame = [...rings, ...neighbours.flat()];
  const main = projectRings(rings, { width, height, padding: 28 }, frame);
  if (!main) return null;
  const others = neighbours.map((n) => projectRings(n, { width, height, padding: 28 }, frame)?.paths ?? []).flat();
  const target = niceMetres(main.metresPerPx * 80);
  const barPx = target / main.metresPerPx;
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={label ? `${label} — প্লটের সীমানা` : "প্লটের সীমানা"}
      className="h-auto w-full rounded-xl border border-[#cfded2] bg-[#f4f8f5]"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <pattern id="landbd-grid" width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M20 0H0V20" fill="none" stroke="#dce7e1" strokeWidth="1" />
        </pattern>
      </defs>
      <rect width={width} height={height} fill="url(#landbd-grid)" />
      {others.map((d, i) => <path key={i} d={d} fill="#94a3b8" fillOpacity="0.12" stroke="#64748b" strokeWidth="1" strokeDasharray="3 3" />)}
      {main.paths.map((d, i) => <path key={i} d={d} fill="#22c55e" fillOpacity="0.32" stroke="#006a4e" strokeWidth="2.5" strokeLinejoin="round" />)}
      <g transform={`translate(${width - 30} 34)`} aria-hidden>
        <path d="M0 -18 L7 4 L0 0 L-7 4 Z" fill="#12261b" />
        <text x="0" y="18" textAnchor="middle" fontSize="12" fontWeight="700" fill="#12261b">N</text>
      </g>
      {barPx > 0 ? (
        <g transform={`translate(16 ${height - 18})`} aria-hidden>
          <rect x="0" y="-4" width={barPx} height="5" fill="#12261b" />
          <text x={barPx + 6} y="1" fontSize="12" fill="#12261b">{toBanglaDigits(target)} মি.</text>
        </g>
      ) : null}
      {label ? <text x="16" y="24" fontSize="14" fontWeight="700" fill="#006a4e">{label}</text> : null}
    </svg>
  );
}
