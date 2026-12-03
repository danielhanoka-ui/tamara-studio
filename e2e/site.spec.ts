import { expect, test, type Page } from "@playwright/test";
import { tokenFrom, expectNoAxeViolations, gotoReady, interceptWhatsApp, nextWhatsAppUrl, waitForInquiry } from "./inquiry-helpers";

/** Public pages at 360px (T101–T103, T107–T109, T112, T113), against the seeded sample catalog. */

const FIRESTORE = "http://127.0.0.1:8080/v1/projects/demo-tamara/databases/(default)/documents";

/** The seven published sample products of scripts/seed.ts (the eighth, draft-bowl, is a draft). */
const SEEDED_PUBLISHED = ["round-epoxy-tray", "epoxy-coasters-set", "plaster-bud-vase", "shabbat-candlesticks", "home-blessing-plaque", "challah-tray", "ocean-wall-piece"];

type Ld = Record<string, unknown> & { "@type": string };

/** Every JSON-LD object on the page; each block must be valid JSON. */
async function jsonLd(page: Page): Promise<Ld[]> {
  const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
  return blocks.flatMap((b) => {
    const parsed = JSON.parse(b) as Ld | Ld[];
    return Array.isArray(parsed) ? parsed : [parsed];
  });
}

async function noHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

/** Set SITE_SCREENSHOTS to a directory to keep full-page shots for a visual check. */
async function shot(page: Page, name: string) {
  const dir = process.env.SITE_SCREENSHOTS;
  if (!dir) return;
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `${dir}/${name}.png`, fullPage: true });
}

/** The stored inquiry, read straight from the emulator (the owner token bypasses security rules). */
async function storedInquiry(page: Page, token: string) {
  const res = await page.request.get(`${FIRESTORE}/inquiries/${token}`, { headers: { authorization: "Bearer owner" } });
  expect(res.status()).toBe(200);
  const fields = (await res.json()).fields as Record<string, { stringValue?: string; arrayValue?: { values: Array<{ mapValue: { fields: Record<string, { integerValue?: string }> } }> } }>;
  return { status: fields.status?.stringValue, source: fields.source?.stringValue, note: fields.note?.stringValue, targetDate: fields.targetDate?.stringValue, qty: Number(fields.items?.arrayValue?.values[0]?.mapValue.fields.qty?.integerValue) };
}

test.describe("home", () => {
  test("shows the sections in order, with no horizontal scroll and no axe violations", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("עיצוב לבית, ביציקת יד. בגוונים שלך.");
    await expect(page.getByRole("link", { name: "לראות את העבודות" })).toHaveAttribute("href", "/shop");
    const headings = await page.locator("main h2").allTextContents();
    // Buying order (docs/design/00 section 10.2): the sequence before the catalogue, the closing band before the questions.
    expect(headings.map((h) => h.trim())).toEqual(["איך זה עובד", "עיצוב לבית", "יודאיקה", "היי, אני תמרה", "מהשולחן שלי", "מתנות לפי אירוע", "אפשר פשוט לשאול אותי.", "עוד שאלה?"]);
    await expect(page.getByRole("region", { name: "מה חשוב לדעת" })).toContainText("חשבונית מסודרת");
    await expect(page.locator('section[aria-labelledby="featured"] [data-testid="product-card"]')).toHaveCount(4);
    // The phone navigation lives behind the header's menu button (it replaced the bottom bar).
    const menu = page.getByRole("button", { name: "תפריט" });
    await expect(menu).toBeVisible();
    await expect(menu).toHaveAttribute("aria-expanded", "false");
    await noHorizontalScroll(page);
    await expectNoAxeViolations(page);
    await shot(page, "home");

    await page.locator("header[data-hydrated]").waitFor();
    await menu.click();
    await expect(menu).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByRole("navigation", { name: "תפריט" })).toBeVisible();
    await expectNoAxeViolations(page);
    await page.keyboard.press("Escape");
    await expect(menu).toHaveAttribute("aria-expanded", "false");
    await expect(menu).toBeFocused();
  });
});

