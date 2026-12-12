import { test, expect } from "@playwright/test";

const baseURL = process.env.QA_BASE_URL || "http://127.0.0.1:3000";

test.use({
  baseURL,
  launchOptions: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
    ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH }
    : undefined,
});

async function allowPublicService(page) {
  await page.route("**/api/services/access?*", async (route) => {
    const url = new URL(route.request().url());
    const serviceId = url.searchParams.get("serviceId") || "unknown";
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        serviceId,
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
}

async function gotoTool(page, path) {
  await allowPublicService(page);
  await page.goto(path, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(200);
}

test.describe("LandBD calculator common-flow QA", () => {
  test("khatiyan quick calculator accepts Bangla digits and produces a non-zero result", async ({ page }) => {
    await gotoTool(page, "/khatiyan");

    await page.getByRole("tab", { name: /দ্রুত/ }).click();
    const land = page.getByPlaceholder("উদাহরণ: ৫০");
    await land.fill("৫০");
    await expect(land).toHaveValue("৫০");

    const addAna = page.getByRole("button", { name: "আনা বাড়ান" });
    for (let index = 0; index < 8; index += 1) {
      await addAna.click();
    }
    await expect(page.getByRole("status", { name: "আনা এর পরিমাণ" })).toHaveText("৮");

    await page.getByRole("button", { name: /ফলাফল দেখুন/ }).click();

    await expect(page.getByText("আপনার প্রাপ্ত জমি")).toBeVisible();
    await expect(page.locator("h2").filter({ hasText: /শতাংশ/ })).toContainText(/[১-৯]/);
  });

  test("faraez calculator completes a common spouse-only distribution flow", async ({ page }) => {
    await gotoTool(page, "/faraez");

    await page.getByRole("button", { name: "স্ত্রী একজন যোগ করুন" }).click();
    await page.getByPlaceholder("যেমন: ১০০", { exact: true }).fill("100");
    await page.getByRole("button", { name: /সম্পত্তি বন্টন করুন/ }).click();

    await expect(page.getByText("বিস্তারিত বন্টন ফলাফল")).toBeVisible();
    await expect(page.getByText("সম্পত্তি বন্টন (ফারায়েজ) বিবরণী")).toBeVisible();
  });

  test("land measurement rectangle flow calculates from feet inputs", async ({ page }) => {
    await gotoTool(page, "/land-measurement");

    // Phase 3 redesign: the shape radio is visually hidden inside its label card,
    // and side inputs are text fields (inputMode=decimal) that also accept Bangla digits.
    await page.locator('label:has(input[type="radio"][value="rect"])').click();
    await expect(page.locator('input[type="radio"][value="rect"]')).toBeChecked();
    await page.getByRole("textbox", { name: "দৈর্ঘ্য ফুট", exact: true }).fill("30");
    await page.getByRole("textbox", { name: "প্রস্থ ফুট", exact: true }).fill("২০");
    await page.getByRole("button", { name: /হিসাব করুন/ }).click();

    await expect(page.getByText("হিসাবের ফলাফল")).toBeVisible();
    // 30 x 20 ft = 600 sq ft = 1.377 shotok, shown in Bangla digits.
    const result = page.locator("#landResultSection");
    await expect(result).toContainText("১.৩৭৭ শতাংশ");
    await expect(result).toContainText("৬০০ বর্গফুট");
  });
});
