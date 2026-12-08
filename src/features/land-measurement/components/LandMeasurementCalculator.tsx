"use client";

import { useCallback, useState } from "react";
import { Calculator, PencilRuler, Shapes } from "lucide-react";
import {
  calcCircle,
  calcPentagon,
  calcQuadrilateral,
  calcRectangle,
  calcTriangle,
  validateSide,
  type MeasurementResult,
} from "@/src/modules/land/geometry";
import {
  SHAPE_FIELDS,
  createInitialMeasurementInputs,
  type MeasurementField,
  type MeasurementInputs,
  type Measure,
  type ShapeType,
} from "@/src/features/land-measurement/types";
import { ToolSteps } from "@/src/shared/components/page/ToolPageHeader";
import ShapeSelector from "./ShapeSelector";
import MeasurementForm from "./MeasurementForm";
import MeasurementResultCard from "./MeasurementResultCard";

type Errors = Partial<Record<MeasurementField, string>>;

/** Field-level validation in Bangla; returns an empty object when the form is valid. */
export function validateMeasurementInputs(shape: ShapeType, inputs: MeasurementInputs): Errors {
  const errors: Errors = {};
  for (const field of SHAPE_FIELDS[shape]) {
    const message = validateSide(inputs[field.key], { required: !field.optional });
    if (message) errors[field.key] = message;
  }
  return errors;
}

export function computeMeasurement(shape: ShapeType, inputs: MeasurementInputs): MeasurementResult {
  switch (shape) {
    case "rect": return calcRectangle(inputs.side1, inputs.side2);
    case "triangle": return calcTriangle(inputs.side1, inputs.side2, inputs.side3);
    case "quad": return calcQuadrilateral(inputs.side1, inputs.side2, inputs.side3, inputs.side4, inputs.diag1);
    case "pentagon": return calcPentagon(inputs.side1, inputs.side2, inputs.side3, inputs.side4, inputs.side5, inputs.diag1, inputs.diag2);
    case "circle": return calcCircle(inputs.diameter);
  }
}

export default function LandMeasurementCalculator() {
  const [shape, setShape] = useState<ShapeType>("quad");
  const [inputs, setInputs] = useState<MeasurementInputs>(() => createInitialMeasurementInputs());
  const [errors, setErrors] = useState<Errors>({});
  const [result, setResult] = useState<{ value: MeasurementResult; shape: ShapeType } | null>(null);
  const [formError, setFormError] = useState("");

  const handleShapeChange = useCallback((next: ShapeType) => {
    setShape(next);
    setResult(null);
    setErrors({});
    setFormError("");
  }, []);

  const updateInput = useCallback((key: MeasurementField, part: keyof Measure, value: string) => {
    setInputs((prev) => ({ ...prev, [key]: { ...prev[key], [part]: value } }));
    setErrors((prev) => (prev[key] ? { ...prev, [key]: undefined } : prev));
    setResult(null);
    setFormError("");
  }, []);

  const reset = useCallback(() => {
    setInputs(createInitialMeasurementInputs());
    setErrors({});
    setResult(null);
    setFormError("");
  }, []);

  const calculate = useCallback(() => {
    const fieldErrors = validateMeasurementInputs(shape, inputs);
    setErrors(fieldErrors);
    if (Object.keys(fieldErrors).length) {
      setResult(null);
      setFormError("লাল চিহ্নিত ঘরগুলো ঠিক করে আবার হিসাব করুন।");
      const first = SHAPE_FIELDS[shape].find((f) => fieldErrors[f.key]);
      if (first) document.getElementById(`measure-${first.key}-feet`)?.focus();
      return;
    }
    const value = computeMeasurement(shape, inputs);
    if (!value.isValid) {
      setResult(null);
      setFormError(value.errorMsg || "সঠিক মাপ দিয়ে আবার চেষ্টা করুন।");
      return;
    }
    setFormError("");
    setResult({ value, shape });
    window.setTimeout(() => document.getElementById("landResultSection")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  }, [inputs, shape]);

  return (
    <div className="space-y-5">
      <section className="rounded-3xl border border-[#006a4e]/15 bg-[var(--card-bg,#fff)] p-4 shadow-sm dark:border-slate-800 sm:p-6">
        <ShapeSelector value={shape} onChange={handleShapeChange} />
      </section>

      <MeasurementForm shape={shape} inputs={inputs} errors={errors} onUpdate={updateInput} onCalculate={calculate} onReset={reset} />

      {formError ? (
        <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-[15px] font-semibold leading-6 text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
          {formError}
        </div>
      ) : null}

      {result ? (
        <MeasurementResultCard result={result.value} shape={result.shape} />
      ) : (
        <ToolSteps
          steps={[
            { icon: <Shapes className="h-5 w-5" aria-hidden />, title: "১. আকৃতি বাছুন", text: "জমির আকৃতির সবচেয়ে কাছের নকশাটি বেছে নিন।" },
            { icon: <PencilRuler className="h-5 w-5" aria-hidden />, title: "২. মাপ লিখুন", text: "নকশার নাম মিলিয়ে প্রতিটি বাহুর ফুট-ইঞ্চি দিন।" },
            { icon: <Calculator className="h-5 w-5" aria-hidden />, title: "৩. ফলাফল নিন", text: "শতাংশ, কাঠা, বিঘা, একর ও বর্গফুট একসাথে — পিডিএফও নিতে পারবেন।" },
          ]}
        />
      )}
    </div>
  );
}