test.describe("catalog", () => {
  test("lists the published sample products and not the draft", async ({ page }) => {
    const res = await page.goto("/shop");
    expect(res?.status()).toBe(200);
    // Other specs may publish products of their own (e2e/admin.spec.ts does), so this checks the seeded
    // catalog itself: every published sample product is listed exactly once, and the seeded draft is not.
    const cards = page.getByTestId("product-card");
    await expect(cards.first()).toBeVisible();
    const hrefs = await cards.locator("h2 a, h3 a").evaluateAll((links) => links.map((a) => a.getAttribute("href")));
    for (const slug of SEEDED_PUBLISHED) expect(hrefs.filter((h) => h === `/p/${slug}`), slug).toHaveLength(1);
    expect(hrefs).not.toContain("/p/draft-bowl");
    expect(new Set(hrefs).size).toBe(hrefs.length);
    await expect(page.getByRole("link", { name: "מגש אפוקסי עגול" })).toHaveAttribute("href", "/p/round-epoxy-tray");
    await expect(page.getByText("קערה (טיוטה)")).toHaveCount(0);
    await noHorizontalScroll(page);
    await expectNoAxeViolations(page);
    await shot(page, "catalog");
  });

  test("filters by category, colour and readiness through plain links", async ({ page }) => {
    await page.goto("/shop");
    const filters = page.getByRole("navigation", { name: "סינון" });
    await filters.getByRole("link", { name: "יודאיקה" }).click();
    await expect(page).toHaveURL(/\/shop\?cat=judaica$/);
    await expect(page.getByTestId("product-card")).toHaveCount(3);
    await expect(filters.getByRole("link", { name: "יודאיקה" })).toHaveAttribute("aria-current", "true");

    await page.goto("/shop?ready=1");
    await expect(page.getByTestId("product-card")).toHaveCount(3);
    // The unavailable colour on the board is not offered as a filter.
    await expect(filters.getByRole("link", { name: "סגול שזיף" })).toHaveCount(0);
  });

  test("the category page shows only its items, and an empty filter shows the spec wording", async ({ page }) => {
    await page.goto("/c/home-decor");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("עיצוב לבית");
    await expect(page.getByTestId("product-card")).toHaveCount(4);
    await page.getByRole("navigation", { name: "סינון" }).getByRole("link", { name: "גבס" }).click();
    await expect(page).toHaveURL(/\/c\/home-decor\?material=plaster$/);
    await expect(page.getByTestId("product-card")).toHaveCount(1);
    await expectNoAxeViolations(page);

    await page.goto("/c/judaica?material=plaster&ready=1");
    await expect(page.getByText("עוד לא יצקתי משהו כזה. רוצה שננסה?")).toBeVisible();
    await expect(page.getByRole("link", { name: "להזמנה אישית" })).toHaveAttribute("href", "/custom");
  });

  test("unknown category is a 404", async ({ page }) => {
    expect((await page.goto("/c/no-such-thing"))?.status()).toBe(404);
  });
});

