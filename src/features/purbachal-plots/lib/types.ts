/** One line of a plot's "allottee" column in the RAJUK schedule. */
export type PlotOwner = { name: string; katha: string; deed: string };
/** RS dags of one mauza. `mouza` is an index into PURBACHAL_MOUZAS, -1 when the schedule leaves it blank. */
export type PlotDags = { mouza: number; dags: string[] };

export type PurbachalPlot = {
  /** "13-305b-14": stable within the schedule, used in share links. */
  id: string;
  sector: number;
  road: string;
  /** Empty when the schedule does not print a plot number. */
  plot: string;
  /** Page of the source PDF, so a reader can check the entry. */
  page: string;
  dags: PlotDags[];
  owners: PlotOwner[];
};

/** Compact on-disk row: [sector, road, plot, page, [[mouza, "dag,dag"]], [[name, katha, deed]]]. */
export type RawPlotRow = [number, string, string, string, [number, string][], [string, string, string][]];

export type SectorIndex = Record<string, string[]>;
export type SearchMode = "plot" | "name" | "dag" | "deed";
