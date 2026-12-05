import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { expectNoAxeViolations, randomToken } from "./inquiry-helpers";
import { ORIGIN, signInAs } from "./session-helpers";

/**
 * Catalog housekeeping at 360px, against the emulators: the categories screen (create, assign to a product,
 * see it on the public category page, rename with a new address, reorder, delete with the product's reference
 * removed) and deleting a hidden product (the inquiry about it, its shared page and "my list" keep working).
 * The spec brings its own product, written straight to the emulator, and removes what it made.
 */

const FIRESTORE = `http://${process.env.FIRESTORE_EMULATOR_HOST ?? "127.0.0.1:8080"}`;
const DOCS = `${FIRESTORE}/v1/projects/demo-tamara/databases/(default)/documents`;
const owner = { authorization: "Bearer owner" };

const n = Date.now() % 100000;
const product = { id: `e2eCatalogProduct${n}`, slug: `e2e-vase-${n}`, name: `אגרטל בדיקה ${n}` };
const category = { id: `e2e-cat-${n}`, slug: `e2e-cat-${n}`, name: `קטגוריית בדיקה ${n}`, renamed: `שם חדש ${n}`, newSlug: `e2e-renamed-${n}` };

type Value =
  | { stringValue: string }
  | { integerValue: string }
  | { doubleValue: number }
  | { booleanValue: boolean }
  | { nullValue: null }
  | { arrayValue: { values: Value[] } }
  | { mapValue: { fields: Record<string, Value> } };

function toValue(v: unknown): Value {
  if (v === null) return { nullValue: null };
  if (typeof v === "string") return { stringValue: v };
  if (typeof v === "boolean") return { booleanValue: v };
  if (typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(toValue) } };
  return { mapValue: { fields: toFields(v as Record<string, unknown>) } };
}
const toFields = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, toValue(v)]));

/** Reads a document straight from the emulator, bypassing rules (the emulator accepts "Bearer owner"). */
async function firestoreDoc(request: APIRequestContext, path: string) {
  const res = await request.get(`${DOCS}/${path}`, { headers: owner });
  return res.ok() ? ((await res.json()).fields as Record<string, Record<string, unknown>>) : null;
}

async function ready(page: Page, path: string, heading: string | RegExp) {
  await page.goto(path);
  await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible({ timeout: 30_000 });
}

const toast = (page: Page, text: string) => page.getByTestId("toast").filter({ hasText: text });

test.describe.configure({ mode: "serial" });

test.beforeAll(async ({ request }) => {
  const now = new Date().toISOString();
  const res = await request.post(`${DOCS}/products?documentId=${product.id}`, {
    headers: owner,
    data: {
      fields: toFields({
        type: "handmade",
        status: "published",
        slug: product.slug,
        name: product.name,
        description: "",
        categoryIds: [],
        images: [{ path: "/graphics/sample/product-3.svg", width: 800, height: 1000, alt: "אגרטל (תמונת דוגמה)" }],
        price: { mode: "fixed", amount: 95 },
        materialIds: [],
        customizations: [],
        availability: { mode: "in_stock", qty: 2 },
        featured: false,
        sort: 90,
        sample: false,
        createdAt: now,
        updatedAt: now,
      }),
    },
  });
  expect(res.ok()).toBeTruthy();
});

test.beforeEach(async ({ page }) => {
  await signInAs(page, "owner@example.test");
});

// Leave the seeded catalog as it was for the other specs.
test.afterAll(async ({ request }) => {
  for (const path of [`products/${product.id}`, `categories/${category.id}`]) await request.delete(`${DOCS}/${path}`, { headers: owner });
});

