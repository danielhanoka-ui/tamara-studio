import { expect, test } from "@playwright/test";

const routes = ["/terms", "/returns", "/privacy", "/accessibility", "/faq", "/care", "/delivery"];
const legalRoutes = ["/terms", "/returns", "/privacy", "/accessibility"];
const DRAFT_NOTICE = "טיוטה. הנוסח ממתין לאישור עורך דין ואינו מחייב.";

for (const route of routes) {
  test(`${route} returns 200 and has exactly one h1`, async ({ page }) => {
    const response = await page.goto(route);
    expect(response?.status()).toBe(200);
    await expect(page.locator("h1")).toHaveCount(1);
  });
}

for (const route of legalRoutes) {
  test(`${route} shows the draft notice`, async ({ page }) => {
    await page.goto(route);
    await expect(page.getByRole("note")).toContainText(DRAFT_NOTICE);
  });
}

test("/terms states that the site is not a shop with a till", async ({ page }) => {
  await page.goto("/terms");
  await expect(page.locator("main")).toContainText("האתר אינו חנות עם קופה");
});

test("unfilled placeholders stay marked, and the description says draft, until settings fill and approve them", async ({ page }) => {
  await page.goto("/terms");
  await expect(page.locator("main mark").filter({ hasText: "[שם העוסק המלא]" })).toHaveCount(1);
  await expect(page.locator("main")).toContainText("עלות המשלוח: [עלות משלוח]. זמן אספקה משוער: [ימי אספקה], מיום המסירה לשילוח.");
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", "התקנון ותנאי השימוש באתר. טיוטה, ממתינה לאישור עורך דין.");
  await page.goto("/delivery");
  await expect(page.locator("main mark").filter({ hasText: "[ימי אספקה]" })).toHaveCount(1);
});
