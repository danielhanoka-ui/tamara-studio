import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { codeOf, expectNoAxeViolations, interceptWhatsApp, nextWhatsAppUrl, randomToken } from "./inquiry-helpers";
import { ORIGIN, signInAs } from "./session-helpers";

/**
 * The owner's four tasks from docs/08 section 8.5, at 360px, against the emulators:
 * add a product from the phone; open a new inquiry and answer it; turn it into an order and update price,
 * payment and stage; set delivery and send a prepared message. Plus the materials board and axe on every
 * admin screen. Screenshots land in test-results/admin-screens/.
 */

const FIRESTORE = `http://${process.env.FIRESTORE_EMULATOR_HOST ?? "127.0.0.1:8080"}`;
const STORAGE = `http://${process.env.FIREBASE_STORAGE_EMULATOR_HOST ?? "127.0.0.1:9199"}`;
const SHOTS = "test-results/admin-screens";

const signInAsOwner = (page: Page) => signInAs(page, "owner@example.test");

/** Reads a document straight from the emulator, bypassing rules (the emulator accepts "Bearer owner"). */
async function firestoreDoc(request: APIRequestContext, path: string) {
  const res = await request.get(`${FIRESTORE}/v1/projects/demo-tamara/databases/(default)/documents/${path}`, { headers: { authorization: "Bearer owner" } });
  return res.ok() ? ((await res.json()).fields as Record<string, Record<string, unknown>>) : null;
}

async function ready(page: Page, path: string, heading: string | RegExp) {
  await page.goto(path);
  await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible({ timeout: 30_000 });
}

const token = randomToken();
const shared: { token: string; code: string; orderUrl: string; productName: string; productId?: string; productSlug?: string } = {
  token,
  code: codeOf(token),
  orderUrl: "",
  productName: `מגש בדיקה ${Date.now() % 100000}`,
};

test.describe.configure({ mode: "serial" });
test.beforeEach(async ({ page }) => {
  await signInAsOwner(page);
});
// Leave the seeded catalog as it was for the other specs: remove the product this spec published.
test.afterAll(async ({ request }) => {
  if (!shared.productId) return;
  await request.delete(`${FIRESTORE}/v1/projects/demo-tamara/databases/(default)/documents/products/${shared.productId}`, { headers: { authorization: "Bearer owner" } });
});

test("Today shows the four counts, and the PWA shell is served", async ({ page }) => {
  await ready(page, "/admin", "היום");
  for (const id of ["count-waiting", "count-approval", "count-due", "count-slots"]) await expect(page.getByTestId(id)).toBeVisible();
  await expect(page.getByRole("navigation", { name: "ניווט ראשי" }).getByRole("link")).toHaveCount(5);
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href", "/admin/manifest.webmanifest");
  const manifest = await (await page.request.get("/admin/manifest.webmanifest")).json();
  expect(manifest.scope).toBe("/admin");
  expect(manifest.display).toBe("standalone");
  const sw = await page.request.get("/admin/sw.js");
  expect(sw.headers()["service-worker-allowed"]).toBe("/admin");
  expect(await sw.text()).toContain("addEventListener(\"fetch\"");
  await expectNoAxeViolations(page);
  await page.screenshot({ path: `${SHOTS}/today.png`, fullPage: true });
});

