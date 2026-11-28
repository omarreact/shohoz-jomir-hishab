import { niceMetres, projectRings, ringsBounds, ringsCentroid } from "./geometry";

const square = [[[90, 23], [90.001, 23], [90.001, 23.001], [90, 23.001], [90, 23]]];

describe("plot geometry snapshot helpers", () => {
  test("bounds and centroid", () => {
    expect(ringsBounds(square)).toEqual({ minX: 90, minY: 23, maxX: 90.001, maxY: 23.001 });
    expect(ringsCentroid(square)?.lat).toBeCloseTo(23.0005);
    expect(ringsBounds([])).toBeNull();
  });

  test("projects into the viewBox with a real metre scale", () => {
    const out = projectRings(square, { width: 300, height: 300, padding: 20 });
    expect(out?.paths).toHaveLength(1);
    expect(out?.paths[0].startsWith("M")).toBe(true);
    // ~111 m tall square drawn into 260 px → ≈0.43 m/px
    expect(out?.metresPerPx).toBeGreaterThan(0.35);
    expect(out?.metresPerPx).toBeLessThan(0.5);
  });

  test("nice scale-bar values", () => {
    expect(niceMetres(37)).toBe(20);
    expect(niceMetres(7)).toBe(5);
    expect(niceMetres(0)).toBe(0);
  });
});
