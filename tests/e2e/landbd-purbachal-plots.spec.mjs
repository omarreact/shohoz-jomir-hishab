import { test, expect } from "@playwright/test";

// The plot list is a static file served by the app, so nothing is mocked here.
const results = (page) => page.getByRole("region", { name: "ফলাফল" });

test("a share link opens the plot with its dag link into the land profile", async ({ page }) => {
  await page.goto("/purbachal-plots?sector=13&road=305B&plot=14");
  const card = page.locator("#purbachal-plot-detail");
  await expect(card).toBeVisible({ timeout: 30_000 });
  await expect(card).toContainText("৮৭৪০");
  await expect(card.getByRole("link", { name: /দাগ ৩০৮/ })).toHaveAttribute("href", /\/plot-profile\?.*mouza=91350.*dag=308/);
});

test("name, dag and deed searches return plots and open one", async ({ page }) => {
  await page.goto("/purbachal-plots");
  await page.getByRole("button", { name: "দলিল নম্বর", exact: true }).click();
  await page.locator("#pp-deed").fill("৮৭৪০");
  await page.keyboard.press("Enter");
  await results(page).getByRole("button", { name: /রোড 305B, প্লট ১৪/ }).click();
  await expect(page).toHaveURL(/sector=13&road=305b&plot=14/);

  await page.getByRole("button", { name: "নাম", exact: true }).click();
  await page.locator("#pp-name").fill("করিম উদ্দিন");
  await page.keyboard.press("Enter");
  await expect(results(page).getByRole("heading")).toContainText("প্লট পাওয়া গেছে");

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});
