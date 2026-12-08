#!/usr/bin/env node

/**
 * Read-only provider smoke for LandBD's historical imagery options.
 * - EOxCloudless 2016: one Bangladesh tile.
 * - Esri Wayback: reads the live waybackconfig.json, then requests Dhaka
 *   (23.8, 90.4) tiles at z15-17 for the release nearest to 2014, 2016, 2018,
 *   2020, 2022 and the latest, requiring HTTP 200 and image/jpeg.
 * No bulk download and no external state is written.
 */
const timeoutMs = Number(process.env.IMAGERY_SMOKE_TIMEOUT_MS || 20000);
const attempts = Number(process.env.IMAGERY_SMOKE_ATTEMPTS || 3);
const sample = { z: 9, x: 384, y: 221 };

const WAYBACK_CONFIG_URL =
  "https://s3-us-west-2.amazonaws.com/config.maptiles.arcgis.com/waybackconfig.json";
const WAYBACK_TILE =
  "https://wayback.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/WMTS/1.0.0/default028mm/MapServer/tile/{releaseNum}/{z}/{y}/{x}";
const DHAKA = { lat: 23.8, lng: 90.4 };

function lonLatToTile(lng, lat, z) {
  const n = 2 ** z;
  const x = Math.floor(((lng + 180) / 360) * n);
  const rad = (lat * Math.PI) / 180;
  const y = Math.floor(((1 - Math.asinh(Math.tan(rad)) / Math.PI) / 2) * n);
  return { x, y };
}

function dayNumber(date) {
  const [y, m, d] = date.split("-").map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86_400_000);
}

async function waybackSources() {
  const response = await fetch(WAYBACK_CONFIG_URL, { signal: AbortSignal.timeout(timeoutMs) });
  if (!response.ok) throw new Error(`waybackconfig.json HTTP ${response.status}`);
  const config = await response.json();
  const releases = Object.entries(config)
    .map(([key, value]) => ({
      releaseNumber: Number(key),
      date: /Wayback (\d{4}-\d{2}-\d{2})/.exec(value?.itemTitle ?? "")?.[1],
    }))
    .filter((item) => Number.isInteger(item.releaseNumber) && item.date);
  if (!releases.length) throw new Error("waybackconfig.json had no releases");
  const latest = releases.reduce((a, b) => (b.date > a.date ? b : a));
  const nearest = (year) => {
    const target = dayNumber(`${year}-07-01`);
    return releases.reduce((a, b) =>
      Math.abs(dayNumber(b.date) - target) < Math.abs(dayNumber(a.date) - target) ? b : a,
    );
  };
  const picks = [...[2014, 2016, 2018, 2020, 2022].map(nearest), latest];
  const zooms = [15, 16, 17];
  console.log(`Wayback config: ${releases.length} releases, latest ${latest.date} (#${latest.releaseNumber})`);
  return picks.map((release, index) => {
    const z = zooms[index % zooms.length];
    const { x, y } = lonLatToTile(DHAKA.lng, DHAKA.lat, z);
    return {
      name: `Esri Wayback #${release.releaseNumber} (${release.date}) z${z}/${y}/${x}`,
      url: WAYBACK_TILE.replace("{releaseNum}", String(release.releaseNumber))
        .replace("{z}", String(z))
        .replace("{y}", String(y))
        .replace("{x}", String(x)),
      jpeg: true,
    };
  });
}

async function fetchTile(source) {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const response = await fetch(source.url, {
        cache: "no-store",
        redirect: "follow",
        headers: { "user-agent": "LandBD-QA-Imagery-Smoke/1.0" },
        signal: AbortSignal.timeout(timeoutMs),
      });
      const type = response.headers.get("content-type") || "";
      const body = new Uint8Array(await response.arrayBuffer());
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      if (!type.toLowerCase().startsWith("image/")) throw new Error(`unexpected content-type ${type || "(missing)"}`);
      if (source.jpeg && !type.toLowerCase().startsWith("image/jpeg")) throw new Error(`expected image/jpeg, got ${type}`);
      if (body.byteLength < 100) throw new Error(`tile too small (${body.byteLength} bytes)`);
      console.log(`PASS ${source.name} HTTP ${response.status} ${type} ${body.byteLength} bytes`);
      return;
    } catch (error) {
      lastError = error;
      if (attempt < attempts) await new Promise((resolve) => setTimeout(resolve, attempt * 1500));
    }
  }
  throw new Error(`${source.name}: ${String(lastError)}`);
}

const failures = [];
const sources = [
  {
    name: "EOxCloudless 2016",
    url: `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/GoogleMapsCompatible/${sample.z}/${sample.y}/${sample.x}.jpg`,
  },
];
try {
  sources.push(...(await waybackSources()));
} catch (error) {
  failures.push(`Wayback config: ${String(error)}`);
  console.error("FAIL", `Wayback config: ${String(error)}`);
}

for (const source of sources) {
  try {
    await fetchTile(source);
  } catch (error) {
    failures.push(String(error));
    console.error("FAIL", String(error));
  }
}

if (failures.length) {
  console.error("\nHistorical imagery provider smoke failed:\n" + failures.join("\n"));
  process.exitCode = 1;
} else {
  console.log("\nHistorical imagery provider smoke passed for all configured sources.");
}
