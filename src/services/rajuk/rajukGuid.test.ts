import { isRajukGuid } from "./rajukGuid";

describe("isRajukGuid", () => {
  it("accepts the braced district/thana/mouza ids RAJUK returns", () => {
    expect(isRajukGuid("D-{D504DBD5-FC69-46ED-88E9-6E3C44D7A5E0}")).toBe(true);
    expect(isRajukGuid("T-{509F8A49-25E9-43D7-9DA4-12AC7B648D1B}")).toBe(true);
    expect(isRajukGuid("{509f8a49-25e9-43d7-9da4-12ac7b648d1b}")).toBe(true);
  });

  it("still accepts plain word ids", () => {
    expect(isRajukGuid("DHAKA_01")).toBe(true);
    expect(isRajukGuid("abc-123")).toBe(true);
  });

  it("rejects empty, malformed or injection-shaped values", () => {
    expect(isRajukGuid("")).toBe(false);
    expect(isRajukGuid(null)).toBe(false);
    expect(isRajukGuid(undefined)).toBe(false);
    expect(isRajukGuid("D-{not-a-guid}")).toBe(false);
    expect(isRajukGuid("D-{D504DBD5-FC69-46ED-88E9-6E3C44D7A5E0}' OR 1=1 --")).toBe(false);
    expect(isRajukGuid("x'; DROP TABLE")).toBe(false);
    expect(isRajukGuid("a".repeat(81))).toBe(false);
  });
});
