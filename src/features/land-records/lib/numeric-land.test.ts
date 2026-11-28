import fs from "node:fs";
import path from "node:path";
import { numericLand } from "./numeric-land";

describe("numericLand (Mouza Porcha total area)", () => {
  test("keeps digits in every script", () => {
    expect(numericLand("1.82")).toBeCloseTo(1.82);
    expect(numericLand("১.৮২")).toBeCloseTo(1.82);
    expect(numericLand("০.৩২ একর")).toBeCloseTo(0.32);
    expect(numericLand("٠.٥")).toBeCloseTo(0.5);
  });

  test("non-numeric input is zero, never NaN", () => {
    expect(numericLand("")).toBe(0);
    expect(numericLand("—")).toBe(0);
    expect(numericLand("1.2.3")).toBe(0);
  });

  test("the broken [^d.+-] regex is gone from the document component", () => {
    const source = fs.readFileSync(path.join(process.cwd(), "src/features/land-records/components/MouzaPorchaDocument.tsx"), "utf8");
    expect(source).not.toContain("[^d.+-]");
    expect(source).toContain('from "../lib/numeric-land"');
  });
});
