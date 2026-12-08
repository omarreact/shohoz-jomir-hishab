import { toPlainText } from "@/src/features/blog/sanitizeBlogText";

describe("blog excerpt plain text", () => {
  it("drops an HTML entity fragment left by a truncated stored excerpt", () => {
    expect(toPlainText("দাগ নম্বর, জমির&nb...")).toBe("দাগ নম্বর, জমির...");
  });
  it("keeps complete entities and ordinary ampersands in the middle of text", () => {
    expect(toPlainText("খতিয়ান&nbsp;ও দাগ")).toBe("খতিয়ান ও দাগ");
    expect(toPlainText("R&D বিভাগ")).toBe("R&D বিভাগ");
  });
});