test.describe("product page", () => {
  test("follows the spec order and the chosen options change the WhatsApp message", async ({ page }) => {
    const wa = await interceptWhatsApp(page);
    await gotoReady(page, "/p/round-epoxy-tray");
    await expect(page.getByText("תמרה מכינה בעצמה")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("מגש אפוקסי עגול");
    await expect(page.getByTestId("price")).toHaveText("החל מ־₪180, כולל מע״מ");
    await expect(page.getByText("כלול במחיר:")).toBeVisible();
    await expect(page.getByText("בהכנה לפי הזמנה, כ־7 ימי עבודה")).toBeVisible();
    await expect(page.getByText("כל יציקה יוצאת מעט שונה. הגוונים בתמונה להמחשה.")).toBeVisible();
    await expect(page.getByRole("heading", { name: "פריטים שמתאימים יחד" })).toBeVisible();
    await expect(page.getByTestId("reply-line")).toContainText("בלי התחייבות.");
    await noHorizontalScroll(page);
    await expectNoAxeViolations(page);
    await shot(page, "product");

    const ask = page.getByRole("button", { name: "לשאול את תמרה בוואטסאפ" });
    await ask.click();
    const plain = (await nextWhatsAppUrl(wa, 1)).searchParams.get("text")!;
    expect(plain.split("\n").slice(0, 2)).toEqual(["היי תמרה 😊", "ראיתי באתר: מגש אפוקסי עגול"]);

    const colours = page.getByRole("radiogroup", { name: /^גוון/ });
    await colours.getByRole("radio", { name: "כחול ים" }).click();
    await page.getByLabel(/^הקדשה/).fill("משפחת כהן");
    await ask.click();
    const text = (await nextWhatsAppUrl(wa, 2)).searchParams.get("text")!;
    const code = tokenFrom(text);
    expect(text).toBe(`היי תמרה 😊\nראיתי באתר: מגש אפוקסי עגול\nגוון: כחול ים · הקדשה: ״משפחת כהן״\nhttp://localhost:3000/i/${code}`);
    expect(code).not.toBe(tokenFrom(plain));
  });

  test("has canonical and share tags, Product JSON-LD with the price and a breadcrumb trail", async ({ page }) => {
    await page.goto("/p/epoxy-coasters-set");
    const head = page.locator("head");
    await expect(head.locator('link[rel="canonical"]')).toHaveAttribute("href", "http://localhost:3000/p/epoxy-coasters-set");
    await expect(head.locator('meta[property="og:title"]')).toHaveAttribute("content", "סט תחתיות אפוקסי · תמרה · סטודיו לעיצוב הבית");
    await expect(head.locator('meta[property="og:url"]')).toHaveAttribute("content", "http://localhost:3000/p/epoxy-coasters-set");
    await expect(head.locator('meta[property="og:image"]')).toHaveAttribute("content", "http://localhost:3000/graphics/sample/product-2.svg");
    await expect(head.locator('meta[property="og:description"]')).toHaveAttribute("content", "ארבע תחתיות תואמות, כל אחת מעט שונה.");
    await expect(head.locator('meta[name="robots"]')).toHaveCount(0);

    const ld = await jsonLd(page);
    const product = ld.find((d) => d["@type"] === "Product");
    expect(product).toMatchObject({
      "@context": "https://schema.org",
      name: "סט תחתיות אפוקסי",
      sku: "coasters",
      url: "http://localhost:3000/p/epoxy-coasters-set",
      image: ["http://localhost:3000/graphics/sample/product-2.svg"],
      offers: { "@type": "Offer", price: "120.00", priceCurrency: "ILS", availability: "https://schema.org/InStock" },
    });
    const crumbs = ld.find((d) => d["@type"] === "BreadcrumbList") as { itemListElement: Array<{ position: number; name: string; item: string }> } | undefined;
    expect(crumbs?.itemListElement.map((c) => [c.position, c.item])).toEqual([
      [1, "http://localhost:3000/"],
      [2, "http://localhost:3000/shop"],
      [3, "http://localhost:3000/p/epoxy-coasters-set"],
    ]);

    // A "from" price is an AggregateOffer with the lowest price.
    await page.goto("/p/round-epoxy-tray");
    expect((await jsonLd(page)).find((d) => d["@type"] === "Product")?.offers).toMatchObject({ "@type": "AggregateOffer", lowPrice: "180.00", priceCurrency: "ILS" });
  });

  test("home, catalog and category pages carry canonical, share tags and structured data", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator('head link[rel="canonical"]')).toHaveAttribute("href", /^http:\/\/localhost:3000\/?$/); // Next.js drops the root's slash
    await expect(page.locator('head meta[property="og:image"]')).toHaveAttribute("content", "http://localhost:3000/og/default.png");
    expect((await jsonLd(page)).find((d) => d["@type"] === "LocalBusiness")).toMatchObject({ name: "תמרה · סטודיו לעיצוב הבית", address: { addressLocality: "חדרה", addressCountry: "IL" } });

    await page.goto("/shop");
    await expect(page.locator('head link[rel="canonical"]')).toHaveAttribute("href", "http://localhost:3000/shop");
    await expect(page.locator('head meta[property="og:title"]')).toHaveAttribute("content", "כל העבודות · תמרה · סטודיו לעיצוב הבית");
    expect((await jsonLd(page)).find((d) => d["@type"] === "BreadcrumbList")).toBeTruthy();

    await page.goto("/c/judaica");
    await expect(page.locator('head link[rel="canonical"]')).toHaveAttribute("href", "http://localhost:3000/c/judaica");
    const crumbs = (await jsonLd(page)).find((d) => d["@type"] === "BreadcrumbList") as { itemListElement: Array<{ item: string }> } | undefined;
    expect(crumbs?.itemListElement.at(-1)?.item).toBe("http://localhost:3000/c/judaica");
  });

  test("epoxy items carry the food-contact line of the terms; plaster items do not", async ({ page }) => {
    await page.goto("/p/round-epoxy-tray");
    await expect(page.getByTestId("food-contact")).toHaveText("לא מיועד למגע ישיר עם מזון, לחום, למיקרוגל או למדיח.");
    await page.goto("/p/plaster-bud-vase");
    await expect(page.getByTestId("food-contact")).toHaveCount(0);
  });

  test("an unavailable colour from the board (plum) is not offered", async ({ page }) => {
    await page.goto("/p/round-epoxy-tray");
    const colours = page.getByRole("radiogroup", { name: /^גוון/ });
    await expect(colours).toBeVisible();
    const expander = page.getByRole("button", { name: /עוד גוונים/ });
    if (await expander.count()) await expander.click();
    await expect(colours.getByRole("radio", { name: "לבן פנינה" })).toBeVisible();
    await expect(page.getByText("סגול שזיף")).toHaveCount(0);
  });

  test("the heart saves the item to my list", async ({ page }) => {
    await gotoReady(page, "/p/epoxy-coasters-set");
    const heart = page.getByRole("button", { name: "לשמור ברשימה: סט תחתיות אפוקסי" });
    await heart.click();
    await expect(heart).toHaveAttribute("aria-pressed", "true");
    await page.goto("/list");
    await expect(page.getByText("סט תחתיות אפוקסי").first()).toBeVisible();
  });

  test("unknown and draft products are a 404 with the spec wording", async ({ page }) => {
    for (const path of ["/p/no-such-product", "/p/draft-bowl"]) {
      const res = await page.goto(path);
      expect(res?.status()).toBe(404);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("נשפך לנו משהו.");
    }
    await expect(page.getByRole("link", { name: "לכל העבודות" }).first()).toBeVisible();
    await expectNoAxeViolations(page);
  });

  test("an address outside every section gets the global 404", async ({ page }) => {
    expect((await page.goto("/no/such/page"))?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("נשפך לנו משהו.");
    await expectNoAxeViolations(page);
  });
});

