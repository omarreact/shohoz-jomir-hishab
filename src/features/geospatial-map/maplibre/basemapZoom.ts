/**
 * Highest zoom each basemap actually serves real tiles for.
 *
 * - Esri World Imagery answers z20+ over Bangladesh with a grey
 *   "Map data not yet available" placeholder, so the map must stretch z19.
 * - tile.openstreetmap.org rejects z20+ with HTTP 400.
 *
 * Map views still allow zooming to 21; MapLibre (source `maxzoom`) and
 * Leaflet (`maxNativeZoom`) overzoom the last real level instead of
 * requesting placeholder or failing tiles.
 */
export const WORLD_IMAGERY_MAX_NATIVE_ZOOM = 19;
export const OSM_MAX_NATIVE_ZOOM = 19;
export const WORLD_IMAGERY_TILE_URL =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
export const WORLD_IMAGERY_ATTRIBUTION = "Esri, Maxar, Earthstar Geographics";
