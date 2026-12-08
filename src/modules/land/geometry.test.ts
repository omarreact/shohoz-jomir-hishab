import { calcCircle, calcPentagon, calcQuadrilateral, calcRectangle, calcTriangle, parseMeasureNumber, toDecimalFeet, validateSide } from "./geometry";

const m = (feet: string | number, inches: string | number = "") => ({ feet: String(feet), inches: String(inches) });
const none = m("");

describe("land measurement geometry", () => {
  it("converts square feet to Bangladeshi units", () => {
    const r = calcRectangle(m(66), m(66)); // 4356 sq ft = 10 shotok = 0.1 acre
    expect(r.isValid).toBe(true);
    expect(r.sqFt).toBeCloseTo(4356);
    expect(r.shotok).toBeCloseTo(10);
    expect(r.acre).toBeCloseTo(0.1);
    expect(r.katha).toBeCloseTo(4356 / 720);
    expect(r.bigha).toBeCloseTo(4356 / 14400);
    expect(r.ojutangsho).toBeCloseTo(1000);
  });

  it("adds inches to feet", () => {
    expect(toDecimalFeet(m(10, 6))).toBeCloseTo(10.5);
    expect(calcRectangle(m(10, 6), m(20)).sqFt).toBeCloseTo(210);
  });

  it("accepts Bangla digits", () => {
    expect(parseMeasureNumber("৫০")).toBe(50);
    expect(parseMeasureNumber("১২.৫")).toBe(12.5);
    expect(calcRectangle(m("৫০"), m("৩০")).sqFt).toBeCloseTo(1500);
  });

  it("rejects text, negative values and inches of 12 or more", () => {
    expect(validateSide(m("abc"), { required: true })).toMatch(/সংখ্যা/);
    expect(validateSide(m(10, 12), { required: true })).toMatch(/ইঞ্চি/);
    expect(validateSide(none, { required: true })).toMatch(/দিতে হবে/);
    expect(validateSide(none, { required: false })).toBeNull();
    expect(calcRectangle(m("-5"), m(10)).isValid).toBe(false);
  });

  it("triangle uses Heron's formula and rejects impossible sides", () => {
    expect(calcTriangle(m(3), m(4), m(5)).sqFt).toBeCloseTo(6);
    expect(calcTriangle(m(1), m(2), m(10)).isValid).toBe(false);
  });

  describe("quadrilateral (sides in order: north, east, south, west)", () => {
    it("rectangle 50x30 with the true diagonal gives 1500 sq ft", () => {
      const diag = Math.hypot(50, 30);
      const r = calcQuadrilateral(m(50), m(30), m(50), m(30), m(diag));
      expect(r.isValid).toBe(true);
      expect(r.isAverage).toBe(false);
      expect(r.sqFt).toBeCloseTo(1500, 3);
    });

    it("without a diagonal averages opposite sides (north+south, east+west)", () => {
      const r = calcQuadrilateral(m(50), m(30), m(50), m(30), none);
      expect(r.isAverage).toBe(true);
      expect(r.sqFt).toBeCloseTo(1500);
      const trapezoid = calcQuadrilateral(m(40), m(30), m(60), m(30), none);
      expect(trapezoid.sqFt).toBeCloseTo(50 * 30);
    });

    it("right trapezoid with diagonal matches the exact area", () => {
      // corners NW(0,30) NE(40,30) SE(60,0) SW(0,0); N=40, E=hypot(20,30), S=60, W=30, NW-SE diagonal=hypot(60,30)
      const r = calcQuadrilateral(m(40), m(Math.hypot(20, 30)), m(60), m(30), m(Math.hypot(60, 30)));
      expect(r.sqFt).toBeCloseTo(((40 + 60) / 2) * 30, 3);
    });

    it("rejects a diagonal that cannot close the shape", () => {
      expect(calcQuadrilateral(m(50), m(30), m(50), m(30), m(200)).isValid).toBe(false);
    });
  });

  it("pentagon fans from corner ক with diagonals ক-গ and ক-ঘ", () => {
    // square 10x10 with a roof: A(0,0) B(10,0) C(10,10) D(5,15) E(0,10) => area 100 + 25 = 125
    const AB = 10, BC = 10, CD = Math.hypot(5, 5), DE = Math.hypot(5, 5), EA = 10;
    const AC = Math.hypot(10, 10), AD = Math.hypot(5, 15);
    const r = calcPentagon(m(AB), m(BC), m(CD), m(DE), m(EA), m(AC), m(AD));
    expect(r.isValid).toBe(true);
    expect(r.sqFt).toBeCloseTo(125, 3);
    expect(calcPentagon(m(AB), m(BC), m(CD), m(DE), m(EA), none, none).isValid).toBe(false);
  });

  it("circle area from diameter", () => {
    expect(calcCircle(m(20)).sqFt).toBeCloseTo(Math.PI * 100);
    expect(calcCircle(none).isValid).toBe(false);
  });
});