test("task 1: add a product from the phone and publish it", async ({ page }) => {
  await ready(page, "/admin/catalog/new", "מוצר חדש");
  await expectNoAxeViolations(page);
  await page.getByText("אני מכינה", { exact: true }).click();
  await page.getByRole("button", { name: "הבא" }).click();

  await page.getByTestId("photo-input").setInputFiles({ name: "tray.png", mimeType: "image/png", buffer: readFileSync("public/admin/icons/icon-512.png") });
  await expect(page.getByTestId("photo-item")).toHaveCount(1, { timeout: 20_000 });
  // Uploaded, then processed by the pipeline through /api/admin/images.
  await expect(page.getByTestId("photo-item")).toHaveAttribute("data-processed", "true", { timeout: 30_000 });
  await page.getByRole("button", { name: "הבא" }).click();
  await expect(page.getByText("צריך תיאור קצר")).toBeVisible(); // alt text is required
  await page.getByLabel("מה רואים בתמונה").fill("מגש עגול בחמר, מבט מלמעלה");
  await expectNoAxeViolations(page);
  await page.getByRole("button", { name: "הבא" }).click();

  await page.getByLabel("שם המוצר").fill(shared.productName);
  await expect(page.getByLabel("כתובת באתר")).toHaveValue(/^mgsh-bdika-\d+$/);
  await page.getByLabel("מחיר כולל מע״מ").fill("150");
  await page.getByText("כחול ים", { exact: true }).click();
  await page.getByRole("button", { name: "להוסיף התאמה" }).click();
  await page.getByLabel("שם ההתאמה").fill("הקדשה");
  await page.getByLabel("תוספת מחיר").fill("20");
  await expectNoAxeViolations(page);
  await page.screenshot({ path: `${SHOTS}/product-form.png`, fullPage: true });
  await page.getByRole("button", { name: "הבא" }).click();

  const preview = page.getByTestId("product-preview");
  await expect(preview.getByRole("heading", { name: shared.productName })).toBeVisible();
  await expect(preview).toContainText("₪150");
  await expect(preview.locator("img")).toHaveAttribute("src", /^blob:/);
  await expectNoAxeViolations(page);
  await page.screenshot({ path: `${SHOTS}/product-preview.png`, fullPage: true });
  await page.getByRole("button", { name: "לפרסם באתר" }).click();
  await expect(page.getByTestId("toast").filter({ hasText: "המוצר פורסם באתר" })).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/catalog\/[A-Za-z0-9]{20}$/);
  const id = page.url().split("/").pop()!;

  // In the admin list, under "published".
  await ready(page, "/admin/catalog", "קטלוג");
  await page.getByRole("button", { name: /^מפורסם/ }).click();
  await expect(page.getByTestId("product-row").filter({ hasText: shared.productName })).toBeVisible();

  // In the data the public site reads: published, with the uploaded photo's path and size.
  const doc = await firestoreDoc(page.request, `products/${id}`);
  expect(doc?.status).toEqual({ stringValue: "published" });
  const image = (doc?.images as { arrayValue: { values: Array<{ mapValue: { fields: Record<string, { stringValue?: string; integerValue?: string }> } }> } }).arrayValue.values[0]!.mapValue.fields;
  // The media path the pipeline returned, with the real size and dominant colour (src/features/media/README.md).
  const mediaPath = image.path!.stringValue!;
  expect(mediaPath).toMatch(new RegExp(`^products/${id}/[A-Za-z0-9]{20}$`));
  expect(image.width!.integerValue).toBe("512");
  expect(image.height!.integerValue).toBe("512");
  expect(image.dominantColor!.stringValue).toMatch(/^#[0-9a-f]{6}$/);
  expect(image.alt!.stringValue).toBe("מגש עגול בחמר, מבט מלמעלה");
  // The original stays in the private uploads bucket (the Firebase default bucket).
  const stored = await page.request.get(`${STORAGE}/v0/b/demo-tamara.firebasestorage.app/o/${encodeURIComponent(`uploads/${mediaPath}.png`)}`, { headers: { authorization: "Bearer owner" } });
  expect(stored.ok()).toBeTruthy();
  shared.productId = id;
  shared.productSlug = (doc?.slug as { stringValue: string }).stringValue;

  // On the public site: the product page loads the photo from a processed variant in the media bucket.
  await page.goto(`/p/${(doc?.slug as { stringValue: string }).stringValue}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(shared.productName);
  const photo = page.getByRole("region", { name: `תמונות: ${shared.productName}` }).locator("img").first();
  await expect
    .poll(() => photo.evaluate((img: HTMLImageElement) => (img.complete && img.naturalWidth > 0 ? img.currentSrc : "")), { timeout: 15_000 })
    .toMatch(new RegExp(`^http://127\\.0\\.0\\.1:9199/v0/b/demo-tamara-media/o/${encodeURIComponent(mediaPath)}-\\d+\\.(avif|webp)\\?alt=media$`));
});

test("a photo the pipeline could not process is marked, kept out of publishing, and can be retried", async ({ page }) => {
  await ready(page, "/admin/catalog/new", "מוצר חדש");
  await page.getByText("אני מכינה", { exact: true }).click();
  await page.getByRole("button", { name: "הבא" }).click();
  // The first attempt fails on the server.
  await page.route("**/api/admin/images", (route) => route.fulfill({ status: 500, contentType: "application/json", body: '{"error":"internal"}' }));
  await page.getByTestId("photo-input").setInputFiles({ name: "tray.png", mimeType: "image/png", buffer: readFileSync("public/admin/icons/icon-512.png") });
  const item = page.getByTestId("photo-item");
  await expect(item).toHaveAttribute("data-processed", "false", { timeout: 30_000 });
  await expect(item).toContainText("התמונה עוד לא הוכנה לאתר, ולא תופיע בו.");
  await expect(page.getByTestId("toast").filter({ hasText: "לא הצלחתי להכין אותה לאתר" })).toBeVisible();
  await expectNoAxeViolations(page);
  // Retry with the server working again.
  await page.unroute("**/api/admin/images");
  await item.getByRole("button", { name: "לנסות שוב" }).click();
  await expect(page.getByTestId("photo-item")).toHaveAttribute("data-processed", "true", { timeout: 30_000 });
  await expect(page.getByTestId("photo-item")).not.toContainText("עוד לא הוכנה");
});

test("a HEIC photo, or one the pipeline cannot read, gets a clear message to choose a JPEG or PNG", async ({ page }) => {
  await ready(page, "/admin/catalog/new", "מוצר חדש");
  await page.getByText("אני מכינה", { exact: true }).click();
  await page.getByRole("button", { name: "הבא" }).click();
  // Refused before uploading: the pipeline cannot decode HEIC.
  await page.getByTestId("photo-input").setInputFiles({ name: "IMG_0001.HEIC", mimeType: "image/heic", buffer: Buffer.from("not really heic") });
  await expect(page.getByTestId("toast").filter({ hasText: "כדאי לבחור את התמונה כ־JPEG או PNG" })).toBeVisible();
  await expect(page.getByTestId("photo-item")).toHaveCount(0);
  await expect(page.getByTestId("toast").filter({ hasText: "JPEG או PNG" })).toHaveCount(0, { timeout: 10_000 });
  // A file the browser shows but the pipeline rejects as a format (422) gets the same message, not a generic failure.
  await page.route("**/api/admin/images", (route) => route.fulfill({ status: 422, contentType: "application/json", body: '{"error":"rejected","code":"unsupported_format"}' }));
  await page.getByTestId("photo-input").setInputFiles({ name: "tray.png", mimeType: "image/png", buffer: readFileSync("public/admin/icons/icon-512.png") });
  await expect(page.getByTestId("photo-item")).toHaveAttribute("data-processed", "false", { timeout: 30_000 });
  await expect(page.getByTestId("toast").filter({ hasText: "כדאי לבחור את התמונה כ־JPEG או PNG" })).toBeVisible();
  await expect(page.getByTestId("toast").filter({ hasText: "לא הצלחתי להכין" })).toHaveCount(0);
  await page.unroute("**/api/admin/images");
});

test("hiding a product takes it off the shop and its page at once, without waiting for the cache", async ({ page, playwright }) => {
  expect(shared.productId && shared.productSlug).toBeTruthy();
  const visitor = await playwright.request.newContext({ baseURL: ORIGIN });
  const inShop = async () => (await (await visitor.get("/shop")).text()).includes(shared.productName);
  // Visited first, so the public pages and the catalog cache hold the published product.
  expect(await inShop()).toBe(true);
  expect((await visitor.get(`/p/${shared.productSlug}`)).status()).toBe(200);

  await ready(page, `/admin/catalog/${shared.productId}`, shared.productName);
  await page.getByRole("button", { name: "הבא" }).click();
  await page.getByRole("button", { name: "להסתיר" }).click();
  await expect(page.getByTestId("toast").filter({ hasText: "המוצר הוסתר" })).toBeVisible();
  await expect.poll(async () => (await firestoreDoc(page.request, `products/${shared.productId}`))?.status).toEqual({ stringValue: "hidden" });

  // Well inside the 60-second cache: gone from the shop, and its page is a 404.
  const started = Date.now();
  await expect.poll(inShop, { timeout: 15_000 }).toBe(false);
  await expect.poll(async () => (await visitor.get(`/p/${shared.productSlug}`)).status(), { timeout: 15_000 }).toBe(404);
  expect(Date.now() - started).toBeLessThan(30_000);
  await visitor.dispose();

  // Published again for the rest of the spec (the WhatsApp tasks below do not depend on it).
  await ready(page, `/admin/catalog/${shared.productId}`, shared.productName);
  await page.getByRole("button", { name: "הבא" }).click();
  await page.getByRole("button", { name: "לפרסם באתר" }).click();
  await expect(page.getByTestId("toast").filter({ hasText: "המוצר פורסם באתר" })).toBeVisible();
});

test("the staff image route refuses a request without a session or from another origin", async ({ page, playwright }) => {
  const anonymous = await playwright.request.newContext({ baseURL: ORIGIN });
  expect((await anonymous.post("/api/admin/images", { headers: { origin: ORIGIN }, data: { path: "uploads/products/x/y.png" } })).status()).toBe(401);
  await anonymous.dispose();
  expect((await page.request.post("/api/admin/images", { headers: { origin: "https://evil.example" }, data: { path: "uploads/products/x/y.png" } })).status()).toBe(403);
  expect((await page.request.post("/api/admin/images", { headers: { origin: ORIGIN }, data: { path: "uploads/other/y.png" } })).status()).toBe(400);
});

test("task 2: a new inquiry from the site shows up live, opens by code and is marked in talk", async ({ page }) => {
  await ready(page, "/admin", "היום");
  const before = Number(await page.getByTestId("count-waiting-value").innerText());
  const res = await page.request.post("/api/inquiries", {
    headers: { origin: ORIGIN },
    data: { token: shared.token, source: "product", device: "mobile", items: [{ productId: "round-tray", productName: "מגש אפוקסי עגול", productSlug: "round-epoxy-tray", choices: { גוון: "כחול ים" }, qty: 1 }] },
  });
  expect(res.status()).toBe(201);
  // A1 in the app: the count, the badge and the list update without a reload.
  await expect(page.getByTestId("count-waiting-value")).toHaveText(String(before + 1));
  await expect(page.getByTestId("inquiry-badge")).toContainText(String(before + 1));
  await expect(page.getByTestId("today-new-inquiries")).toContainText(shared.code);

  // Opened by its document id (the token), as the lists and the owner link on the shared page do.
  await page.getByTestId("today-new-inquiries").getByRole("link", { name: new RegExp(shared.code) }).click();
  await expect(page).toHaveURL(new RegExp(`/admin/inquiries/${shared.token}$`));
  await expect(page.getByRole("heading", { level: 1, name: new RegExp(shared.code) })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText("גוון")).toBeVisible();
  await expect(page.getByText("כפתור וואטסאפ בעמוד מוצר")).toBeVisible();
  await expectNoAxeViolations(page);
  await page.screenshot({ path: `${SHOTS}/inquiry.png`, fullPage: true });
  await page.getByRole("button", { name: "סימון: בשיחה" }).click();
  await expect(page.getByTestId("toast").filter({ hasText: "סומן: בשיחה" })).toBeVisible();
  await expect(page.locator("main header").getByText("בשיחה", { exact: true })).toBeVisible();
  await expect(page.getByTestId("event-log")).toContainText("בשיחה");
  const doc = await firestoreDoc(page.request, `inquiries/${shared.token}`);
  expect(doc?.status).toEqual({ stringValue: "in_talk" });
  expect(doc?.firstReplyAt).toBeTruthy();
});

test("task 3: convert to an order, then update price, payment and stage", async ({ page }) => {
  await ready(page, `/admin/inquiries/${shared.token}`, new RegExp(shared.code));
  await page.getByRole("button", { name: "להפוך להזמנה" }).click();
  await page.getByLabel("שם הלקוח").fill("נועה בדיקה");
  await page.getByLabel("טלפון").fill("052-123 4567");
  await page.getByLabel("מחיר שסוכם").fill("300");
  await expectNoAxeViolations(page);
  await page.getByRole("button", { name: "לפתוח הזמנה" }).click();
  // The order's id is the inquiry's, so a second conversion could only name this same order.
  await expect(page).toHaveURL(new RegExp(`/admin/orders/${shared.token}$`));
  shared.orderUrl = new URL(page.url()).pathname;
  await expect(page.getByRole("heading", { level: 1, name: "נועה בדיקה" })).toBeVisible();

  await page.getByLabel("מחיר שסוכם").fill("320");
  await page.getByText("מקדמה", { exact: true }).click();
  await page.getByText("Bit", { exact: true }).click();
  await page.getByLabel("סכום ששולם").fill("100");
  await page.getByTestId("save-order").click();
  await expect(page.getByTestId("toast").filter({ hasText: "ההזמנה נשמרה" })).toBeVisible();
  await page.getByTestId("next-stage").click();
  await expect(page.locator("main header").getByText("מחכה לתשלום", { exact: true })).toBeVisible();
  await expect(page.getByTestId("event-log")).toContainText("מחיר שסוכם: 320");
  await expect(page.getByTestId("event-log")).toContainText("תשלום: מקדמה");
  await expect(page.getByTestId("event-log")).toContainText("שלב: מחכה לתשלום");
  await expect(page.getByTestId("event-log")).toContainText(`נוצרה מהפנייה ${shared.code}`);
  await expectNoAxeViolations(page);
  await page.screenshot({ path: `${SHOTS}/order.png`, fullPage: true });

  // The customer exists once, with the phone in E.164, and the order carries a long random token.
  const orderId = shared.orderUrl.split("/").pop()!;
  const order = await firestoreDoc(page.request, `orders/${orderId}`);
  expect((order?.token as { stringValue: string }).stringValue).toMatch(/^[A-Za-z0-9_-]{32}$/);
  // A new customer's id comes from the phone number: one phone, one customer, from any device.
  expect(order?.customerId).toEqual({ stringValue: "tel-972521234567" });
  const customer = await firestoreDoc(page.request, "customers/tel-972521234567");
  expect(customer?.phone).toEqual({ stringValue: "+972521234567" });
  // Only the changed fields were written to the inquiry: the source and items are still the site's.
  const won = await firestoreDoc(page.request, `inquiries/${shared.token}`);
  expect(won?.status).toEqual({ stringValue: "won" });
  expect(won?.source).toEqual({ stringValue: "product" });
  expect(won?.code).toEqual({ stringValue: shared.code });

  // Opening the converted inquiry again offers no second conversion, only the way to its order.
  await ready(page, `/admin/inquiries/${shared.token}`, new RegExp(shared.code));
  await expect(page.getByRole("button", { name: "להפוך להזמנה" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "להזמנה שנפתחה" })).toHaveAttribute("href", shared.orderUrl);
  await ready(page, "/admin/customers", "לקוחות");
  await page.getByLabel("חיפוש לפי שם או טלפון").fill("0521234");
  await expect(page.getByTestId("customer-row")).toHaveCount(1);
  await expectNoAxeViolations(page);
});

test("task 4: set delivery and send a prepared message on WhatsApp", async ({ page }) => {
  const urls = await interceptWhatsApp(page);
  await ready(page, shared.orderUrl, "נועה בדיקה");
  await page.getByText("משלוח", { exact: true }).click();
  await page.getByLabel("כתובת למשלוח").fill("הרצל 1, חדרה");
  await page.getByLabel("מספר מעקב").fill("RR123456789IL");
  await page.getByTestId("save-order").click();
  await expect(page.getByTestId("toast").filter({ hasText: "ההזמנה נשמרה" })).toBeVisible();

  await page.getByTestId("open-message").click();
  await page.getByText("נשלח", { exact: true }).click();
  const text = page.getByLabel("הנוסח, אפשר לערוך לפני השליחה");
  await expect(text).toHaveValue("היי נועה, החבילה יצאה לדרך. מספר מעקב: RR123456789IL");
  await text.fill("היי נועה, החבילה יצאה לדרך. מספר מעקב: RR123456789IL. תודה");
  await expectNoAxeViolations(page);
  await page.getByTestId("send-whatsapp").click();
  const wa = await nextWhatsAppUrl(urls, 1);
  expect(wa.hostname).toBe("wa.me");
  expect(wa.pathname).toBe("/972521234567");
  expect(wa.searchParams.get("text")).toBe("היי נועה, החבילה יצאה לדרך. מספר מעקב: RR123456789IL. תודה");
  await expect(page.getByTestId("event-log")).toContainText("נפתחה הודעה מוכנה בוואטסאפ: נשלח (נערכה)");
});

test("a manual inquiry from WhatsApp is saved in under a minute of typing", async ({ page }) => {
  await ready(page, "/admin/inquiries/new", "פנייה חדשה מוואטסאפ");
  await expectNoAxeViolations(page);
  await page.getByRole("button", { name: "לשמור פנייה" }).click();
  // The error is told twice: in the summary at the top, which takes focus, and beside the field.
  await expect(page.getByTestId("error-summary")).toContainText("צריך שם");
  await expect(page.getByTestId("error-summary")).toBeFocused();
  await expect(page.locator("#new-name-error")).toHaveText("צריך שם");
  await page.getByLabel("שם הלקוח").fill("דנה");
  await page.getByLabel("טלפון").fill("+972 54-765-4321");
  await page.getByLabel("פריט").fill("סט תחתיות אפוקסי");
  await page.getByLabel("הערה").fill("בגוון מרווה");
  await page.getByRole("button", { name: "לשמור פנייה" }).click();
  await expect(page).toHaveURL(/\/admin\/inquiries\/TM-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{18}$/);
  await expect(page.getByText("הוזנה ידנית")).toBeVisible();
  await expect(page.getByText("חדשה").first()).toBeVisible();
});

test("turning a colour off on the materials board persists", async ({ page }) => {
  await ready(page, "/admin/materials", "לוח הגוונים");
  const row = page.getByTestId("material-charcoal");
  const toggle = row.getByRole("switch", { name: /אפור פחם/ });
  await expect(toggle).toHaveAttribute("aria-checked", "true");
  await expectNoAxeViolations(page);
  await toggle.click();
  await expect(page.getByTestId("toast").filter({ hasText: "סומן לא זמין" })).toBeVisible();
  await page.reload();
  await expect(page.getByTestId("material-charcoal").getByRole("switch")).toHaveAttribute("aria-checked", "false", { timeout: 30_000 });
  expect((await firestoreDoc(page.request, "materials/charcoal"))?.available).toEqual({ booleanValue: false });
  // Leave the seeded board as it was for the other specs.
  await page.getByTestId("material-charcoal").getByRole("switch").click();
  await expect(page.getByTestId("material-charcoal").getByRole("switch")).toHaveAttribute("aria-checked", "true");
  await expect.poll(async () => (await firestoreDoc(page.request, "materials/charcoal"))?.available).toEqual({ booleanValue: true });
});

test("business details and legal fields from settings fill the legal pages, and approval removes the draft notice", async ({ page }) => {
  const legalName = "תמרה כהן בדיקה";
  /** Opens a public page until it shows what the save changed (the save clears the cache right after it commits). */
  const eventually = (check: () => Promise<void>) => expect(check).toPass({ timeout: 30_000 });
  const save = async () => {
    await page.getByRole("button", { name: "לשמור הגדרות" }).click();
    await expect(page.getByTestId("toast").filter({ hasText: "ההגדרות נשמרו" })).toBeVisible();
  };
  try {
    await ready(page, "/admin/settings", "הגדרות");
    const missing = page.getByTestId("legal-missing");
    await expect(missing).toContainText("עוד לא מולאו: שם העסק הרשום, מספר עוסק");
    await page.getByLabel("שם העסק הרשום").fill(legalName);
    await page.getByLabel("מספר עוסק").fill("123456789");
    await page.getByLabel("כתובת למשלוח דואר").fill("ת.ד. 12, חדרה");
    await page.getByLabel("עלות משלוח").fill("30");
    await page.getByLabel("זמן משלוח, כמו שיופיע באתר").fill("3–5 ימי עסקים");
    await expect(missing).toContainText("עוד לא מולאו: שיעור מקדמה, תאריך בדיקת הנגישות");
    await page.getByLabel("שיעור מקדמה").fill("30");
    await page.getByLabel("תאריך בדיקת הנגישות").fill("2026-11-20");
    await page.getByLabel("מי בדק את הנגישות").fill("נגיש בקליק");
    await page.getByLabel("תאריך עדכון הנוסחים").fill("2026-12-01");
    await expect(missing).toHaveText("כל השדות של העמודים המשפטיים מולאו.");
    await expect(page.getByRole("switch", { name: /הנוסחים אושרו על ידי עורך דין/ })).toHaveAttribute("aria-checked", "false");
    await expectNoAxeViolations(page);
    await save();

    // Filled in plain text, without the dashed "unconfirmed" marks; still a draft.
    await eventually(async () => {
      await page.goto("/terms");
      const main = page.locator("main");
      await expect(main).toContainText(`מופעל על ידי ${legalName}, עוסק מורשה מס׳ 123456789`, { timeout: 2_000 });
      await expect(main).toContainText("דואר: ת.ד. 12, חדרה.");
      await expect(main).toContainText("מקדמה בשיעור 30%");
      await expect(main).toContainText("עלות המשלוח: ₪30. זמן אספקה משוער: 3–5 ימי עסקים, מיום המסירה לשילוח.");
      await expect(main).toContainText("עודכן: 1 בדצמבר 2026");
      await expect(main.locator("mark")).toHaveCount(0);
    });
    await expect(page.getByRole("note")).toContainText("טיוטה");
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /טיוטה/);
    await page.goto("/privacy");
    await expect(page.locator("main")).toContainText(`${legalName}, עוסק מורשה מס׳ 123456789, חדרה`);
    await expect(page.locator("main mark")).toHaveCount(0);
    await page.goto("/accessibility");
    await expect(page.locator("main")).toContainText("בוצעה בתאריך 20 בנובמבר 2026 על ידי נגיש בקליק");

    // The owner confirms the lawyer's approval: the notice and the draft wording go from every legal page.
    await ready(page, "/admin/settings", "הגדרות");
    await page.getByRole("switch", { name: /הנוסחים אושרו על ידי עורך דין/ }).click();
    await save();
    await eventually(async () => {
      await page.goto("/terms");
      await expect(page.getByRole("note")).toHaveCount(0, { timeout: 2_000 });
    });
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", "התקנון ותנאי השימוש באתר.");
    for (const route of ["/privacy", "/returns", "/accessibility"]) {
      await page.goto(route);
      await expect(page.locator("h1")).toHaveCount(1);
      await expect(page.getByText("טיוטה. הנוסח ממתין לאישור עורך דין ואינו מחייב.")).toHaveCount(0);
      await expect(page.locator('meta[name="description"]')).not.toHaveAttribute("content", /טיוטה/);
    }
  } finally {
    // Leave the seeded state for the other specs: with no settings document the site reads the defaults (src/core/data).
    await page.request.delete(`${FIRESTORE}/v1/projects/demo-tamara/databases/(default)/documents/settings/main`, { headers: { authorization: "Bearer owner" } });
    await page.request.post("/api/admin/revalidate", { headers: { origin: ORIGIN }, data: {} });
  }
  await eventually(async () => {
    await page.goto("/terms");
    await expect(page.getByRole("note")).toContainText("טיוטה", { timeout: 2_000 });
  });
});

test("every other admin screen passes axe", async ({ page }) => {
  for (const [path, heading] of [
    ["/admin/inquiries", "פניות"],
    ["/admin/orders", "הזמנות"],
    ["/admin/catalog", "קטלוג"],
    ["/admin/more", "עוד"],
    ["/admin/categories", "קטגוריות"],
    ["/admin/messages", "הודעות מוכנות"],
    ["/admin/settings", "הגדרות"],
  ] as const) {
    await ready(page, path, heading);
    await expectNoAxeViolations(page);
  }
  await page.screenshot({ path: `${SHOTS}/settings.png`, fullPage: true });
});
