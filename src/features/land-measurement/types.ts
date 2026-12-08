export type ShapeType = "rect" | "triangle" | "quad" | "pentagon" | "circle";

export type Measure = {
  feet: string;
  inches: string;
};

export type MeasurementInputs = {
  side1: Measure;
  side2: Measure;
  side3: Measure;
  side4: Measure;
  side5: Measure;
  diag1: Measure;
  diag2: Measure;
  diameter: Measure;
};

export type MeasurementField = keyof MeasurementInputs;

export type FieldSpec = { key: MeasurementField; label: string; hint?: string; optional?: boolean };

/**
 * Shape-specific field labels. The order is the order the geometry functions
 * expect, and the letters/directions match the diagram drawn next to the form.
 */
export const SHAPE_FIELDS: Record<ShapeType, FieldSpec[]> = {
  rect: [
    { key: "side1", label: "দৈর্ঘ্য" },
    { key: "side2", label: "প্রস্থ" },
  ],
  triangle: [
    { key: "side1", label: "বাহু ক–খ" },
    { key: "side2", label: "বাহু খ–গ" },
    { key: "side3", label: "বাহু গ–ক" },
  ],
  quad: [
    { key: "side1", label: "উত্তর বাহু" },
    { key: "side2", label: "পূর্ব বাহু" },
    { key: "side3", label: "দক্ষিণ বাহু" },
    { key: "side4", label: "পশ্চিম বাহু" },
    {
      key: "diag1",
      label: "কর্ণ (উত্তর-পশ্চিম থেকে দক্ষিণ-পূর্ব কোণ)",
      hint: "কর্ণ দিলে হিসাব নিখুঁত হয়; না দিলে বিপরীত বাহুর গড় ধরে আনুমানিক হিসাব হবে।",
      optional: true,
    },
  ],
  pentagon: [
    { key: "side1", label: "বাহু ক–খ" },
    { key: "side2", label: "বাহু খ–গ" },
    { key: "side3", label: "বাহু গ–ঘ" },
    { key: "side4", label: "বাহু ঘ–ঙ" },
    { key: "side5", label: "বাহু ঙ–ক" },
    { key: "diag1", label: "কর্ণ ক–গ" },
    { key: "diag2", label: "কর্ণ ক–ঘ" },
  ],
  circle: [{ key: "diameter", label: "ব্যাস" }],
};

function emptyMeasure(): Measure {
  return { feet: "", inches: "" };
}

export function createInitialMeasurementInputs(): MeasurementInputs {
  return {
    side1: emptyMeasure(),
    side2: emptyMeasure(),
    side3: emptyMeasure(),
    side4: emptyMeasure(),
    side5: emptyMeasure(),
    diag1: emptyMeasure(),
    diag2: emptyMeasure(),
    diameter: emptyMeasure(),
  };
}
