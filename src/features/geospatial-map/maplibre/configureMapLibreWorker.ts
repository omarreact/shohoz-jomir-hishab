"use client";

import { setWorkerUrl } from "maplibre-gl";

/**
 * MapLibre v6 ships its worker as an ES module that imports
 * `./maplibre-gl-shared.mjs`. Webpack bundles that import, but the vinext/Vite
 * production build copies the worker as a bare asset without the shared chunk,
 * so the worker failed to start and GeoJSON layers (the thick RAJUK plot
 * boundaries) never rendered. Serve both files together from /public instead,
 * which works the same under webpack, OpenNext and vinext.
 *
 * Keep this in sync with the installed maplibre-gl version; the
 * configureMapLibreWorker test fails when the lockfile moves.
 */
export const MAPLIBRE_VENDOR_VERSION = "6.6.0";
export const MAPLIBRE_WORKER_PATH = `/vendor/maplibre-gl/${MAPLIBRE_VENDOR_VERSION}/maplibre-gl-worker.mjs`;

let configured = false;

/** Register the v6 ESM worker once for both GIS map clients. */
export function configureMapLibreWorker(): void {
  if (configured || typeof window === "undefined") return;
  setWorkerUrl(new URL(MAPLIBRE_WORKER_PATH, window.location.origin).toString());
  configured = true;
}
