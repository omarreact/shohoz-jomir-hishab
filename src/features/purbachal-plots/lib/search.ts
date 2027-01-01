import { normalizeDigitsAndSpace } from "@/src/features/plot-profile/lib/plot-join";
import { indexName, nameDistance, parseNameQuery, SIMILAR_DISTANCE, type IndexedName } from "./name-match";
import type { PurbachalPlot, RawPlotRow, SectorIndex } from "./types";

/** "305B" / "৩০৫বি" style input to the schedule's own form. */
export const cleanNumber = (value: string) => normalizeDigitsAndSpace(value).replace(/\s/g, "").toLowerCase();

export function plotId(sector: number, road: string, plot: string): string {
  return `${sector}-${road}-${plot}`.toLowerCase();
}

export function parseRows(rows: RawPlotRow[]): PurbachalPlot[] {
  return rows.map(([sector, road, plot, page, dags, owners]) => ({
    id: plotId(sector, road, plot),
    sector, road, plot, page,
    dags: dags.map(([mouza, list]) => ({ mouza, dags: list.split(",").map((d) => d.trim()).filter(Boolean) })),
    owners: owners.map(([name, katha, deed]) => ({ name, katha, deed })),
  }));
}

export function plotsOnRoad(plots: PurbachalPlot[], road: string, plotPrefix = ""): PurbachalPlot[] {
  const prefix = cleanNumber(plotPrefix);
  return plots.filter((p) => p.road === road && (!prefix || p.plot.toLowerCase().startsWith(prefix)));
}

/** `mouza` of null searches all mauzas; an empty dag lists the whole mauza. */
export function searchByDag(plots: PurbachalPlot[], dag: string, mouza: number | null): PurbachalPlot[] {
  const wanted = cleanNumber(dag);
  if (!wanted && mouza === null) return [];
  return plots.filter((p) => p.dags.some((d) => (mouza === null || d.mouza === mouza) && (!wanted || d.dags.includes(wanted))));
}

export function searchByDeed(plots: PurbachalPlot[], deed: string): PurbachalPlot[] {
  const wanted = cleanNumber(deed);
  return wanted ? plots.filter((p) => p.owners.some((o) => o.deed === wanted)) : [];
}

/** `name` is the entry that matched, so the list can show it first. */
export type NameHit = { plot: PurbachalPlot; similar: boolean; name?: string };
const nameIndex = new WeakMap<PurbachalPlot, IndexedName[]>();

/** All words must match within one person's entry; closest spelling first. */
export function searchByName(plots: PurbachalPlot[], value: string): NameHit[] {
  const query = parseNameQuery(value);
  if (!query.length) return [];
  const found: { plot: PurbachalPlot; distance: number; name: string }[] = [];
  for (const plot of plots) {
    let names = nameIndex.get(plot);
    if (!names) nameIndex.set(plot, (names = plot.owners.map((o) => indexName(o.name))));
    let best: number | null = null;
    let matched = "";
    names.forEach((name, i) => {
      const d = nameDistance(name, query);
      if (d !== null && (best === null || d < best)) { best = d; matched = plot.owners[i].name; }
    });
    if (best !== null) found.push({ plot, distance: best, name: matched });
  }
  // Array.sort is stable, so equal matches keep sector order.
  return found.sort((x, y) => x.distance - y.distance)
    .map(({ plot, distance, name }) => ({ plot, similar: distance > SIMILAR_DISTANCE, name }));
}

export type PlotLink = { sector?: string; road?: string; plot?: string };

/** Accepts only a sector and road that exist, so a stale link falls back to the first road. */
export function resolveLink(index: SectorIndex, link: PlotLink): { sector: string; road: string; plot: string } {
  const sector = link.sector && index[link.sector] ? link.sector : Object.keys(index)[0];
  const road = index[sector].find((r) => r.toLowerCase() === cleanNumber(link.road ?? "")) ?? index[sector][0];
  return { sector, road, plot: sector === link.sector ? cleanNumber(link.plot ?? "") : "" };
}

export function plotLink(plot: Pick<PurbachalPlot, "sector" | "road" | "plot">): string {
  const params = new URLSearchParams({ sector: String(plot.sector), road: plot.road });
  if (plot.plot) params.set("plot", plot.plot);
  return `/purbachal-plots?${params}`;
}
