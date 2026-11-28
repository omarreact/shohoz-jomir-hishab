# LandBD GIS — free imagery and land-record provenance

## Approved default-free imagery options (2026-11-03)

* **Esri Wayback Historical Imagery** (`ঐতিহাসিক (Wayback)` basemap): dated archive snapshots of Esri World Imagery, about 199 releases from 2014 onward, selectable by date. High-resolution (urban Dhaka is typically sub-metre), but capture dates vary per area and not every release changes every area. Attribution "Esri, Maxar, Earthstar Geographics". Not a certified cadastral source. See `docs/maps/HISTORICAL-IMAGERY.md`.
* **EOxCloudless 2016**: 2016–2017 Sentinel-2 mosaic, ~10 m, CC BY 4.0 and permitted in commercial applications with visible attribution. The public endpoint has fair-use limits and no SLA: https://cloudless.eox.at/documentation/faq and https://cloudless.eox.at/license-non-commercial.
* **Esri World Imagery** is a pre-existing LandBD basemap, retained for compatibility; it is **not** a blanket unrestricted free-data license. Validate usage rights, attribution and download/export permissions before shipping commercial changes.
* **EOxCloudless 2018–2025**, Google historical Earth tiles, Mapbox, MapTiler and other trial/free-tier services are **not automatically eligible** for free commercial use and are intentionally not embedded by this patch.

## Interaction and data integrity rules

1. Changing basemaps must preserve the selected map center and zoom and not jump to a hard-coded point.
2. RS/MS raster overlays must remain translucent; vector selection remains above raster overlays.
3. RAJUK RS/MS GIS is geographically limited by its published data service. Do not imply nationwide vector dag coverage.
4. Map-derived area is an estimate, not ownership share or an officially certified measurement.
5. Display acquisition dates and imagery resolution. Do not present historical imagery as evidence of title or boundaries.
6. Keep provider source attribution visible and linked on the map. Respect third-party rate limits; do not bulk download public tiles.

## National land records and Mouza PDFs

Production khatian search uses DLRMS. Official draft settlement surveys are separately linked at https://settlement.gov.bd/ . Official scanned Mouza map purchases/search are at https://map.settlement.gov.bd/ . These sources have different publication/finality statuses.

The old `MouzaMapViewer` was backed by `mockMouzaMapProvider` even in production; mock PDF endpoints output sample PDFs. The production browser is now disabled and its sample files are blocked by HTTP routes. A labelled demo browser remains available in development only. Real nationwide PDF browsing requires authorization and an actual provider integration; this patch does not invent one.

## Validation

Run `npm run typecheck`, `npm run lint`, `npm test -- --runTestsByPath src/features/geospatial-map/maplibre/freeImagerySources.test.ts src/features/land-records/server/mock-map-access.test.ts` and `npm run build`; then inspect desktop and mobile at `/geospatial-map`, `/mouza-map`, and `/dlrms-khatian`. Test Wayback/EOX tile availability (`node scripts/qa/free-imagery-provider-smoke.mjs`) at sampled Bangladesh coordinates and review CORS/attribution; neither coverage nor browser rendering has been verified in this patch.
