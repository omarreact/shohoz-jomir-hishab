import type { FullKhatian, FullKhatianDag, FullKhatianOwner } from "@/src/features/land-records/full-khatian";
import type { RajukPlotFeature } from "@/src/types/rajuk-runtime";
import type { MatchStatus, RajukJoinResult } from "./plot-join";

export type PlotIdentity = {
  divisionName?: string;
  districtName?: string;
  upazilaName?: string;
  surveyKey: string;
  surveyLabel: string;
  mouzaName: string;
  jl: string;
  dag: string;
};

export type DlrmsKhatianMatch = {
  khatianId: number;
  khatianNo: string;
  owners: FullKhatianOwner[];
  dag?: FullKhatianDag;
  totalLandRaw?: string;
  full?: FullKhatian;
  /** dag confirmed in the full record (not only in the server-side filter) */
  dagConfirmed: boolean;
  error?: string;
};

export type DlrmsSide = { status: MatchStatus; khatians: DlrmsKhatianMatch[]; totalHits: number; note?: string };
export type RajukSide = { status: MatchStatus; join: RajukJoinResult<RajukPlotFeature>; features: RajukPlotFeature[]; error?: string };

export type PlotProfileResult = {
  identity: PlotIdentity;
  dlrms: DlrmsSide | { status: "error"; error: string };
  rajuk: RajukSide | { status: "error"; error: string };
  generatedAt: string;
  shareUrl: string;
};
