import fs from "node:fs";
import path from "node:path";

const read = (name: string) => fs.readFileSync(path.join(process.cwd(), name), "utf8");
describe("Faraez mobile layout", () => {
  it("links compact step navigation to actual form sections and preserves unsupported-case guard", () => {
    const page = read("app/(public)/faraez/page.tsx");
    for (const section of ["basics", "heirs", "assets"]) {
      expect(page).toContain(`"#faraez-${section}"`);
      expect(page).toContain(`id="faraez-${section}"`);
    }
    expect(page).toContain('disabled={religion === "muslim" && unsupportedDescendants}');
    expect(page).toContain('aria-label="হিসাব পরিষ্কার করুন"');
  });
  it("keeps all heir inputs, compact rows and accessible tap targets", () => {
    const heirs = read("src/features/faraez/components/FamilyTreeInput.tsx");
    expect([...heirs.matchAll(/\{ key: "[^"]+"/g)]).toHaveLength(28);
    expect(heirs).toContain("useState<number[]>([1, 2, 3])");
    expect(heirs).toContain("min-h-11 min-w-11");
  });
  it("labels every estate input and keeps mobile summary outside report capture", () => {
    const assets = read("src/features/faraez/components/AssetInput.tsx");
    for (const field of ["land","gold","cash","funeralCost","debt","wasiyat"]) {
      expect(assets).toContain(`htmlFor="faraez-asset-${field}"`);
      expect(assets).toContain(`id="faraez-asset-${field}"`);
    }
    const result = read("src/features/faraez/components/FaraezResult.tsx");
    expect(result.indexOf('aria-label="মোবাইল বণ্টন সারাংশ"')).toBeLessThan(result.indexOf("<CardContent ref={exportRef"));
    expect(result).toContain("data-pdf-exclude");
    expect(result).toContain("measurementText(measurement)");
  });
});
