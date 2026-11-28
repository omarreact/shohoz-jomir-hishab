import {
  buildJoinKey,
  dagListContains,
  findDlrmsDag,
  joinRajukPlots,
  mouzaNamesLooselyMatch,
  mouzaSkeleton,
  normalizeDagKey,
  normalizeDigitsAndSpace,
  normalizeJlKey,
  overallStatus,
  parsePlotProfileQuery,
  parseRajukAddress,
  plotProfilePath,
  rajukKindsForSurvey,
  toBanglaDigits,
} from "./plot-join";

// Real RAJUK RS layer row (FeatureServer/0) and the real DLRMS RS mouza it joins to:
// DLRMS: সম্ভুপুরা, JL 285, Sonargaon (Narayanganj), khatian 132 contains dag 450.
const rsShambhupura = (overrides: Record<string, unknown> = {}) => ({
  attributes: {
    objectid: 1,
    p_guid: "6{29A2C341-1954-4A4D-954F-4ADDDF02FCF3}",
    plot_no: 450,
    rs_plot_no: "RS-450",
    address_search: "450, Shambhupura -JL 285, Sonargaon Upazila",
    _layer_source: "rs",
    plot_kind: "rs",
    area_acre: 0.032356,
    ...overrides,
  },
  geometry: { rings: [[[90.6, 23.6], [90.601, 23.6], [90.601, 23.601], [90.6, 23.6]]] },
});

describe("plot-profile normalization", () => {
  test("Bangla/Arabic digits and whitespace", () => {
    expect(normalizeDigitsAndSpace("  ২৮৫\u00a0 ")).toBe("285");
    expect(normalizeDigitsAndSpace("٤٥٠")).toBe("450");
    expect(normalizeDigitsAndSpace("সম্ভু\tপুরা  মৌজা")).toBe("সম্ভু পুরা মৌজা");
  });

  test("JL keys drop padding and labels", () => {
    expect(normalizeJlKey("০২৮৫")).toBe("285");
    expect(normalizeJlKey("JL 026")).toBe("26");
    expect(normalizeJlKey("জে.এল. ২৮৫")).toBe("285");
    expect(normalizeJlKey("")).toBe("");
    expect(normalizeJlKey("000")).toBe("0");
  });

  test("dag keys drop survey prefixes but keep sub-plots distinct", () => {
    expect(normalizeDagKey("RS-450")).toBe("450");
    expect(normalizeDagKey("MS-04711")).toBe("4711");
    expect(normalizeDagKey("৪৫০")).toBe("450");
    expect(normalizeDagKey(" 450 / ১ ")).toBe("450/1");
    expect(normalizeDagKey("450/1")).not.toBe(normalizeDagKey("450"));
    expect(normalizeDagKey("abc")).toBe("");
  });

  test("Bangla and English mouza names meet on a phonetic skeleton", () => {
    expect(mouzaSkeleton("সম্ভুপুরা")).toBe(mouzaSkeleton("Shambhupura"));
    expect(mouzaNamesLooselyMatch("সম্ভুপুরা মৌজা", "Shambhupura")).toBe(true);
    expect(mouzaNamesLooselyMatch("জুরাইন", "Jurain")).toBe(true);
    expect(mouzaNamesLooselyMatch("পাতিরা", "Patira")).toBe(true);
    expect(mouzaNamesLooselyMatch("সম্ভুপুরা", "Sutrapur")).toBe(false);
    expect(mouzaNamesLooselyMatch("", "")).toBe(false);
  });

  test("join key is identical for the DLRMS and RAJUK spellings", () => {
    expect(buildJoinKey({ mouza: "সম্ভুপুরা", jl: "২৮৫", dag: "৪৫০" })).toBe(
      buildJoinKey({ mouza: "Shambhupura", jl: "JL 285", dag: "RS-450" }),
    );
  });

  test("parses RAJUK address_search", () => {
    expect(parseRajukAddress("450, Shambhupura -JL 285, Sonargaon Upazila")).toEqual({
      plot: "450", mouza: "Shambhupura", jl: "285", admin: "Sonargaon Upazila",
    });
    expect(parseRajukAddress("4711, Jurain -JL 026, Demra")?.jl).toBe("26");
    expect(parseRajukAddress("garbage")).toBeNull();
  });

  test("survey → RAJUK layer mapping", () => {
    expect(rajukKindsForSurvey("RS")).toEqual(["rs"]);
    expect(rajukKindsForSurvey("brs")).toEqual(["ms", "rs"]);
    expect(rajukKindsForSurvey("CS")).toEqual([]);
  });
});

