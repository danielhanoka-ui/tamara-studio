import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { freshVisitor } from "./answered-consent";
import { gotoReady, interceptWhatsApp, nextWhatsAppUrl } from "./inquiry-helpers";

// These specs are about the banner itself, so they start as a visitor who has not answered it.
test.use({ storageState: freshVisitor });

/** T009 and T111: consent gating, banner accessibility, robots.txt, sitemap.xml, default share image. */

const ANALYTICS_HOST = /google-analytics\.com|analytics\.google\.com|googletagmanager\.com/;

function watchAnalytics(page: Page) {
  const hits: string[] = [];
  page.on("request", (r) => {
    if (ANALYTICS_HOST.test(r.url())) hits.push(r.url());
  });
  return hits;
}

const banner = (page: Page) => page.getByRole("region", { name: "פרטיות ומדידה" });

test("nothing is requested from Google before a choice, and nothing after 'only what is needed'", async ({ page }) => {
  const hits = watchAnalytics(page);
  await page.goto("/");
  await expect(banner(page)).toBeVisible();
  await page.waitForLoadState("networkidle");
  expect(hits).toEqual([]);

  await page.getByRole("button", { name: "רק מה שנחוץ" }).click();
  await expect(banner(page)).toBeHidden();
  await page.reload();
  await page.waitForLoadState("networkidle");
  await expect(banner(page)).toBeHidden(); // the choice is remembered on the device
  await page.goto("/faq");
  await page.waitForLoadState("networkidle");
  expect(hits).toEqual([]);
  expect(await page.evaluate(() => typeof (window as unknown as { gtag?: unknown }).gtag)).toBe("undefined");
});

test("funnel clicks send nothing before a choice, or after 'only what is needed'", async ({ page }) => {
  const hits = watchAnalytics(page);
  // A stand-in gtag and data layer, as if a tag were present: any event call would land in __calls.
  await page.addInitScript(() => {
    const w = window as unknown as { __calls: unknown[]; dataLayer: unknown[]; gtag: (...a: unknown[]) => void };
    w.__calls = [];
    w.dataLayer = [];
    w.gtag = (...a: unknown[]) => w.__calls.push(a);
  });
  const wa = await interceptWhatsApp(page);
  const calls = () => page.evaluate(() => [...(window as unknown as { __calls: unknown[] }).__calls, ...(window as unknown as { dataLayer: unknown[] }).dataLayer]);

  for (const [choice, slug, name] of [
    [null, "round-epoxy-tray", "מגש אפוקסי עגול"],
    ["רק מה שנחוץ", "epoxy-coasters-set", "סט תחתיות אפוקסי"],
  ] as const) {
    await gotoReady(page, `/p/${slug}`); // view_item
    if (choice) await page.getByRole("button", { name: choice }).click();
    await page.getByRole("radiogroup", { name: /^גוון/ }).getByRole("radio", { name: "כחול ים" }).click(); // select_option
    await page.getByRole("button", { name: `לשמור ברשימה: ${name}` }).click(); // add_to_list
    await page.getByRole("button", { name: "לשאול את תמרה בוואטסאפ" }).click(); // whatsapp_click
    await nextWhatsAppUrl(wa, choice ? 2 : 1);
    await page.waitForLoadState("networkidle");
    expect(await calls()).toEqual([]);
  }
  expect(hits).toEqual([]);
});

test("accepting without a configured measurement ID loads nothing (the loader decision is unit-tested)", async ({ page }) => {
  const hits = watchAnalytics(page);
  await page.goto("/");
  await page.getByRole("button", { name: "מאשרים מדידה" }).click();
  await expect(banner(page)).toBeHidden();
  const stored = await page.evaluate(() => window.localStorage.getItem("tamara.consent.v1"));
  expect(JSON.parse(stored!)).toMatchObject({ v: 1, choice: "analytics" });
  await page.goto("/faq");
  await page.waitForLoadState("networkidle");
  expect(hits).toEqual([]);
});

test("the banner has the exact wording, equal buttons, no axe violations and is not a focus trap", async ({ page }) => {
  await page.goto("/");
  const region = banner(page);
  await expect(region).toBeVisible();
  await expect(region).toContainText("מודדים כדי להשתפר. האתר שומר במכשיר רק מה שנחוץ לפעולתו. באישורכם נמדוד גם אילו עמודים נצפים, בלי לזהות אתכם.");
  await expect(region.getByRole("link", { name: "מדיניות פרטיות" })).toHaveAttribute("href", "/privacy");

  const a = await region.getByRole("button", { name: "רק מה שנחוץ" }).boundingBox();
  const b = await region.getByRole("button", { name: "מאשרים מדידה" }).boundingBox();
  expect(a && b).toBeTruthy();
  expect(Math.abs(a!.width - b!.width)).toBeLessThan(1);
  expect(Math.abs(a!.height - b!.height)).toBeLessThan(1);
  expect(a!.height).toBeGreaterThanOrEqual(48);

  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.map((v) => v.id)).toEqual([]);

  // Not a trap: tabbing eventually leaves the banner and reaches the rest of the page.
  let leftBanner = false;
  for (let i = 0; i < 40 && !leftBanner; i++) {
    await page.keyboard.press("Tab");
    leftBanner = await page.evaluate(() => !document.activeElement?.closest('[aria-label="פרטיות ומדידה"]'));
  }
  expect(leftBanner).toBe(true);
});

test("robots.txt and sitemap.xml", async ({ request }) => {
  // SITE_INDEXING=on here (playwright.config.ts): the launched site, crawlable apart from the private areas.
  const robotsRes = await request.get("/robots.txt");
  expect(robotsRes.headers()["x-robots-tag"]).toBeUndefined();
  const robots = await robotsRes.text();
  expect(robots).toContain("Allow: /");
  for (const path of ["/admin", "/api", "/dev", "/i/", "/o/", "/list"]) expect(robots).toContain(`Disallow: ${path}`);
  expect(robots).toMatch(/Sitemap: .*\/sitemap\.xml/);

  const res = await request.get("/sitemap.xml");
  expect(res.status()).toBe(200);
  const xml = await res.text();
  expect(xml).toContain("/shop</loc>");
  expect(xml).toContain("/c/judaica</loc>");
  expect(xml).toContain("/p/round-epoxy-tray</loc>");
  for (const bad of ["draft-bowl", "/terms", "/privacy", "/returns", "/accessibility", "/i/", "/o/", "/admin", "/dev"]) {
    expect(xml, bad).not.toContain(bad);
  }
});

test("default share image is a 1200x630 PNG", async ({ request }) => {
  const res = await request.get("/og/default.png");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toBe("image/png");
  const body = await res.body();
  expect(body.readUInt32BE(16)).toBe(1200);
  expect(body.readUInt32BE(20)).toBe(630);
  expect(body.length).toBeLessThan(300_000);
});
