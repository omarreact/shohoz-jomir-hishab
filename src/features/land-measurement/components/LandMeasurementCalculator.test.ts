import { computeMeasurement, validateMeasurementInputs } from "./LandMeasurementCalculator";
import { createInitialMeasurementInputs, SHAPE_FIELDS } from "../types";

const withSides = (values: Record<string, string>) => {
  const inputs = createInitialMeasurementInputs();
  for (const [k, v] of Object.entries(values)) (inputs as Record<string, { feet: string; inches: string }>)[k] = { feet: v, inches: "" };
  return inputs;
};

describe("land measurement calculator wiring", () => {
  it("quad diagonal is optional; sides are required with Bangla errors", () => {
    const errors = validateMeasurementInputs("quad", withSides({ side1: "50", side2: "30", side3: "50" }));
    expect(Object.keys(errors)).toEqual(["side4"]);
    expect(errors.side4).toMatch(/দিতে হবে/);
  });

  it("every shape's field list matches what compute uses", () => {
    expect(SHAPE_FIELDS.pentagon.map((f) => f.key)).toEqual(["side1", "side2", "side3", "side4", "side5", "diag1", "diag2"]);
    expect(SHAPE_FIELDS.quad.find((f) => f.key === "diag1")?.optional).toBe(true);
  });

  it("50x30 plot entered side by side gives 1500 sq ft (old code gave 1600)", () => {
    const r = computeMeasurement("quad", withSides({ side1: "৫০", side2: "৩০", side3: "৫০", side4: "৩০" }));
    expect(r.sqFt).toBeCloseTo(1500);
  });
});
