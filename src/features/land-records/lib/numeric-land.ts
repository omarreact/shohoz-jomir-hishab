const BN_DIGITS = "০১২৩৪৫৬৭৮৯";
const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";

/**
 * Parse a DLRMS land amount ("১.৮২", "0.32 একর", "٠٫٥") to a number for the
 * Mouza Porcha total. Previously the cleanup regex was `[^d.+-]` (missing the
 * backslash), which deleted every digit and made every total 0.
 */
export function numericLand(value: string): number {
  const latin = String(value ?? "")
    .replace(/[০-৯]/g, (digit) => String(BN_DIGITS.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String(AR_DIGITS.indexOf(digit)))
    .replace(/[^\d.+-]/g, "");
  const parsed = Number(latin);
  return Number.isFinite(parsed) ? parsed : 0;
}