test("categories: create one, assign it, see it on the site, rename it, reorder and delete it", async ({ page, playwright }) => {
  const visitor = await playwright.request.newContext({ baseURL: ORIGIN });

  // From "more" to the new screen.
  await ready(page, "/admin/more", "עוד");
  await page.getByRole("link", { name: /קטגוריות/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "קטגוריות" })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId("categories-list").locator("li")).toHaveCount(3);
  await expectNoAxeViolations(page);

  // Create.
  await page.getByRole("button", { name: "קטגוריה", exact: true }).click();
  await page.getByLabel("שם הקטגוריה").fill(category.name);
  await page.getByLabel("כתובת באתר").fill(category.slug);
  await page.getByLabel("שורת תיאור").fill("פריטים לבדיקה אוטומטית.");
  await expectNoAxeViolations(page);
  await page.getByRole("button", { name: "לשמור" }).click();
  await expect(toast(page, "הקטגוריה נוספה")).toBeVisible();
  const row = page.getByTestId(`category-${category.id}`);
  await expect(row).toContainText("אין מוצרים");
  await expect.poll(async () => (await firestoreDoc(page.request, `categories/${category.id}`))?.sort).toEqual({ integerValue: "4" });

  // A second category with the same address is refused before saving.
  await page.getByRole("button", { name: "קטגוריה", exact: true }).click();
  await page.getByLabel("שם הקטגוריה").fill("כפולה");
  await page.getByLabel("כתובת באתר").fill(category.slug);
  await expect(page.locator("#cat-slug-error")).toHaveText("הכתובת הזו כבר בשימוש בקטגוריה אחרת");
  await page.getByRole("button", { name: "ביטול" }).click();

  // Assign it to the product in the editor, and save (the product is published).
  await ready(page, `/admin/catalog/${product.id}`, product.name);
  await page.getByRole("group", { name: "קטגוריות" }).getByRole("button", { name: category.name }).click();
  await page.getByRole("button", { name: "הבא" }).click();
  await page.getByRole("button", { name: "לשמור", exact: true }).click();
  await expect(toast(page, "המוצר פורסם באתר")).toBeVisible();
  await expect.poll(async () => JSON.stringify((await firestoreDoc(page.request, `products/${product.id}`))?.categoryIds)).toContain(category.id);

  // On the public category page, at once.
  await expect.poll(async () => (await (await visitor.get(`/c/${category.slug}`)).text()).includes(product.name), { timeout: 15_000 }).toBe(true);
  await page.goto(`/c/${category.slug}`);
  await expect(page.getByRole("heading", { level: 1, name: category.name })).toBeVisible();
  await expect(page.getByText(product.name).first()).toBeVisible();

  // Rename, with a new address: the confirmation says the old one stops working.
  await ready(page, "/admin/categories", "קטגוריות");
  await expect(row).toContainText("מוצר אחד · 1 באתר");
  await row.getByRole("button", { name: `עריכה של ${category.name}` }).click();
  await page.getByLabel("שם הקטגוריה").fill(category.renamed);
  await page.getByLabel("כתובת באתר").fill(category.newSlug);
  await page.getByRole("button", { name: "לשמור" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText(`/c/${category.slug}`);
  await expect(dialog).toContainText("תפסיק לעבוד");
  await dialog.getByRole("button", { name: "לשנות את הכתובת" }).click();
  await expect(toast(page, "הקטגוריה עודכנה")).toBeVisible();
  await expect(row).toContainText(category.renamed);
  await expect(row).toContainText(`/c/${category.newSlug}`);
  await expect.poll(async () => (await visitor.get(`/c/${category.newSlug}`)).status(), { timeout: 15_000 }).toBe(200);
  expect(await (await visitor.get(`/c/${category.newSlug}`)).text()).toContain(category.renamed);
  // The old address is a plain 404, not an error.
  expect((await visitor.get(`/c/${category.slug}`)).status()).toBe(404);

  // Reorder: up one place, before "מתנות".
  const items = page.getByTestId("categories-list").locator("li");
  await expect(items.nth(3)).toHaveAttribute("data-testid", `category-${category.id}`);
  await row.getByRole("button", { name: `להזיז למעלה: ${category.renamed}` }).click();
  await expect(items.nth(2)).toHaveAttribute("data-testid", `category-${category.id}`);
  await expect(items.nth(3)).toHaveAttribute("data-testid", "category-gifts");
  await expect.poll(async () => (await firestoreDoc(page.request, `categories/${category.id}`))?.sort).toEqual({ integerValue: "3" });
  await expectNoAxeViolations(page);
  await page.screenshot({ path: "test-results/admin-screens/categories.png", fullPage: true });

  // Delete: the confirmation counts the product, which loses only this category.
  await row.getByRole("button", { name: `מחיקה של ${category.renamed}` }).click();
  await expect(dialog).toContainText("מוצר אחד משויך אליה");
  await expectNoAxeViolations(page);
  await dialog.getByRole("button", { name: "למחוק את הקטגוריה" }).click();
  await expect(toast(page, "הקטגוריה נמחקה")).toBeVisible();
  await expect(row).toHaveCount(0);
  await expect.poll(async () => firestoreDoc(page.request, `categories/${category.id}`)).toBeNull();
  const after = await firestoreDoc(page.request, `products/${product.id}`);
  expect(JSON.stringify(after?.categoryIds ?? {})).not.toContain(category.id);
  expect(after?.status).toEqual({ stringValue: "published" });
  await expect.poll(async () => (await visitor.get(`/c/${category.newSlug}`)).status(), { timeout: 15_000 }).toBe(404);
  // "מתנות" moved to the place it had.
  await expect(items).toHaveCount(3);
  await expect(items.nth(2)).toHaveAttribute("data-testid", "category-gifts");
  await visitor.dispose();
});

test("the product editor links to the categories screen", async ({ page }) => {
  await ready(page, `/admin/catalog/${product.id}`, product.name);
  await page.getByRole("link", { name: "ניהול הקטגוריות" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "קטגוריות" })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("link", { name: "חזרה למוצר" })).toHaveAttribute("href", `/admin/catalog/${product.id}`);
});

