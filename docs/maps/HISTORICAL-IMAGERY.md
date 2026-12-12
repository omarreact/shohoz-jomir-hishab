# Historical imagery policy for LandBD GIS

Last reviewed: 2026-11-28

## Decision

LandBD does **not** embed, scrape, proxy, reverse-engineer, or reconstruct Google Earth historical imagery tiles. Google Maps Platform has no supported historical raster-tile endpoint, so the map offers only sources with a documented, embeddable interface and clear attribution.

The earlier coarse regional (~250 m) layers were removed on 2026-11-28 because they are unsuitable for parcels; Esri Wayback replaced them.

## Esri Wayback Historical Imagery

Shown as the **ঐতিহাসিক (Wayback)** basemap beside the satellite option, on `/geospatial-map` (MapLibre) and `/plot-profile` (Leaflet `PlotMap`).

- Tile URL: `https://wayback.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/WMTS/1.0.0/default028mm/MapServer/tile/{releaseNum}/{z}/{y}/{x}`.
  Some release numbers answer with a `301` to the canonical release for identical imagery; browsers follow it and the response carries `Access-Control-Allow-Origin: *`.
- Release list: Esri's `waybackconfig.json` (`https://s3-us-west-2.amazonaws.com/config.maptiles.arcgis.com/waybackconfig.json`). Keys are release numbers, `itemTitle` holds the date (`World Imagery (Wayback 2026-11-18)`).
- Parsing, quick-picks, tile URL: `src/features/geospatial-map/wayback/waybackReleases.ts`.
- Config loading and cache (memory + `localStorage`, 24 h; stale cache, then a bundled list of 13 verified releases if the fetch fails): `waybackConfig.ts`.
- Shared selector (dropdown grouped by year + chips for the release nearest to ২০১৪, ২০১৬, ২০১৮, ২০২০, ২০২২ and সর্বশেষ): `WaybackDateSelector.tsx`.
- Changing the date swaps the tile URL in place (`RasterTileSource.setTiles` in MapLibre, `TileLayer.setUrl` in Leaflet). The map does not reload and RAJUK RS/MS overlays stay above the basemap.
- Attribution: "Esri, Maxar, Earthstar Geographics" plus the release date.
- No CSP change is needed: `proxy.ts` sets no `default-src`, `img-src` or `connect-src`, so the Wayback tile host and the config host are not restricted.

Wayback is dated imagery context. It is not evidence of title, ownership, certified parcel geometry or a legal boundary. Validate Esri's terms of use before commercial use.

## EOX Sentinel-2 cloudless 2016/2017

The Sentinel-2 cloudless layer remains available as a ~10 m historical visual reference with its attribution and licence notice (CC BY 4.0).

## Google Earth access

The sidebar may open Google Earth in a separate browser tab so a user can manually inspect Google's own timeline. LandBD does not request Google Earth tiles.

Official references:
- Google Earth historical imagery: https://developers.google.com/maps/documentation/earth/historical-imagery
- Google Earth web: https://earth.google.com/web/
- Google Maps Platform FAQ / tile-use restrictions: https://developers.google.com/maps/faq

## UX policy

Wayback tiles load only when the Wayback basemap is selected. Switching basemaps or dates must preserve the current map position and zoom, RS/MS visibility, selected dag highlighting and vector overlays.
