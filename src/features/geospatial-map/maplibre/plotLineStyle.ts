/**
 * Single source of truth for how dag/plot boundaries are drawn, shared by the
 * MapLibre GIS map (/geospatial-map) and the Leaflet PlotMap (/plot-profile).
 *
 * Goal: plot lines must stay readable on satellite imagery. A dark core line is
 * drawn on top of a light casing (halo), widths grow with zoom (2.5px at zoom 16),
 * and the polygon fill is almost transparent so the imagery stays visible.
 */

export const PLOT_LINE_COLORS = {
  /** RS survey plots: near-black. */
  rs: "#181e1d",
  /** MS survey plots: strong red so RS+MS can still be told apart. */
  ms: "#dc2626",
  /** Light halo drawn under every line. */
  casing: "#ffffff",
  /** Currently selected dag. */
  selected: "#00a36c",
} as const;

/** [zoom, core line width in px]. 2.5px at mid zoom (16), thicker as you zoom in. */
export const PLOT_LINE_WIDTH_STOPS: ReadonlyArray<readonly [number, number]> = [
  [14, 1.2],
  [15, 1.8],
  [16, 2.5],
  [17, 3],
  [18, 3.6],
  [19, 4.4],
  [21, 6],
];

/** Extra width of the halo over the core line (total, both sides). */
export const PLOT_CASING_EXTRA_PX = 3;
export const PLOT_CASING_OPACITY = 0.85;
/** Fill is kept barely visible; the boundary line carries the information. */
export const PLOT_FILL_OPACITY = 0.03;
/** Selected dag is drawn thicker than ordinary plots. */
export const SELECTED_LINE_EXTRA_PX = 2;

/** Linear interpolation of the width stops (Leaflet uses it; MapLibre gets the same stops). */
export function plotLineWidth(zoom: number, extra = 0): number {
  const stops = PLOT_LINE_WIDTH_STOPS;
  if (zoom <= stops[0][0]) return stops[0][1] + extra;
  const last = stops[stops.length - 1];
  if (zoom >= last[0]) return last[1] + extra;
  for (let i = 1; i < stops.length; i += 1) {
    const [z1, w1] = stops[i];
    if (zoom <= z1) {
      const [z0, w0] = stops[i - 1];
      return w0 + ((w1 - w0) * (zoom - z0)) / (z1 - z0) + extra;
    }
  }
  return last[1] + extra;
}

/** MapLibre `interpolate` expression for the same stops (+ extra px). */
export function plotLineWidthExpression(extra = 0): unknown[] {
  return [
    "interpolate",
    ["linear"],
    ["zoom"],
    ...PLOT_LINE_WIDTH_STOPS.flatMap(([zoom, width]) => [zoom, Number((width + extra).toFixed(2))]),
  ];
}
