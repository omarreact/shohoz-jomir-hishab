import {
  PLOT_CASING_EXTRA_PX,
  PLOT_LINE_COLORS,
  PLOT_LINE_WIDTH_STOPS,
  plotLineWidth,
  plotLineWidthExpression,
} from "./plotLineStyle";
import { VECTOR_LAYER_STYLES } from "./layers";
import { MIN_ZOOM_FOR_VECTOR } from "./types";

describe("plot line style", () => {
  it("is 2.5px at mid zoom and grows with zoom", () => {
    expect(plotLineWidth(16)).toBe(2.5);
    expect(plotLineWidth(14)).toBeLessThan(plotLineWidth(16));
    expect(plotLineWidth(16)).toBeLessThan(plotLineWidth(18));
    expect(plotLineWidth(18)).toBeLessThan(plotLineWidth(20));
    expect(plotLineWidth(5)).toBe(PLOT_LINE_WIDTH_STOPS[0][1]);
    expect(plotLineWidth(25)).toBe(PLOT_LINE_WIDTH_STOPS[PLOT_LINE_WIDTH_STOPS.length - 1][1]);
    expect(plotLineWidth(16.5)).toBeGreaterThan(2.5);
    expect(plotLineWidth(16.5)).toBeLessThan(3);
  });

  it("uses a near-black RS line and a strong MS line over a white casing", () => {
    expect(PLOT_LINE_COLORS.rs).toBe("#181e1d");
    expect(PLOT_LINE_COLORS.ms).toBe("#dc2626");
    expect(PLOT_LINE_COLORS.casing).toBe("#ffffff");
    const rsLine = VECTOR_LAYER_STYLES.rsBoundaryLine.paint;
    const rsCasing = VECTOR_LAYER_STYLES.rsBoundaryCasing.paint;
    expect(rsLine["line-color"]).toBe(PLOT_LINE_COLORS.rs);
    expect(rsCasing["line-color"]).toBe(PLOT_LINE_COLORS.casing);
    expect(rsCasing["line-width"]).toEqual(plotLineWidthExpression(PLOT_CASING_EXTRA_PX));
  });

  it("builds a MapLibre zoom interpolation from the same stops", () => {
    const expression = plotLineWidthExpression(0);
    expect(expression.slice(0, 3)).toEqual(["interpolate", ["linear"], ["zoom"]]);
    expect(expression).toContain(16);
    expect(expression[expression.indexOf(16) + 1]).toBe(2.5);
  });

  it("keeps the polygon fill almost transparent", () => {
    expect(VECTOR_LAYER_STYLES.rsBoundaryFill.paint["fill-opacity"]).toBeLessThanOrEqual(0.05);
    expect(VECTOR_LAYER_STYLES.msBoundaryFill.paint["fill-opacity"]).toBeLessThanOrEqual(0.05);
  });

  it("draws dark vector lines only from a zoom where the plot set is complete", () => {
    expect(MIN_ZOOM_FOR_VECTOR).toBeGreaterThanOrEqual(16);
  });
});
