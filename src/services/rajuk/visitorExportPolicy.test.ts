import { clampVisitorMaxDim, VISITOR_MAX_DIM } from "./visitorExportPolicy";

describe("clampVisitorMaxDim", () => {
  it("never lets visitors request more than 2048", () => {
    expect(clampVisitorMaxDim(6144)).toBe(2048);
    expect(clampVisitorMaxDim(8192)).toBe(2048);
    expect(clampVisitorMaxDim(undefined)).toBe(VISITOR_MAX_DIM);
    expect(clampVisitorMaxDim(Number.NaN)).toBe(VISITOR_MAX_DIM);
  });
  it("keeps smaller sizes", () => {
    expect(clampVisitorMaxDim(1024)).toBe(1024);
    expect(clampVisitorMaxDim(100)).toBe(256);
  });
});