test.describe("custom order", () => {
  test("three screens produce a message and a stored inquiry with note, date and quantity", async ({ page }) => {
    const wa = await interceptWhatsApp(page);
    await page.goto("/custom?occasion=wedding");
    await expect(page.getByText("שלב 1 מתוך 3")).toBeVisible();
    await noHorizontalScroll(page);
    await expectNoAxeViolations(page);
    await shot(page, "custom");

    await page.getByRole("button", { name: "להמשיך לפרטים" }).click();
    await expect(page.getByText("צריך לבחור מה מחפשים")).toBeVisible();
    await page.getByText("מגש", { exact: true }).click();
    await page.getByRole("button", { name: "להמשיך לפרטים" }).click();

    await expect(page.getByRole("heading", { name: "כמה פרטים" })).toBeFocused();
    await page.getByLabel("כמות").fill("2");
    await page.getByRole("radiogroup", { name: /^גוון/ }).getByRole("radio", { name: "ירוק מרווה" }).click();
    await page.getByLabel(/^הקדשה או שם/).fill("דנה ואורי");
    await page.getByLabel(/^עד מתי צריך/).fill("2030-05-20");
    await page.getByLabel(/^עוד משהו שחשוב לדעת/).fill("מגש גדול לשולחן");
    await expectNoAxeViolations(page);
    await page.getByRole("button", { name: "לסיכום" }).click();

    await expect(page.getByTestId("custom-summary")).toContainText("ירוק מרווה");
    await page.locator('[data-testid="ask-on-whatsapp"][data-hydrated]').waitFor();
    await expectNoAxeViolations(page);
    await page.getByRole("button", { name: "לשלוח לתמרה בוואטסאפ" }).click();
    const text = (await nextWhatsAppUrl(wa, 1)).searchParams.get("text")!;
    const code = tokenFrom(text);
    expect(text).toBe(
      `היי תמרה 😊\nראיתי באתר: הזמנה אישית × 2\nמה: מגש · אירוע: חתונה · גוון: ירוק מרווה · הקדשה: ״דנה ואורי״ · תאריך יעד: 20.5.2030 · הערה: מגש גדול לשולחן\nhttp://localhost:3000/i/${code}`,
    );
    await waitForInquiry(page.request, code);
    expect(await storedInquiry(page, code)).toEqual({ status: "new", source: "custom", note: "מגש גדול לשולחן", targetDate: "2030-05-20", qty: 2 });

    // The shared inquiry page shows the note and the target date once.
    await page.goto(`/i/${code}`);
    const details = page.getByTestId("inquiry-details");
    await expect(details).toContainText("תאריך יעד");
    await expect(details).toContainText("20.5.2030");
    await expect(details).toContainText("מגש גדול לשולחן");
    await expect(page.getByText("מגש גדול לשולחן")).toHaveCount(1);
    await expect(page.getByRole("link", { name: "לפתוח באזור הניהול" })).toHaveCount(0);
  });
});

