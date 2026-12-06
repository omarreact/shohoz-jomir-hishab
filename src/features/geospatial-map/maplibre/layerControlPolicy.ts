import {
  ADVANCED_LAYER_VISIBILITY,
  PUBLIC_LAYER_VISIBILITY,
  type LayerKey,
} from "./mapConstants";

/**
 * Public visitors can hide/show layers already included in their public map.
 * All additional RAJUK planning overlays retain the existing auth gate.
 */
export function canToggleRasterLayer(key: LayerKey, isAdvanced: boolean): boolean {
  return isAdvanced || key === "rs" || key === "ms";
}

export function setRasterLayerVisibility(
  current: Record<LayerKey, boolean>,
  key: LayerKey,
  visible: boolean,
  isAdvanced: boolean,
): Record<LayerKey, boolean> {
  if (!canToggleRasterLayer(key, isAdvanced)) return current;
  return { ...current, [key]: visible };
}

export function hideAvailableRasterLayers(
  current: Record<LayerKey, boolean>,
  isAdvanced: boolean,
): Record<LayerKey, boolean> {
  return Object.fromEntries(
    Object.entries(current).map(([key, visible]) => [
      key,
      canToggleRasterLayer(key as LayerKey, isAdvanced) ? false : visible,
    ]),
  ) as Record<LayerKey, boolean>;
}

export function defaultRasterLayerVisibility(isAdvanced: boolean): Record<LayerKey, boolean> {
  return { ...(isAdvanced ? ADVANCED_LAYER_VISIBILITY : PUBLIC_LAYER_VISIBILITY) };
}

/** A checked-off survey layer must also hide its associated vector boundaries. */
export function shouldShowSurveyBoundary(rasterVisible: boolean, boundaryVisible: boolean): boolean {
  return rasterVisible && boundaryVisible;
}

/** The only survey-layer choices shown in the default UI ("জরিপ স্তর"). */
export type SurveyLayer = "rs" | "ms" | "all";

/** RS is preselected: it is the only survey layer covering the whole Dhaka DAP area. */
export const DEFAULT_SURVEY_LAYER: SurveyLayer = "rs";

export const SURVEY_LAYER_OPTIONS: ReadonlyArray<{ value: SurveyLayer; label: string }> = [
  { value: "rs", label: "RS" },
  { value: "ms", label: "MS" },
  { value: "all", label: "RS + MS" },
];

/** Survey layer implied by the RS/MS raster switches; null when both are hidden. */
export function surveyLayerFromVisibility(layers: Pick<Record<LayerKey, boolean>, "rs" | "ms">): SurveyLayer | null {
  if (layers.rs && layers.ms) return "all";
  if (layers.rs) return "rs";
  if (layers.ms) return "ms";
  return null;
}

/** Switch RS/MS together; every other layer keeps its current visibility. */
export function applySurveyLayer(current: Record<LayerKey, boolean>, survey: SurveyLayer): Record<LayerKey, boolean> {
  return { ...current, rs: survey !== "ms", ms: survey !== "rs" };
}
