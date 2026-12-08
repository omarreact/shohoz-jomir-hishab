import { layerTileUrl, SETTLEMENT_SOURCE_PAGE, type SettlementLayer } from "./settlementCatalog";
import { fitsExport, referencing, tileRange, type Bounds } from "./xyz";

export type MosaicResult = { png: Blob; world: string; metadata: string; tiles: number; empty: number };

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** One tile as a bitmap, or null when the server has no imagery there (HTTP 204). */
async function fetchTile(url: string, signal: AbortSignal): Promise<ImageBitmap | null> {
  const response = await fetch(url, { mode: "cors", credentials: "omit", signal, redirect: "error" });
  if (response.status === 204) return null;
  if (!response.ok) throw new Error(`টাইল সার্ভার ${response.status} ফেরত দিয়েছে`);
  if (!response.headers.get("content-type")?.startsWith("image/")) throw new Error("উৎসটি ছবি ফেরত দেয়নি।");
  const blob = await response.blob();
  if (blob.size > 4 * 1024 * 1024) throw new Error("টাইল অত্যধিক বড়।");
  return createImageBitmap(blob);
}

/**
 * Stitch the DLRS tiles covering `bounds` at `zoom` into one PNG at native pixel size,
 * with an EPSG:3857 world file. Empty (204) tiles stay transparent; if every tile is
 * empty the export fails instead of producing a blank image.
 */
export async function exportMosaic(
  layer: SettlementLayer,
  bounds: Bounds,
  zoom: number,
  signal: AbortSignal,
  onProgress: (done: number, total: number) => void,
): Promise<MosaicResult> {
  const r = tileRange(bounds, zoom);
  if (!fitsExport(r)) throw new Error("এলাকা একবারে রপ্তানির জন্য বড়। আরও জুম ইন করুন।");
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = r.columns * size;
  canvas.height = r.rows * size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("ব্রাউজারে Canvas পাওয়া যায়নি।");
  let done = 0;
  let empty = 0;
  try {
    for (let y = r.minY; y <= r.maxY; y++) {
      for (let x = r.minX; x <= r.maxX; x++) {
        if (signal.aborted) throw new Error("রপ্তানি বাতিল করা হয়েছে।");
        const bitmap = await fetchTile(layerTileUrl(layer, { z: zoom, x, y }), signal);
        if (bitmap) {
          try {
            ctx.drawImage(bitmap, (x - r.minX) * size, (y - r.minY) * size, size, size);
          } finally {
            bitmap.close();
          }
        } else {
          empty += 1;
        }
        onProgress(++done, r.count);
        // Be gentle with the government tile server.
        if (done < r.count) await pause(120);
      }
    }
    if (empty === r.count) throw new Error("এই এলাকায় এই স্তরের কোনো ছবি নেই। মানচিত্রে চিহ্নিত সীমার ভেতরে যান।");
    const png = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("PNG তৈরি ব্যর্থ হয়েছে।"))), "image/png"),
    );
    const ref = referencing(r, zoom, size);
    const metadata = JSON.stringify(
      {
        source: SETTLEMENT_SOURCE_PAGE,
        layer: { id: layer.id, name: layer.sourceName },
        tileEndpoint: layer.tileUrl,
        zoom,
        crs: ref.crs,
        requestedBounds: bounds,
        exportBounds4326: ref.bounds4326,
        exportBounds3857: ref.bounds3857,
        tileSize: size,
        tiles: r,
        emptyTiles: empty,
        note: "আয়তাকার mosaic; আইনি মৌজা সীমানা নয়।",
        createdAt: new Date().toISOString(),
      },
      null,
      2,
    );
    return { png, world: ref.worldFile, metadata, tiles: r.count, empty };
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}