test.describe("events", () => {
  test("the short form produces a message and a stored inquiry", async ({ page }) => {
    const wa = await interceptWhatsApp(page);
    await gotoReady(page, "/events");
    const send = page.getByRole("button", { name: "לשלוח לתמרה בוואטסאפ" });
    await expect(send).toBeDisabled();
    await noHorizontalScroll(page);
    await expectNoAxeViolations(page);

    await page.getByText("חתונה", { exact: true }).click();
    await page.getByLabel(/^כמה פריטים/).fill("120");
    await page.getByLabel(/^תאריך האירוע/).fill("2030-06-10");
    await page.getByLabel(/^תקציב לפריט/).fill("45");
    await send.click();
    const text = (await nextWhatsAppUrl(wa, 1)).searchParams.get("text")!;
    const code = tokenFrom(text);
    expect(text).toBe(`היי תמרה 😊\nראיתי באתר: הזמנה לאירוע × 120\nסוג האירוע: חתונה · תאריך: 10.6.2030 · תקציב לפריט: עד ₪45\nhttp://localhost:3000/i/${code}`);
    await waitForInquiry(page.request, code);
    expect(await storedInquiry(page, code)).toEqual({ status: "new", source: "events", note: undefined, targetDate: "2030-06-10", qty: 120 });
  });
});

test.describe("about and shell", () => {
  test("the story appears verbatim, on the about page only", async ({ page }) => {
    await page.goto("/about");
    await expect(page.getByTestId("story")).toHaveText(
      "היי, אני תמרה, נעים מאוד. את האהבה לעיצוב גיליתי כבר בתיכון. כשבני נולד עם כמה אתגרים וחיפשתי דרך לעבוד מהבית, מצאתי הזדמנות להגשים את עצמי ולעשות משהו שאני אוהבת כבר שנים. כך נולד העסק שלי.",
    );
    await noHorizontalScroll(page);
    await expectNoAxeViolations(page);
    await page.goto("/");
    await expect(page.getByText("את האהבה לעיצוב גיליתי כבר בתיכון")).toHaveCount(0);
  });

  test("the footer carries contact and legal links; the phone menu marks the current page", async ({ page }) => {
    await page.goto("/shop");
    await page.locator("header[data-hydrated]").waitFor();
    const footer = page.locator("footer");
    await expect(footer.getByRole("link", { name: "תקנון" })).toHaveAttribute("href", "/terms");
    await expect(footer.getByRole("link", { name: /לכתוב לי בוואטסאפ/ })).toHaveAttribute("href", /^https:\/\/wa\.me\/972526595978/);
    await page.getByRole("button", { name: "תפריט" }).click();
    const nav = page.getByRole("navigation", { name: "תפריט" });
    await expect(nav.getByRole("link", { name: "קטלוג" })).toHaveAttribute("aria-current", "page");
    await expect(nav.getByRole("link", { name: "בית", exact: true })).not.toHaveAttribute("aria-current", "page");
  });
});