test("deleting a product: only once hidden; inquiries, their shared page and my list keep working", async ({ page, playwright }) => {
  // An inquiry about the product while it is on the site.
  const token = randomToken();
  const sent = await page.request.post("/api/inquiries", {
    headers: { origin: ORIGIN },
    data: { token, source: "product", device: "mobile", items: [{ productId: product.id, productName: product.name, productSlug: product.slug, choices: {}, qty: 1 }] },
  });
  expect(sent.status()).toBe(201);

  // Published: no delete, only the way to do it.
  await ready(page, `/admin/catalog/${product.id}`, product.name);
  await expect(page.getByTestId("delete-product")).toHaveCount(0);
  await expect(page.getByTestId("delete-product-hint")).toContainText("קודם מסתירים אותו");

  // Hidden: delete, after a confirmation that names it.
  await page.getByRole("button", { name: "הבא" }).click();
  await page.getByRole("button", { name: "להסתיר" }).click();
  await expect(toast(page, "המוצר הוסתר")).toBeVisible();
  await page.getByTestId("delete-product").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText(`למחוק את ״${product.name}״?`);
  await expectNoAxeViolations(page);
  await dialog.getByRole("button", { name: "למחוק את המוצר" }).click();
  await expect(page).toHaveURL(/\/admin\/catalog$/);
  await expect(toast(page, "המוצר נמחק")).toBeVisible();
  await expect.poll(async () => firestoreDoc(page.request, `products/${product.id}`)).toBeNull();
  await expect(page.getByTestId("product-row").filter({ hasText: product.name })).toHaveCount(0);

  // The inquiry still opens in the admin, by its stored name, without a link to a product that is gone.
  await ready(page, `/admin/inquiries/${token}`, new RegExp(token.slice(0, 7)));
  await expect(page.getByText(product.name).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "למוצר בקטלוג" })).toHaveCount(0);

  // The shared inquiry page too, with the name as plain text.
  const visitor = await playwright.request.newContext({ baseURL: ORIGIN });
  expect((await visitor.get(`/p/${product.slug}`)).status()).toBe(404);
  await visitor.dispose();
  await page.goto(`/i/${token}`);
  await expect(page.getByTestId("inquiry-item")).toContainText(product.name);
  await expect(page.getByTestId("inquiry-item").getByRole("link", { name: product.name })).toHaveCount(0);

  // "My list", saved in the browser before the product was deleted: shown without a link, still sendable.
  await page.evaluate(
    (item) => localStorage.setItem("tamara.list.v1", JSON.stringify({ v: 1, items: [item] })),
    { productId: product.id, productSlug: product.slug, productName: product.name, choices: {}, note: "", addedAt: new Date().toISOString() },
  );
  await page.goto("/list");
  const listRow = page.getByTestId("list-row");
  await expect(listRow).toContainText(product.name);
  await expect(listRow).toContainText("הפריט כבר לא מוצג באתר");
  await expect(listRow.getByRole("link", { name: product.name })).toHaveCount(0);
  await expect(page.getByTestId("ask-on-whatsapp").first()).toBeVisible();
  await page.evaluate(() => localStorage.removeItem("tamara.list.v1"));
});
