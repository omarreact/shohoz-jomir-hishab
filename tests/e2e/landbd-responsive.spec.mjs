import { test, expect } from "@playwright/test";

const baseURL = process.env.QA_BASE_URL || "http://127.0.0.1:3000";
test.use({
  baseURL,
  launchOptions: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? {
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
    args: ["--no-sandbox", "--disable-dev-shm-usage", "--no-proxy-server", "--proxy-bypass-list=<-loopback>", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"],
  } : undefined,
});

async function goto(page, path) {
  const response = await page.goto(path, { waitUntil: "domcontentloaded", timeout: 30_000 });
  if (!response) {
    throw new Error("Browser navigation returned no HTTP response for " + path + "; current URL: " + page.url());
  }
  if (response.status() >= 500) {
    throw new Error("Browser navigation returned HTTP " + response.status() + " for " + path);
  }
  await page.waitForTimeout(250);
}

async function allowFreeGisAccess(page) {
  await page.route("**/api/services/access?serviceId=geospatial-map", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        serviceId: "geospatial-map",
        allowed: true,
        requiresLogin: false,
        enabled: true,
        paid: false,
        priceBdt: 0,
      }),
    });
  });
  await page.route("**/api/payment/pinpay/methods", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ methods: [] }),
    });
  });
  await page.route("**/api/rajuk/query?*", async (route) => {
    const url = new URL(route.request().url());
    if (url.searchParams.get("action") === "extent") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ features: [] }),
      });
      return;
    }
    await route.continue();
  });
}

async function waitForGis(page) {
  await expect(page.locator('[aria-label="বাংলাদেশের জিআইএস মানচিত্র · আরএস এমএস ও স্যাটেলাইট"]')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("navigation", { name: "জিআইএস মানচিত্র সাইডবার" })).toBeVisible();
  await expect(page.getByText("GIS মানচিত্র তৈরি হচ্ছে…")).toBeHidden({ timeout: 20_000 });
}

test.describe("LandBD responsive navigation", () => {
  test("mobile home opens services directly without a hamburger or detail panel", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await goto(page, "/");
    await expect(page.getByRole("navigation", { name: "প্রধান নেভিগেশন" })).toBeHidden();
    await expect(page.getByRole("button", { name: "মোবাইল মেনু খুলুন" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: /^(?:LandBD|ল্যান্ডবিডি) হোম$/ })).toBeVisible();
    await expect(page.getByRole("heading", { name: "আপনার জমির কাজ, সহজে" })).toBeVisible();

    const search = page.locator("#landbd-mobile-service-search");
    await expect(search).toBeVisible();
    const launcher = page.locator('section[aria-labelledby="landbd-mobile-services-title"]');
    await expect(launcher.locator('a[href="/dlrms-khatian"]').first()).toBeVisible();
    await search.fill("ফরায়েজ");
    await expect(launcher.locator('a[href="/faraez"]')).toBeVisible();
    await expect(launcher.locator('a[href="/dlrms-khatian"]')).toHaveCount(0);
    await expect(page.locator("#mobile-service-selector")).toHaveCount(0);
  });

  test("the compact header remains active on tablet and narrow desktop", async ({ page }) => {
    for (const viewport of [
      { width: 768, height: 1024 },
      { width: 1024, height: 768 },
    ]) {
      await page.setViewportSize(viewport);
      await goto(page, "/");
      await expect(page.getByRole("navigation", { name: "প্রধান নেভিগেশন" })).toBeHidden();
      await expect(page.getByRole("link", { name: /^(?:LandBD|ল্যান্ডবিডি) হোম$/ })).toBeVisible();
      await expect(page.getByRole("button", { name: "মোবাইল মেনু খুলুন" })).toHaveCount(0);
    }
  });

  test("wide desktop keeps the top navbar and 18px-or-larger dropdown text", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await goto(page, "/");

    const nav = page.getByRole("navigation", { name: "প্রধান নেভিগেশন" });
    await expect(nav).toBeVisible();
    await expect(page.getByRole("link", { name: /^(?:LandBD|ল্যান্ডবিডি) হোম$/ })).toBeHidden();

    const groupButton = nav.locator('button[aria-haspopup="menu"]').first();
    await expect(groupButton).toBeVisible();
    expect(await groupButton.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(18);
    await groupButton.hover();
    await expect(groupButton).toHaveAttribute("aria-expanded", "true");
  });
});

