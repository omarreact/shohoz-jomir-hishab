import fs from "node:fs";
import path from "node:path";
import { mouzaName, dagProfileQuery, PURBACHAL_MOUZAS } from "./mouzas";
import { nameWords, parseNameQuery, skeleton } from "./name-match";
import { parseRows, plotLink, plotsOnRoad, resolveLink, searchByDag, searchByDeed, searchByName } from "./search";
import type { RawPlotRow, SectorIndex } from "./types";

const DIR = path.join(process.cwd(), "public/data/purbachal-plots/v1");
const read = <T,>(name: string): T => JSON.parse(fs.readFileSync(path.join(DIR, `${name}.json`), "utf8")) as T;
const index = read<SectorIndex>("index");
const raw = read<RawPlotRow[]>("all");
const all = parseRows(raw);

const sample = parseRows([
  [1, "10a", "1", "3", [[0, "5,6"]], [["MD. ABDUL KARIM", "5", "100"]]],
  [1, "10a", "12", "3", [[1, "5"]], [["ABDUL RAHIM", "", "101"], ["ROKEYA KARIM", "3", "101"]]],
  [2, "7", "1", "9", [], [["KORIM UDDIN", "5", ""]]],
]);
const ids = (hits: { plot: { id: string } }[]) => hits.map((h) => h.plot.id);

describe("Purbachal schedule snapshot", () => {
  it("is complete and split by sector without loss", () => {
    expect(raw).toHaveLength(24737);
    expect(Object.keys(index)).toHaveLength(28);
    expect(Object.keys(index).flatMap((s) => read<RawPlotRow[]>(`sector-${s}`))).toEqual(raw);
    for (const plot of all) expect(index[String(plot.sector)]).toContain(plot.road);
  });

  it("gives every plot a unique share id and a known mauza", () => {
    expect(new Set(all.map((p) => p.id)).size).toBe(all.length);
    for (const p of all) for (const d of p.dags) expect(d.mouza).toBeLessThan(PURBACHAL_MOUZAS.length);
  });
});

describe("plot, dag and deed search", () => {
  it("filters a road by plot prefix in either digit system", () => {
    expect(plotsOnRoad(sample, "10a").map((p) => p.plot)).toEqual(["1", "12"]);
    expect(plotsOnRoad(sample, "10a", "১২").map((p) => p.plot)).toEqual(["12"]);
  });

  it("matches whole dag and deed numbers only", () => {
    expect(searchByDag(sample, "৫", null)).toHaveLength(2);
    expect(searchByDag(sample, "5", 1).map((p) => p.id)).toEqual(["1-10a-12"]);
    expect(searchByDag(sample, "", 0)).toHaveLength(1);
    expect(searchByDag(sample, "", null)).toEqual([]);
    expect(searchByDeed(sample, "১০১").map((p) => p.id)).toEqual(["1-10a-12"]);
    expect(searchByDeed(sample, "10")).toEqual([]);
  });
});

describe("name search", () => {
  it("brings Bangla and English spellings to one skeleton", () => {
    for (const [bn, en] of [
      ["কফিল", "KAFIL"], ["কফিল", "KOFIL"], ["করিম", "KARIM"], ["আয়েশা", "AYESHA"], ["আয়শা", "AISHA"],
      ["খাতুন", "KHATUN"], ["চৌধুরী", "CHOWDHURY"], ["রহমান", "RAHMAN"], ["হোসেন", "HOSSAIN"], ["জাহাঙ্গীর", "ZAHANGIR"],
    ]) expect([bn, skeleton(bn)]).toEqual([bn, skeleton(en.toLowerCase())]);
  });

  it("splits joined Uddin names", () => {
    expect(nameWords("KAFILUDDIN")).toEqual(["kafil", "uddin"]);
    expect(nameWords("কফিলউদ্দিন")).toEqual(["কফিল", "উদ্দিন"]);
    expect(nameWords("কফিলুদ্দিন")).toEqual(["কফিল", "উদ্দিন"]);
  });

  it("ignores honorifics and refuses an empty query", () => {
    expect(parseNameQuery("মোঃ")).toEqual([]);
    expect(parseNameQuery("MD. KARIM").map((q) => q.word)).toEqual(["karim"]);
  });

  it("finds English entries from Bangla without mixing in different names", () => {
    const kafil = searchByName(all, "কফিল উদ্দিন");
    expect(ids(kafil)).toEqual(expect.arrayContaining(["13-305b-13", "13-305b-14"]));
    expect(kafil[0].similar).toBe(false);
    const ayesha = searchByName(all, "আয়েশা খাতুন").map((h) => h.plot.owners.map((o) => o.name).join(" "));
    expect(ayesha.length).toBeGreaterThan(10);
    for (const names of ayesha) expect(names).toMatch(/A[YI]|আ/i);
  });

  it("needs every word in one person's entry and ranks as-printed first", () => {
    expect(ids(searchByName(sample, "Abdul Karim"))).toEqual(["1-10a-1"]);
    const hits = searchByName(sample, "karim");
    expect(hits.map((h) => [h.plot.id, h.similar])).toEqual([["1-10a-1", false], ["1-10a-12", false], ["2-7-1", true]]);
  });
});

describe("links", () => {
  it("round-trips a share link and tolerates a stale one", () => {
    const params = Object.fromEntries(new URL(plotLink(sample[1]), "https://x").searchParams);
    expect(params).toEqual({ sector: "1", road: "10a", plot: "12" });
    expect(resolveLink({ "1": ["9", "10a"] }, { sector: "1", road: "10A", plot: "১২" })).toEqual({ sector: "1", road: "10a", plot: "12" });
    expect(resolveLink({ "1": ["9"] }, { sector: "99", road: "x", plot: "3" })).toEqual({ sector: "1", road: "9", plot: "" });
  });

  it("links only real dags to the land profile", () => {
    expect(mouzaName(0)).toBe("ভোলানাথপুর");
    expect(dagProfileQuery(0, "96")).toMatchObject({ district: "67", upazila: "69", mouza: "91350", survey: "2", dag: "96" });
    expect(dagProfileQuery(-1, "96")).toBeNull();
    expect(dagProfileQuery(0, "96/1")).toBeNull();
  });
});
