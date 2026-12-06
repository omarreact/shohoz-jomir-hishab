import { test, expect } from "@playwright/test";

/**
 * Esri Wayback Historical Imagery on /geospatial-map (MapLibre) and
 * /plot-profile (Leaflet PlotMap). Wayback tiles and the release config are
 * requested for real (no stub); only LandBD's own APIs are mocked.
 */
const baseURL = process.env.QA_BASE_URL || "http://127.0.0.1:3000";
test.use({
  baseURL,
  launchOptions: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? {
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
    args: ["--no-sandbox", "--disable-dev-shm-usage", "--no-proxy-server", "--proxy-bypass-list=<-loopback>", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"],
  } : undefined,
});

const json = (route, body, status = 200) => route.fulfill({ status, contentType: "application/json; charset=utf-8", body: JSON.stringify(body) });
const WAYBACK_TILE = /^https:\/\/wayback\.maptiles\.arcgis\.com\/arcgis\/rest\/services\/world_imagery\/wmts\/1\.0\.0\/default028mm\/mapserver\/tile\/\d+\/\d+\/\d+\/\d+$/i;

/** Track Wayback tile responses by the release number first requested (before any 301). */
function trackWayback(page) {
  const state = { ok: new Map(), bad: [], nasa: [], configOk: false };
  page.on("request", (request) => {
    if (/gibs\.earthdata\.nasa\.gov|nasa\.gov/i.test(request.url())) state.nasa.push(request.url());
  });
  page.on("response", (response) => {
    const url = response.url();
    if (/waybackconfig\.json$/.test(url) && response.status() === 200) state.configOk = true;
    if (!/wayback\.maptiles\.arcgis\.com/i.test(url) || response.status() === 301) return;
    let root = response.request();
    while (root.redirectedFrom()) root = root.redirectedFrom();
    const release = Number(/\/tile\/(\d+)\//.exec(root.url())?.[1]);
    const type = response.headers()["content-type"] || "";
    if (response.status() === 200 && type.startsWith("image/jpeg") && WAYBACK_TILE.test(url)) {
      state.ok.set(release, (state.ok.get(release) || 0) + 1);
    } else {
      state.bad.push(`${response.status()} ${type} ${url}`);
    }
  });
  return state;
}

async function allowFreeGisAccess(page) {
  await page.route("**/api/services/access?serviceId=geospatial-map", (route) => json(route, { serviceId: "geospatial-map", allowed: true, requiresLogin: false, enabled: true, paid: false, priceBdt: 0 }));
  await page.route("**/api/payment/pinpay/methods", (route) => json(route, { methods: [] }));
  await page.route("**/api/rajuk/query?*", async (route) => {
    const url = new URL(route.request().url());
    if (url.searchParams.get("action") === "extent") return json(route, { features: [] });
    return route.continue();
  });
}

test("/geospatial-map: Wayback basemap, date selector and quick picks load real tiles", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  const wayback = trackWayback(page);
  await allowFreeGisAccess(page);
  await page.goto("/geospatial-map", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("navigation", { name: "জিআইএস মানচিত্র সাইডবার" })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText("GIS মানচিত্র তৈরি হচ্ছে…")).toBeHidden({ timeout: 20_000 });

  // The map must keep the same WebGL canvas element across date changes (no reload).
  await page.evaluate(() => { window.__waybackCanvas = document.querySelector("canvas.maplibregl-canvas"); window.__waybackNav = performance.getEntriesByType("navigation").length; });

  await page.getByRole("button", { name: "বেসম্যাপ", exact: true }).click();
  const panel = page.locator("#atlas-map-workspace-panel");
  await expect(panel).toBeVisible();
  await expect(panel.getByText(/NASA|MODIS/i)).toHaveCount(0);
  const satellite = panel.getByTestId("basemap-satellite");
  const option = panel.getByTestId("basemap-wayback");
  await expect(satellite).toBeVisible();
  await expect(option).toContainText("ঐতিহাসিক (Wayback)");

  await option.click();
  await expect(option).toHaveAttribute("aria-pressed", "true");
  const selector = panel.getByTestId("wayback-selector");
  await expect(selector).toBeVisible();
  await expect(selector.getByTestId("wayback-date-select")).toBeVisible();
  for (const id of ["2014", "2016", "2018", "2020", "2022", "latest"]) {
    await expect(selector.getByTestId(`wayback-chip-${id}`)).toBeVisible();
  }
  await expect.poll(() => wayback.configOk, { timeout: 20_000 }).toBe(true);
  await expect(selector).toContainText("Esri, Maxar, Earthstar Geographics");

  // Move to Dhaka (23.8, 90.4) at z16 through the URL-less map API: use keyboard-free approach via the page's map canvas wheel is flaky,
  // so wait for the default-view Wayback tiles instead; the latest release is the default.
  await expect.poll(() => wayback.ok.size, { timeout: 30_000 }).toBeGreaterThan(0);

  const chosen = [];
  for (const id of ["2014", "2018", "2022", "latest"]) {
    const chip = selector.getByTestId(`wayback-chip-${id}`);
    await chip.click();
    await expect(chip).toHaveAttribute("aria-pressed", "true");
    const release = Number((await page.getByTestId("wayback-date-select").inputValue()));
    chosen.push(release);
    await expect.poll(() => wayback.ok.get(release) || 0, { timeout: 30_000, message: `Wayback release ${release} tiles` }).toBeGreaterThan(0);
  }
  expect(new Set(chosen).size).toBeGreaterThanOrEqual(3);

  // Dropdown date works too.
  const select = page.getByTestId("wayback-date-select");
  const options = await select.locator("option").evaluateAll((els) => els.map((e) => e.value));
  const target = Number(options[Math.floor(options.length / 2)]);
  await select.selectOption(String(target));
  await expect.poll(() => wayback.ok.get(target) || 0, { timeout: 30_000 }).toBeGreaterThan(0);

  // Same map instance, no navigation, no failed Wayback requests, no NASA requests.
  expect(await page.evaluate(() => window.__waybackCanvas === document.querySelector("canvas.maplibregl-canvas"))).toBe(true);
  expect(wayback.bad).toEqual([]);
  expect(wayback.nasa).toEqual([]);

  // Switching back to Esri satellite keeps the map alive.
  await satellite.click();
  await expect(satellite).toHaveAttribute("aria-pressed", "true");
  await expect(panel.getByTestId("wayback-selector")).toHaveCount(0);
});

test("/geospatial-map: history tab offers Sentinel + Google Earth link, no NASA option", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await allowFreeGisAccess(page);
  await page.goto("/geospatial-map", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("navigation", { name: "জিআইএস মানচিত্র সাইডবার" })).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "ঐতিহাসিক স্যাটেলাইট" }).click();
  const panel = page.locator("#atlas-map-workspace-panel");
  await expect(panel).toBeVisible();
  await expect(panel.getByText(/NASA|MODIS/i)).toHaveCount(0);
  const sentinel = panel.getByRole("button", { name: /Sentinel-(?:2|২) · (?:2016|২০১৬)/ });
  await sentinel.click();
  await expect(sentinel).toHaveAttribute("aria-pressed", "true");
  const earthLink = panel.getByRole("link", { name: "Google Earth historical imagery খুলুন" });
  await expect(earthLink).toHaveAttribute("href", "https://earth.google.com/web/");
  await panel.getByTestId("history-open-wayback").click();
  await expect(panel.getByTestId("basemap-wayback")).toHaveAttribute("aria-pressed", "true");
  await expect(panel.getByTestId("wayback-selector")).toBeVisible();
});

