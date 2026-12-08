import { test, expect } from "@playwright/test";

const baseURL = process.env.QA_BASE_URL || "http://127.0.0.1:3000";

test.use({
  baseURL,
  launchOptions: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? {
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
    args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
  } : undefined,
});

const json = (route, body, status = 200) => route.fulfill({ status, contentType: "application/json; charset=utf-8", body: JSON.stringify(body) });

/**
 * Fixtures copy the shape and values of a real pair verified on 2026-11-28:
 * DLRMS RS সম্ভুপুরা JL 285 (Sonargaon) khatian 132 ↔ RAJUK RS plot 450 "Shambhupura -JL 285".
 * Network is stubbed so the test is deterministic offline.
 */
async function mockPlotProfile(page, { rajukFeatures, khatianItems }) {
  await page.route("**/api/services/access?**", (route) => json(route, { serviceId: "dlrms-khatian", allowed: true, requiresLogin: false, enabled: true, paid: false, priceBdt: 0 }));
  await page.route("**/api/land-records/divisions**", (route) => json(route, [{ ID: 1, NAME: "ঢাকা", NAME_EN: "Dhaka", BBS_CODE: "30", ROW_STATUS: 1 }]));
  await page.route("**/api/land-records/districts**", (route) => json(route, [{ ID: 2, NAME: "নারায়ণগঞ্জ", NAME_EN: "NARAYANGANJ", BBS_CODE: "67", DIVISION_BBS_CODE: "30", ROW_STATUS: 1 }]));
  await page.route("**/api/land-records/upazilas**", (route) => json(route, [{ ID: 3, NAME: "সোনারগাঁ", NAME_EN: "SONARGAON", BBS_CODE: "04", DISTRICT_BBS_CODE: "67", ROW_STATUS: 1 }]));
  await page.route("**/api/land-records/surveys**", (route) => json(route, [{ SURVEY_ID: 2, LOCAL_NAME: "আর এস", SURVEY_ORDER: 2 }]));
  await page.route("**/api/land-records/mouzas**", (route) => json(route, [{ ID: 96168, MOUZA_ID: 32715, MOUZA_NAME: "সম্ভুপুরা", JL_NUMBER: "285", DISTRICT_NAME: "নারায়ণগঞ্জ", UPAZILA_NAME: "সোনারগাঁ", SURVEY_ID: 2, SURVEY_NAME: "আর এস", SURVEY_NAME_EN: "RS" }]));
  await page.route("**/api/land-records/khatians?**", (route) => json(route, { items: khatianItems, page: 1, pageSize: 20, total: khatianItems.length, hasNextPage: false }));
  await page.route("**/api/land-records/full-khatian/**", (route) => json(route, {
    base: { ID: 7314500, KHATIAN_NO: "132", OWNERS: "সাহেব আলী ঢালী", DAGS: "798,450", GUARDIANS: "", JL_NUMBER_ID: 96168, MOUZA_ID: 32715, IS_LOCKED: 0, DIVISION_NAME: "ঢাকা", DISTRICT_NAME: "নারায়ণগঞ্জ", UPAZILA_NAME: "সোনারগাঁ", JL_NUMBER: "285", MOUZA_NAME: "সম্ভুপুরা", SURVEY_NAME: "", TOTAL_LAND: "1.82" },
    owners: [{ occurrence: 1, name: "সাহেব আলী ঢালী", source: "DLRMS_PUBLIC" }],
    dags: [{ dagNo: "798", source: "DLRMS_PUBLIC" }, { dagNo: "450", source: "DLRMS_PUBLIC" }],
    halSabek: [], evidence: [], warnings: [], generatedAt: "2026-11-28T12:00:00.000Z",
  }));
  await page.route("**/api/rajuk/query?**", (route) => json(route, { features: rajukFeatures, count: rajukFeatures.length }));
  await page.route("**/api/rajuk/tile/**", (route) => route.fulfill({ status: 204, body: "" }));
}

const shambhupura450 = {
  plotId: "6{29A2C341-1954-4A4D-954F-4ADDDF02FCF3}",
  attributes: { objectid: 1, p_guid: "6{29A2C341-1954-4A4D-954F-4ADDDF02FCF3}", plot_no: 450, rs_plot_no: "RS-450", address_search: "450, Shambhupura -JL 285, Sonargaon Upazila", Shape__Area: 1409.4, Shape__Length: 209.7, _layer_source: "rs", plot_kind: "rs", area_acre: 0.032355 },
  geometry: { rings: [[[90.6201, 23.6301], [90.6206, 23.6301], [90.6206, 23.6298], [90.6201, 23.6301]]] },
};
const khatian132 = [{ ID: 7314500, KHATIAN_NO: "132", OWNERS: "সাহেব আলী ঢালী,...", DAGS: "", GUARDIANS: "", JL_NUMBER_ID: 96168, MOUZA_ID: 0, TOTAL_LAND: "" }];
const deepLink = "/plot-profile?division=30&district=67&upazila=04&survey=2&mouza=96168&dag=৪৫০";

for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 1000 }]) {
  test(`plot profile joins DLRMS + RAJUK at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await mockPlotProfile(page, { rajukFeatures: [shambhupura450], khatianItems: khatian132 });
    await page.goto(deepLink);
    await expect(page.getByRole("heading", { level: 1, name: "জমির প্রোফাইল" })).toBeVisible();
    const rajuk = page.locator("#plot-profile-rajuk");
    const dlrms = page.locator("#plot-profile-dlrms-7314500");
    await expect(rajuk).toBeVisible({ timeout: 30000 });
    await expect(dlrms).toBeVisible();
    await expect(page.locator('[data-status-chip="matched"]').first()).toContainText("মিলেছে");
    await expect(rajuk.locator('[data-source-badge="RAJUK"]')).toBeVisible();
    await expect(dlrms.locator('[data-source-badge="DLRMS"]')).toBeVisible();
    await expect(dlrms).toContainText("সাহেব আলী ঢালী");
    await expect(page).toHaveURL(/dag=450/);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    const [a, b] = [await rajuk.boundingBox(), await dlrms.boundingBox()];
    if (viewport.width >= 1024) expect(Math.abs(a.y - b.y)).toBeLessThan(4); // split view
    else expect(b.y).toBeGreaterThan(a.y + a.height - 1); // stacked
  });
}

test("plot profile shows আংশিক and পাওয়া যায়নি states honestly", async ({ page }) => {
  await mockPlotProfile(page, {
    rajukFeatures: [{ ...shambhupura450, attributes: { ...shambhupura450.attributes, address_search: "450, Baidyer Bazar -JL 285, Sonargaon Upazila" } }],
    khatianItems: [],
  });
  await page.goto(deepLink);
  await expect(page.locator("#plot-profile-rajuk [data-status-chip=partial]")).toBeVisible({ timeout: 30000 });
  await expect(page.locator("#plot-profile-dlrms [data-status-chip=not_found]")).toBeVisible();
  await expect(page.locator('[data-status-chip="partial"]').first()).toBeVisible();
});
