export interface SideInput {
  feet: string;
  inches: string;
}

export interface MeasurementResult {
  isValid: boolean;
  errorMsg?: string;
  isAverage?: boolean; // গড় পদ্ধতি চেক করার জন্য
  sqFt: number;
  shotok: number;
  katha: number;
  bigha: number;
  acre: number;
  ojutangsho: number;
  plotData?: any;
}

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";

/** Accept Bangla or English digits and a Bangla/ASCII decimal point. */
export function parseMeasureNumber(raw: string): number {
  const ascii = String(raw ?? "")
    .trim()
    .replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)))
    .replace(/[,٫]/g, ".");
  if (!ascii) return 0;
  if (!/^\d*(?:\.\d*)?$/.test(ascii)) return Number.NaN;
  const value = Number.parseFloat(ascii);
  return Number.isFinite(value) ? value : Number.NaN;
}

/** Bangla validation message for one feet/inch pair, or null when valid. */
export function validateSide(side: SideInput, { required }: { required: boolean }): string | null {
  const feet = parseMeasureNumber(side.feet);
  const inches = parseMeasureNumber(side.inches);
  if (Number.isNaN(feet) || Number.isNaN(inches)) return "শুধু সংখ্যা লিখুন (বাংলা বা ইংরেজি অঙ্ক)।";
  if (inches >= 12) return "ইঞ্চি ১২-এর কম হতে হবে; ১২ ইঞ্চি = ১ ফুট।";
  if (required && feet + inches / 12 <= 0) return "এই মাপটি দিতে হবে।";
  return null;
}

// ফুট এবং ইঞ্চি থেকে মোট ডেসিমাল ফুটে রূপান্তর
export function toDecimalFeet(side: SideInput): number {
  const f = parseMeasureNumber(side.feet);
  const i = parseMeasureNumber(side.inches);
  if (Number.isNaN(f) || Number.isNaN(i) || f < 0 || i < 0) return Number.NaN;
  return f + (i / 12);
}

// হিরনস ফর্মুলা (Heron's Formula) দিয়ে ত্রিভুজের ক্ষেত্রফল নির্ণয়
export function calculateTriangleArea(a: number, b: number, c: number): number {
  if (a + b <= c || a + c <= b || b + c <= a) {
    return -1; // Invalid Triangle
  }
  const s = (a + b + c) / 2;
  return Math.sqrt(s * (s - a) * (s - b) * (s - c));
}

// সাধারণ রেজাল্ট ফরমেট করার ফাংশন
function formatResult(totalSqFt: number, isAverage: boolean = false): MeasurementResult {
  if (totalSqFt <= 0) {
    return { isValid: false, errorMsg: "পরিমাপগুলো সঠিক নয়।", sqFt: 0, shotok: 0, katha: 0, bigha: 0, acre: 0, ojutangsho: 0 };
  }
  return {
    isValid: true,
    isAverage,
    sqFt: totalSqFt,
    shotok: totalSqFt / 435.6,
    katha: totalSqFt / 720,
    bigha: totalSqFt / 14400,
    acre: totalSqFt / 43560,
    ojutangsho: totalSqFt / 4.356, // অযুতাংশ
  };
}

// ১. আয়তক্ষেত্র (Rectangle)
export function calcRectangle(lInput: SideInput, wInput: SideInput): MeasurementResult {
  const l = toDecimalFeet(lInput);
  const w = toDecimalFeet(wInput);
  if (!(l > 0) || !(w > 0)) return { isValid: false, errorMsg: "দৈর্ঘ্য ও প্রস্থের সঠিক মাপ দিন।", sqFt: 0, shotok: 0, katha: 0, bigha: 0, acre: 0, ojutangsho: 0 };
  return formatResult(l * w);
}

// ২. ত্রিভুজ (Triangle)
export function calcTriangle(s1: SideInput, s2: SideInput, s3: SideInput): MeasurementResult {
  const a = toDecimalFeet(s1);
  const b = toDecimalFeet(s2);
  const c = toDecimalFeet(s3);
  if (!(a > 0) || !(b > 0) || !(c > 0)) return { isValid: false, errorMsg: "ত্রিভুজের ৩টি বাহুর মাপ সঠিকভাবে দিন।", sqFt: 0, shotok: 0, katha: 0, bigha: 0, acre: 0, ojutangsho: 0 };
  const area = calculateTriangleArea(a, b, c);
  if (area < 0) return { isValid: false, errorMsg: "এই মাপে ত্রিভুজ গঠন সম্ভব নয়। বাহুগুলোর মাপ চেক করুন।", sqFt: 0, shotok: 0, katha: 0, bigha: 0, acre: 0, ojutangsho: 0 };
  return formatResult(area);
}

