import { calculateFaraez } from "./faraez.engine";
import type { FaraezHeirsInput } from "./contracts";

const NONE: FaraezHeirsInput = {
  spouse: 0, sons: 0, deadSons: 0, daughters: 0, deadDaughters: 0, father: 0, mother: 0,
  paternalGrandFather: 0, paternalGrandMother: 0, maternalGrandMother: 0,
  fullBrothers: 0, fullSisters: 0, consanguineBrothers: 0, consanguineSisters: 0,
  uterineBrothers: 0, uterineSisters: 0, fullBrotherSon: 0, consBrotherSon: 0,
  fullBrotherSonSon: 0, consBrotherSonSon: 0, fullPaternalUncle: 0, consPaternalUncle: 0,
  fullCousin: 0, consCousin: 0, fullCousinSon: 0, consCousinSon: 0, fullCousinSonSon: 0, consCousinSonSon: 0,
};

function shares(gender: "male" | "female", heirs: Partial<FaraezHeirsInput>): Record<string, string> {
  const result = calculateFaraez({
    religion: "muslim",
    deceasedGender: gender,
    heirs: { ...NONE, ...heirs },
    estate: { land: 100, gold: 0, cash: 0, funeralCost: 0, debt: 0, wasiyat: 0 },
    ruleset: "existing-sunni-project-rules",
  });
  expect(result.conservation.exact).toBe(true);
  return Object.fromEntries(result.allocations.map((a) => [a.heirType, `${a.totalShare.numerator}/${a.totalShare.denominator}`]));
}

/** Textbook (Sirajiyyah) reference cases used to audit the existing engine. */
describe("Faraez classic textbook cases", () => {
  it("wife + son + daughter: wife 1/8, son:daughter 2:1 of 7/8", () => {
    expect(Object.values(shares("male", { spouse: 1, sons: 1, daughters: 1 })).sort()).toEqual(["1/8", "7/12", "7/24"].sort());
  });
  it("Umariyyah (husband, father, mother): mother gets 1/3 of remainder = 1/6", () => {
    expect(Object.values(shares("female", { spouse: 1, father: 1, mother: 1 })).sort()).toEqual(["1/2", "1/3", "1/6"].sort());
  });
  it("Umariyyah (wife, father, mother): mother 1/4, father 1/2", () => {
    expect(Object.values(shares("male", { spouse: 1, father: 1, mother: 1 })).sort()).toEqual(["1/4", "1/4", "1/2"].sort());
  });
  it("awl: husband + 2 full sisters + mother -> 3/8, 4/8, 1/8", () => {
    expect(Object.values(shares("female", { spouse: 1, fullSisters: 2, mother: 1 })).sort()).toEqual(["3/8", "1/2", "1/8"].sort());
  });
  it("radd: mother + daughter -> 1/4, 3/4", () => {
    expect(Object.values(shares("male", { mother: 1, daughters: 1 })).sort()).toEqual(["1/4", "3/4"].sort());
  });
  it("father excludes brothers; father + daughter -> 1/2 each", () => {
    expect(Object.values(shares("male", { father: 1, daughters: 1, fullBrothers: 2 })).sort()).toEqual(["1/2", "1/2"]);
  });
});
