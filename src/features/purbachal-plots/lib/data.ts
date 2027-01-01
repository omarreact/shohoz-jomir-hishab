import type { PurbachalPlot, RawPlotRow, SectorIndex } from "./types";
import { parseRows } from "./search";

/** Immutable snapshot: publish a new schedule under v2, never by editing v1. */
const BASE = "/data/purbachal-plots/v1";
const cache = new Map<string, Promise<unknown>>();

function load<T>(name: string, transform: (json: unknown) => T): Promise<T> {
  const hit = cache.get(name);
  if (hit) return hit as Promise<T>;
  const task = fetch(`${BASE}/${name}.json`).then(async (response) => {
    if (!response.ok) throw new Error(`Purbachal data ${name}: HTTP ${response.status}`);
    return transform(await response.json());
  });
  cache.set(name, task);
  // A dropped connection must not poison later attempts.
  task.catch(() => cache.delete(name));
  return task;
}

export const loadSectorIndex = () => load<SectorIndex>("index", (j) => j as SectorIndex);
export const loadSector = (sector: string) => load<PurbachalPlot[]>(`sector-${sector}`, (j) => parseRows(j as RawPlotRow[]));
/** About 0.6 MB compressed; fetched only when a visitor searches by name, dag or deed. */
export const loadAllPlots = () => load<PurbachalPlot[]>("all", (j) => parseRows(j as RawPlotRow[]));