test("/plot-profile: Wayback basemap on the Leaflet PlotMap loads real tiles per selected date", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 1000 });
  const wayback = trackWayback(page);
  await page.route("**/api/services/access?**", (route) => json(route, { serviceId: "dlrms-khatian", allowed: true, requiresLogin: false, enabled: true, paid: false, priceBdt: 0 }));
  await page.route("**/api/land-records/divisions**", (route) => json(route, [{ ID: 1, NAME: "ঢাকা", NAME_EN: "Dhaka", BBS_CODE: "30", ROW_STATUS: 1 }]));
  await page.route("**/api/land-records/districts**", (route) => json(route, [{ ID: 2, NAME: "নারায়ণগঞ্জ", NAME_EN: "NARAYANGANJ", BBS_CODE: "67", DIVISION_BBS_CODE: "30", ROW_STATUS: 1 }]));
  await page.route("**/api/land-records/upazilas**", (route) => json(route, [{ ID: 3, NAME: "সোনারগাঁ", NAME_EN: "SONARGAON", BBS_CODE: "04", DISTRICT_BBS_CODE: "67", ROW_STATUS: 1 }]));
  await page.route("**/api/land-records/surveys**", (route) => json(route, [{ SURVEY_ID: 2, LOCAL_NAME: "আর এস", SURVEY_ORDER: 2 }]));
  await page.route("**/api/land-records/mouzas**", (route) => json(route, [{ ID: 96168, MOUZA_ID: 32715, MOUZA_NAME: "সম্ভুপুরা", JL_NUMBER: "285", DISTRICT_NAME: "নারায়ণগঞ্জ", UPAZILA_NAME: "সোনারগাঁ", SURVEY_ID: 2, SURVEY_NAME: "আর এস", SURVEY_NAME_EN: "RS" }]));
  await page.route("**/api/land-records/khatians?**", (route) => json(route, { items: [], page: 1, pageSize: 20, total: 0, hasNextPage: false }));
  await page.route("**/api/rajuk/query?**", (route) => json(route, { features: [{
    plotId: "6{29A2C341-1954-4A4D-954F-4ADDDF02FCF3}",
    attributes: { objectid: 1, plot_no: 450, rs_plot_no: "RS-450", address_search: "450, Shambhupura -JL 285, Sonargaon Upazila", Shape__Area: 1409.4, _layer_source: "rs", plot_kind: "rs", area_acre: 0.032355 },
    geometry: { rings: [[[90.6201, 23.6301], [90.6206, 23.6301], [90.6206, 23.6298], [90.6201, 23.6301]]] },
  }], count: 1 }));
  await page.route("**/api/rajuk/tile/**", (route) => route.fulfill({ status: 204, body: "" }));

  await page.goto("/plot-profile?division=30&district=67&upazila=04&survey=2&mouza=96168&dag=%E0%A7%AA%E0%A7%AB%E0%A7%A6");
  await expect(page.locator("#plot-profile-rajuk")).toBeVisible({ timeout: 30_000 });
  const button = page.getByTestId("plot-basemap-wayback");
  await expect(button).toBeVisible();
  await expect(button).toContainText("ঐতিহাসিক (Wayback)");
  await expect(page.getByText(/NASA|MODIS/i)).toHaveCount(0);
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "true");

  const selector = page.getByTestId("wayback-selector");
  await expect(selector).toBeVisible();
  await expect.poll(() => wayback.configOk, { timeout: 20_000 }).toBe(true);
  const select = page.getByTestId("wayback-date-select");
  const releases = [];
  for (const id of ["2014", "2018", "2022", "latest"]) {
    const chip = selector.getByTestId(`wayback-chip-${id}`);
    await chip.click();
    await expect(chip).toHaveAttribute("aria-pressed", "true");
    const release = Number(await select.inputValue());
    releases.push(release);
    await expect.poll(() => wayback.ok.get(release) || 0, { timeout: 30_000, message: `Wayback release ${release} tiles` }).toBeGreaterThan(0);
  }
  expect(new Set(releases).size).toBeGreaterThanOrEqual(3);
  expect(wayback.bad).toEqual([]);
  expect(wayback.nasa).toEqual([]);
  // Same Leaflet container survives every date change.
  await expect(page.locator(".leaflet-container")).toHaveCount(1);
});
