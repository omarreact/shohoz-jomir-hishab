import type { ShapeType } from "@/src/features/land-measurement/types";

type Pt = [number, number];
const STROKE = "#006a4e";

function Label({ at, children, muted = false }: { at: Pt; children: string; muted?: boolean }) {
  return (
    <text x={at[0]} y={at[1]} textAnchor="middle" dominantBaseline="middle" fontSize="13" fontWeight={700} fill={muted ? "#64748b" : "#0f172a"}>
      {children}
    </text>
  );
}

function Poly({ pts }: { pts: Pt[] }) {
  return <polygon points={pts.map((p) => p.join(",")).join(" ")} fill="#e8f3ec" stroke={STROKE} strokeWidth="3" strokeLinejoin="round" />;
}

function Dashed({ a, b }: { a: Pt; b: Pt }) {
  return <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#c2410c" strokeWidth="2.5" strokeDasharray="6 5" />;
}

/**
 * Small labelled sketch for each shape, so users know which side is which
 * and where the diagonal(s) go. Labels match SHAPE_FIELDS exactly.
 */
export default function ShapeDiagram({ shape, className = "" }: { shape: ShapeType; className?: string }) {
  return (
    <svg viewBox="0 0 220 170" role="img" aria-label="জমির আকৃতির নকশা ও বাহুর নাম" className={`h-auto w-full max-w-[260px] ${className}`}>
      {shape === "rect" ? (
        <>
          <Poly pts={[[40, 40], [180, 40], [180, 130], [40, 130]]} />
          <Label at={[110, 25]}>দৈর্ঘ্য</Label>
          <Label at={[200, 85]}>প্রস্থ</Label>
        </>
      ) : null}
      {shape === "triangle" ? (
        <>
          <Poly pts={[[30, 140], [190, 140], [120, 30]]} />
          <Label at={[22, 152]} muted>ক</Label><Label at={[198, 152]} muted>খ</Label><Label at={[120, 18]} muted>গ</Label>
          <Label at={[110, 156]}>ক–খ</Label><Label at={[176, 80]}>খ–গ</Label><Label at={[52, 80]}>গ–ক</Label>
        </>
      ) : null}
      {shape === "quad" ? (
        <>
          <Poly pts={[[50, 35], [170, 45], [190, 135], [35, 130]]} />
          <Dashed a={[50, 35]} b={[190, 135]} />
          <Label at={[110, 24]}>উত্তর</Label><Label at={[205, 88]}>পূর্ব</Label>
          <Label at={[112, 152]}>দক্ষিণ</Label><Label at={[18, 84]}>পশ্চিম</Label>
          <Label at={[124, 96]} muted>কর্ণ</Label>
        </>
      ) : null}
      {shape === "pentagon" ? (
        <>
          <Poly pts={[[40, 140], [180, 140], [195, 65], [110, 20], [25, 65]]} />
          <Dashed a={[40, 140]} b={[195, 65]} />
          <Dashed a={[40, 140]} b={[110, 20]} />
          <Label at={[30, 156]} muted>ক</Label><Label at={[190, 156]} muted>খ</Label><Label at={[210, 62]} muted>গ</Label>
          <Label at={[110, 9]} muted>ঘ</Label><Label at={[10, 62]} muted>ঙ</Label>
        </>
      ) : null}
      {shape === "circle" ? (
        <>
          <circle cx="110" cy="85" r="60" fill="#e8f3ec" stroke={STROKE} strokeWidth="3" />
          <Dashed a={[50, 85]} b={[170, 85]} />
          <Label at={[110, 72]}>ব্যাস</Label>
        </>
      ) : null}
    </svg>
  );
}