// ৩. চতুর্ভুজ (Quadrilateral - ৪ বাহু, ঐচ্ছিক ১ কর্ণ)
//
// বাহুগুলো ক্রমানুসারে ঘুরে দেওয়া হয়: ১ = উত্তর, ২ = পূর্ব, ৩ = দক্ষিণ, ৪ = পশ্চিম।
// কর্ণ = উত্তর-পশ্চিম কোণ থেকে দক্ষিণ-পূর্ব কোণ; এটি জমিকে (উত্তর, পূর্ব, কর্ণ) ও
// (দক্ষিণ, পশ্চিম, কর্ণ) — এই দুই ত্রিভুজে ভাগ করে।
//
// আগে হিসাবে ১ ও ৩ নম্বর বাহু (উত্তর ও দক্ষিণ = বিপরীত বাহু) দিয়ে একটি ত্রিভুজ ধরা
// হতো এবং গড় পদ্ধতিতে পাশাপাশি দুই বাহুর গড় নেওয়া হতো, অথচ ফর্মে বাহুগুলো ক্রমানুসারে
// চাওয়া হয়। ফলে ৫০×৩০ ফুটের আয়তক্ষেত্রেও ভুল ফল (১৬০০ বা ~১৩৯০ বর্গফুট) আসত।
export function calcQuadrilateral(s1: SideInput, s2: SideInput, s3: SideInput, s4: SideInput, d: SideInput): MeasurementResult {
  const north = toDecimalFeet(s1);
  const east = toDecimalFeet(s2);
  const south = toDecimalFeet(s3);
  const west = toDecimalFeet(s4);
  const diag = toDecimalFeet(d);

  if (!(north > 0) || !(east > 0) || !(south > 0) || !(west > 0) || Number.isNaN(diag)) {
    return { isValid: false, errorMsg: "চতুর্ভুজের ৪টি বাহুর মাপ সঠিকভাবে দিন।", sqFt: 0, shotok: 0, katha: 0, bigha: 0, acre: 0, ojutangsho: 0 };
  }

  if (diag > 0) {
    // কর্ণ দেওয়া থাকলে হিরনস ফর্মুলা (নিখুঁত হিসাব)
    const area1 = calculateTriangleArea(north, east, diag);
    const area2 = calculateTriangleArea(south, west, diag);

    if (area1 < 0 || area2 < 0) return { isValid: false, errorMsg: "এই মাপে চতুর্ভুজ গঠন সম্ভব নয়। কর্ণের মাপটি চেক করুন।", sqFt: 0, shotok: 0, katha: 0, bigha: 0, acre: 0, ojutangsho: 0 };
    return formatResult(area1 + area2, false);
  }
  // কর্ণ না দিলে গড় পদ্ধতি: বিপরীত বাহুর গড় × বিপরীত বাহুর গড়
  const avgLength = (north + south) / 2;
  const avgWidth = (east + west) / 2;
  return formatResult(avgLength * avgWidth, true); // true = এটি গড় পদ্ধতিতে বের করা হয়েছে
}

// ৪. পঞ্চভুজ (Pentagon - ৫ বাহু, ২ কর্ণ)
export function calcPentagon(s1: SideInput, s2: SideInput, s3: SideInput, s4: SideInput, s5: SideInput, d1: SideInput, d2: SideInput): MeasurementResult {
  const a = toDecimalFeet(s1);
  const b = toDecimalFeet(s2);
  const c = toDecimalFeet(s3);
  const d = toDecimalFeet(s4);
  const e = toDecimalFeet(s5);
  const diag1 = toDecimalFeet(d1);
  const diag2 = toDecimalFeet(d2);

  if (![a, b, c, d, e].every((v) => v > 0)) return { isValid: false, errorMsg: "পঞ্চভুজের ৫টি বাহুর মাপ সঠিকভাবে দিন।", sqFt: 0, shotok: 0, katha: 0, bigha: 0, acre: 0, ojutangsho: 0 };
  if (!(diag1 > 0) || !(diag2 > 0)) return { isValid: false, errorMsg: "পঞ্চভুজের নিখুঁত মাপের জন্য অবশ্যই ২টি কর্ণ দিতে হবে।", sqFt: 0, shotok: 0, katha: 0, bigha: 0, acre: 0, ojutangsho: 0 };

  const area1 = calculateTriangleArea(a, b, diag1);
  const area2 = calculateTriangleArea(diag1, c, diag2);
  const area3 = calculateTriangleArea(diag2, d, e);

  if (area1 < 0 || area2 < 0 || area3 < 0) return { isValid: false, errorMsg: "পঞ্চভুজের মাপগুলো সঠিক নয়। কর্ণ দুটির মাপ চেক করুন।", sqFt: 0, shotok: 0, katha: 0, bigha: 0, acre: 0, ojutangsho: 0 };
  return formatResult(area1 + area2 + area3);
}

// ৫. বৃত্ত (Circle)
export function calcCircle(dInput: SideInput): MeasurementResult {
  const d = toDecimalFeet(dInput);
  if (!(d > 0)) return { isValid: false, errorMsg: "সঠিক ব্যাসের মাপ দিন।", sqFt: 0, shotok: 0, katha: 0, bigha: 0, acre: 0, ojutangsho: 0 };
  const r = d / 2;
  return formatResult(Math.PI * r * r);
}