test.describe("LandBD map-first geospatial workspace", () => {
  test("all target viewports open as an unobstructed map with collapsed tools", async ({ page }) => {
    const viewports = [
      { width: 1920, height: 1080 },
      { width: 1440, height: 900 },
      { width: 1024, height: 768 },
      { width: 768, height: 1024 },
      { width: 390, height: 844 },
      { width: 360, height: 800 },
    ];

    await allowFreeGisAccess(page);
    for (const viewport of viewports) {
      await page.setViewportSize(viewport);
      await goto(page, "/geospatial-map");
      await waitForGis(page);

      const panel = page.locator("#atlas-map-workspace-panel");
      await expect(panel).toBeHidden();
      await expect(page.getByRole("dialog", { name: "লোকেশন অনুমতি" })).toHaveCount(0);
      await expect(page.getByText("পরিমাপ ও জরিপ টুলস")).toHaveCount(0);
      await expect(page.getByText("মানচিত্রে ট্যাপ করে বিন্দু বসান")).toHaveCount(0);

      const map = page.locator('[aria-label="বাংলাদেশের জিআইএস মানচিত্র · আরএস এমএস ও স্যাটেলাইট"]');
      const box = await map.boundingBox();
      expect(box).not.toBeNull();
      expect(box?.width ?? 0).toBeGreaterThan(viewport.width * 0.95);
      expect(box?.height ?? 0).toBeGreaterThan(viewport.height * 0.95);
    }
  });

  test("icon rail keeps exactly one panel active and supports close and Escape", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await allowFreeGisAccess(page);
    await goto(page, "/geospatial-map");
    await waitForGis(page);

    const panel = page.locator("#atlas-map-workspace-panel");
    const tools = [
      ["দাগ ও মৌজা খুঁজুন", "দাগ ও মৌজা অনুসন্ধান"],
      ["লেয়ার", "লেয়ার নিয়ন্ত্রণ"],
      ["বেসম্যাপ", "বেসম্যাপ"],
      ["ঐতিহাসিক স্যাটেলাইট", "ঐতিহাসিক স্যাটেলাইট"],
      ["লেজেন্ড", "লেজেন্ড"],
      ["মানচিত্র সেটিংস", "মানচিত্র সেটিংস"],
    ];

    const sidebar = page.getByRole("navigation", { name: "জিআইএস মানচিত্র সাইডবার" });
    for (const [buttonName, panelName] of tools) {
      const button = sidebar.getByRole("button", { name: buttonName, exact: true });
      await button.click();
      await expect(panel).toBeVisible();
      await expect(panel).toHaveAttribute("aria-label", panelName);
      await expect(button).toHaveAttribute("aria-expanded", "true");
    }

    await expect(panel.getByRole("button", { name: "স্থানাঙ্ক কপি", exact: true })).toBeVisible();
    await expect(panel.getByRole("button", { name: "PNG সংরক্ষণ", exact: true })).toBeVisible();
    await expect(panel.getByRole("button", { name: "প্রিন্ট", exact: true })).toBeVisible();

    const settings = sidebar.getByRole("button", { name: "মানচিত্র সেটিংস", exact: true });
    await settings.click();
    await expect(panel).toBeHidden();

    const history = sidebar.getByRole("button", { name: "ঐতিহাসিক স্যাটেলাইট", exact: true });
    await history.click();
    await expect(panel).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
    await expect(history).toBeFocused();
  });

  test("mobile sidebar panel remains reachable and dismissible", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await allowFreeGisAccess(page);
    await goto(page, "/geospatial-map");
    await waitForGis(page);

    const search = page.getByRole("button", { name: "দাগ ও মৌজা খুঁজুন" });
    await search.click();
    const panel = page.locator("#atlas-map-workspace-panel");
    await expect(panel).toBeVisible();

    const panelBox = await panel.boundingBox();
    expect(panelBox).not.toBeNull();
    expect(panelBox?.x ?? -1).toBeGreaterThanOrEqual(0);
    expect((panelBox?.x ?? 0) + (panelBox?.width ?? 0)).toBeLessThanOrEqual(361);

    await panel.getByRole("button", { name: "প্যানেল বন্ধ" }).click();
    await expect(panel).toBeHidden();
  });

  test("location runs only after explicit sidebar activation", async ({ page, context }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    await context.grantPermissions(["geolocation"]);
    await context.setGeolocation({ latitude: 23.81, longitude: 90.41, accuracy: 15 });
    await allowFreeGisAccess(page);
    await goto(page, "/geospatial-map");
    await waitForGis(page);

    await expect(page.locator('[aria-label="বর্তমান অবস্থান"]')).toHaveCount(0);
    await page.getByRole("button", { name: "আমার অবস্থান" }).click();
    await expect(page.locator('[aria-label="বর্তমান অবস্থান"]')).toBeVisible({ timeout: 10_000 });
    await expect(page.locator("#atlas-map-workspace-panel")).toBeHidden();
  });

  test("historical imagery is explicit about NASA MODIS versus Google Earth", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await allowFreeGisAccess(page);
    await goto(page, "/geospatial-map");
    await waitForGis(page);

    await page.getByRole("button", { name: "ঐতিহাসিক স্যাটেলাইট" }).click();
    const panel = page.locator("#atlas-map-workspace-panel");
    await expect(panel).toBeVisible();

    const sentinel = panel.getByRole("button", { name: /Sentinel-(?:2|২) · (?:2016|২০১৬)/ });
    const modis2003 = panel.getByRole("button", { name: /NASA MODIS · 2003|NASA MODIS · ২০০৩/ });
    const modis2025 = panel.getByRole("button", { name: /NASA MODIS · 2025|NASA MODIS · ২০২৫/ });
    await expect(sentinel).toBeVisible();
    await expect(modis2003).toBeVisible();
    await expect(modis2025).toBeVisible();
    await sentinel.click();
    await expect(sentinel).toHaveAttribute("aria-pressed", "true");
    await modis2003.click();
    await expect(modis2003).toHaveAttribute("aria-pressed", "true");
    await expect(sentinel).toHaveAttribute("aria-pressed", "false");

    const earthLink = panel.getByRole("link", { name: "Google Earth historical imagery খুলুন" });
    await expect(earthLink).toHaveAttribute("href", "https://earth.google.com/web/");
    await expect(earthLink).toHaveAttribute("target", "_blank");

    await modis2025.click();
    await expect(modis2025).toHaveAttribute("aria-pressed", "true");
    await expect(modis2003).toHaveAttribute("aria-pressed", "false");
  });

  test("dag clicks replace a single popup without opening the sidebar", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await allowFreeGisAccess(page);

    let identifyCount = 0;
    const features = [
      {
        plotId: "rs-101",
        attributes: {
          _layer_source: "rs",
          rs_plot_no: "101",
          plot_no: 101,
          rs_jl_no: "34",
          rs_mouza_name: "টেস্ট মৌজা",
          upazila_ps: "রূপগঞ্জ",
          m_district: "নারায়ণগঞ্জ",
        },
        geometry: {
          rings: [[[90.40, 23.80], [90.41, 23.80], [90.41, 23.81], [90.40, 23.81], [90.40, 23.80]]],
        },
      },
      {
        plotId: "ms-202",
        attributes: {
          _layer_source: "ms",
          ms_plot_no: "202",
          plot_no: 202,
          jl_no: "35",
          mauza: "অন্য মৌজা",
          thana_upazila: "রূপগঞ্জ",
          m_district: "নারায়ণগঞ্জ",
        },
        geometry: {
          rings: [[[90.42, 23.82], [90.43, 23.82], [90.43, 23.83], [90.42, 23.83], [90.42, 23.82]]],
        },
      },
    ];

    await page.route("**/api/rajuk/query?*", async (route) => {
      const url = new URL(route.request().url());
      if (url.searchParams.get("action") !== "identify") {
        await route.fallback();
        return;
      }
      const feature = identifyCount < features.length ? features[identifyCount] : null;
      identifyCount += 1;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ features: feature ? [feature] : [] }),
      });
    });

    await goto(page, "/geospatial-map");
    await waitForGis(page);
    const panel = page.locator("#atlas-map-workspace-panel");
    const canvas = page.locator(".maplibregl-canvas");
    await expect(canvas).toBeVisible();

    await canvas.click({ position: { x: 1120, y: 260 } });
    const popup = page.locator(".landbd-dag-popup");
    await expect(popup).toHaveCount(1);
    await expect(popup).toContainText("RS দাগ ১০১");
    await expect(popup).toContainText("তথ্য পাওয়া যায়নি");
    await expect(panel).toBeHidden();

    await canvas.click({ position: { x: 820, y: 690 } });
    await expect(popup).toHaveCount(1);
    await expect(popup).toContainText("MS দাগ ২০২");
    await expect(popup).not.toContainText("RS দাগ ১০১");
    await expect(panel).toBeHidden();

    await canvas.click({ position: { x: 1320, y: 760 } });
    await expect(popup).toHaveCount(0);
    await expect(panel).toBeHidden();
  });
});