describe("joinRajukPlots", () => {
  const identity = { mouza: "সম্ভুপুরা", jl: "২৮৫", dag: "৪৫০", upazila: "সোনারগাঁ", surveyKey: "RS" };

  test("matched: unique dag + JL + mouza on the right layer", () => {
    const result = joinRajukPlots([rsShambhupura()], identity);
    expect(result.status).toBe("matched");
    expect(result.selected?.plot).toBe("450");
    expect(result.selected?.areaAcre).toBeCloseTo(0.032356);
  });

  test("not_found: other JL or other dag is never joined", () => {
    expect(joinRajukPlots([rsShambhupura({ address_search: "450, Shambhupura -JL 286, Sonargaon Upazila" })], identity).status).toBe("not_found");
    expect(joinRajukPlots([rsShambhupura({ plot_no: 451, rs_plot_no: "RS-451", address_search: "451, Shambhupura -JL 285, X" })], identity).status).toBe("not_found");
    expect(joinRajukPlots([], identity).reasons[0]).toContain("পাওয়া যায়নি");
  });

  test("partial: dag + JL agree but the mouza name differs", () => {
    const result = joinRajukPlots([rsShambhupura({ address_search: "450, Baidyer Bazar -JL 285, Sonargaon Upazila" })], identity);
    expect(result.status).toBe("partial");
    expect(result.reasons.join(" ")).toContain("মৌজার নাম");
  });

  test("partial: two equally good plots are ambiguous", () => {
    const result = joinRajukPlots(
      [rsShambhupura(), rsShambhupura({ p_guid: "other", objectid: 2 })],
      { ...identity, upazila: undefined },
    );
    expect(result.status).toBe("partial");
    expect(result.candidates).toHaveLength(2);
  });

  test("duplicates (same p_guid) are collapsed", () => {
    expect(joinRajukPlots([rsShambhupura(), rsShambhupura()], identity).status).toBe("matched");
  });

  test("partial: CS survey has no RAJUK layer", () => {
    expect(joinRajukPlots([rsShambhupura()], { ...identity, surveyKey: "CS" }).status).toBe("partial");
  });

  test("invalid input fails closed", () => {
    expect(joinRajukPlots([rsShambhupura()], { ...identity, dag: "" }).status).toBe("not_found");
    expect(joinRajukPlots([rsShambhupura()], { ...identity, jl: "" }).status).toBe("not_found");
  });
});

describe("DLRMS side helpers", () => {
  test("finds the dag row regardless of digit script", () => {
    const dags = [{ dagNo: "৭৯৮" }, { dagNo: "450", landType: "নাল" }];
    expect(findDlrmsDag(dags, "৪৫০")?.landType).toBe("নাল");
    expect(findDlrmsDag(dags, "999")).toBeUndefined();
  });

  test("dag list contains", () => {
    expect(dagListContains("৭৯৮, ৪৫০", "450")).toBe(true);
    expect(dagListContains("4501,45", "450")).toBe(false);
  });

  test("overall status", () => {
    expect(overallStatus("matched", "matched")).toBe("matched");
    expect(overallStatus("matched", "not_found")).toBe("partial");
    expect(overallStatus("not_found", "not_found")).toBe("not_found");
  });
});

describe("deep links", () => {
  test("round-trips the shareable URL", () => {
    const path = plotProfilePath({ division: "30", district: "67", upazila: "04", survey: "2", mouza: "96168", dag: "৪৫০" });
    expect(path).toBe("/plot-profile?division=30&district=67&upazila=04&survey=2&mouza=96168&dag=450");
    expect(parsePlotProfileQuery(new URLSearchParams(path.split("?")[1]))).toEqual({
      division: "30", district: "67", upazila: "04", survey: "2", mouza: "96168", dag: "450",
    });
  });

  test("rejects unsafe query values", () => {
    expect(parsePlotProfileQuery({ dag: "<script>", mouza: "1" })).toEqual({ mouza: "1" });
  });

  test("Bangla digits for display", () => {
    expect(toBanglaDigits("JL 285")).toBe("JL ২৮৫");
  });
});
