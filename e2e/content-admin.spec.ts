import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { expectNoAxeViolations } from "./inquiry-helpers";
import { ORIGIN, signInAs } from "./session-helpers";

/**
 * T109 at 360px, against the emulators: Tamara edits her story and adds an answered question in "תוכן האתר",
 * and both show on the public pages well inside the 60-second cache. The screen passes axe. The documents are
 * removed afterwards, so the other specs see the shipped copy.
 */

const FIRESTORE = `http://${process.env.FIRESTORE_EMULATOR_HOST ?? "127.0.0.1:8080"}`;
const DOCS = `${FIRESTORE}/v1/projects/demo-tamara/databases/(default)/documents`;
const owner = { authorization: "Bearer owner" };
// Hebrew letters, not digits: digits are isolated in <bdi> on the page, which would split them in the HTML.
const run = String(Date.now() % 100000)
  .split("")
  .map((d) => "אבגדהוזחטי"[Number(d)])
  .join("");
const STORY = `סיפור בדיקה ${run}. פסקה ראשונה.`;
const STORY_2 = "פסקה שנייה של הסיפור.";
const QUESTION = `שאלת בדיקה ${run}?`;
const ANSWER = "תשובת בדיקה, עם שורה אחת.";
const SHIPPED_STORY_START = "היי, אני תמרה, נעים מאוד. את האהבה לעיצוב";

async function firestoreDoc(request: APIRequestContext, path: string) {
  const res = await request.get(`${DOCS}/${path}`, { headers: owner });
  return res.ok() ? ((await res.json()).fields as Record<string, Record<string, unknown>>) : null;
}

async function restoreShippedCopy(page: Page) {
  for (const p of ["about", "faq"]) await page.request.delete(`${DOCS}/content/${p}`, { headers: owner });
  const res = await page.request.post("/api/admin/revalidate", { headers: { origin: ORIGIN }, data: { content: ["about", "faq"] } });
  expect(res.status()).toBe(200);
}

test.describe.configure({ mode: "serial" });
test.beforeEach(async ({ page }) => {
  await signInAs(page, "owner@example.test");
});

test("the shipped copy: /faq shows only the answered questions, with matching structured data", async ({ page, playwright }) => {
  await restoreShippedCopy(page);
  const visitor = await playwright.request.newContext({ baseURL: ORIGIN });
  const html = await (await visitor.get("/faq")).text();
  expect(html).toContain("כמה זמן לוקח להכין פריט?");
  expect(html).not.toContain("איך משלמים?");
  expect(html).not.toContain("התשובה תתווסף בקרוב");
  const ld = JSON.parse(/<script type="application\/ld\+json">(.*?)<\/script>/.exec(html.replaceAll("\\u003c", "<"))?.[1] ?? "null");
  expect(ld?.["@type"]).toBe("FAQPage");
  expect(ld.mainEntity.map((q: { name: string }) => q.name)).toEqual(["כמה זמן לוקח להכין פריט?", "אפשר לבחור כל גוון?", "אפשר להוסיף שם או הקדשה?"]);
  await visitor.dispose();
});

test("edit the story and add an answered question; both show on the site within the minute", async ({ page, playwright }) => {
  const visitor = await playwright.request.newContext({ baseURL: ORIGIN });
  // Start from the shipped copy (a dev server's cache can outlive an interrupted earlier run), and visit the
  // pages first, so the public pages and the content cache hold it.
  await restoreShippedCopy(page);
  await expect.poll(async () => (await (await visitor.get("/about")).text()).includes(SHIPPED_STORY_START), { timeout: 15_000 }).toBe(true);
  expect(await (await visitor.get("/faq")).text()).not.toContain(QUESTION);

  try {
    await page.goto("/admin/more");
    await expect(page.getByRole("heading", { level: 1, name: "עוד" })).toBeVisible({ timeout: 30_000 });
    await page.getByRole("link", { name: /תוכן האתר/ }).click();
    await expect(page.getByRole("heading", { level: 1, name: "תוכן האתר" })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole("button", { name: "הכל שמור" })).toBeDisabled();
    await expectNoAxeViolations(page);
    await expect(page.getByRole("region", { name: "הסיפור שלי" }).getByRole("link", { name: /לראות באתר/ })).toHaveAttribute("href", "/about");

    await page.getByLabel("הסיפור", { exact: true }).fill(`${STORY}\n\n${STORY_2}`);
    await expect(page.getByRole("button", { name: /^לנוסח המקורי\s*: הסיפור$/ })).toBeVisible();

    // A new question starts empty and takes focus; saving it empty is refused with a summary that leads to it.
    await page.getByRole("button", { name: "להוסיף שאלה" }).click();
    const question = page.getByLabel("שאלה", { exact: true }).last();
    await expect(question).toBeFocused();
    await page.getByRole("button", { name: "לשמור את התוכן" }).click();
    const summary = page.getByTestId("error-summary");
    await expect(summary).toContainText("שאלות נפוצות, שאלה 13, השאלה: צריך למלא את השדה");
    await expectNoAxeViolations(page);

    await question.fill(QUESTION);
    await page.getByLabel("תשובה", { exact: true }).last().fill(ANSWER);
    await expect(summary).toHaveCount(0);

    // Reordering with buttons keeps focus on the moved question's control.
    const up = page.getByRole("button", { name: `להזיז למעלה: ${QUESTION}` });
    await up.click();
    await expect(up).toBeFocused();
    await expect(page.getByRole("heading", { level: 3, name: "שאלה 12" }).locator("xpath=ancestor::li[1]").getByLabel("שאלה", { exact: true })).toHaveValue(QUESTION);
    await expectNoAxeViolations(page);

    await page.getByRole("button", { name: "לשמור את התוכן" }).click();
    await expect(page.getByTestId("toast").filter({ hasText: "התוכן נשמר" })).toBeVisible();

    // Stored as overrides of the shipped copy, with a change-log entry.
    await expect.poll(async () => (await firestoreDoc(page.request, "content/about"))?.story).toEqual({ stringValue: `${STORY}\n\n${STORY_2}` });
    const about = await firestoreDoc(page.request, "content/about");
    expect(about?.materials).toBeUndefined();
    await expect.poll(async () => JSON.stringify(await firestoreDoc(page.request, "content/faq"))).toContain(QUESTION);

    // Well inside the 60-second cache: the story as two paragraphs, the question and its answer.
    const started = Date.now();
    await expect.poll(async () => (await (await visitor.get("/about")).text()).includes(STORY), { timeout: 15_000 }).toBe(true);
    await expect.poll(async () => (await (await visitor.get("/faq")).text()).includes(QUESTION), { timeout: 15_000 }).toBe(true);
    expect(Date.now() - started).toBeLessThan(30_000);

    await page.goto("/about");
    await expect(page.getByTestId("story").locator("p")).toHaveText([STORY, STORY_2]);
    await page.goto("/faq");
    await page.getByText(QUESTION).click();
    await expect(page.getByText(ANSWER)).toBeVisible();
    const faqHtml = await (await visitor.get("/faq")).text();
    expect(faqHtml).not.toContain("איך משלמים?");
    expect(faqHtml).toContain(`"name":"${QUESTION}"`);
  } finally {
    await restoreShippedCopy(page);
  }
  // Visited again, so the cache holds the shipped copy for the specs that follow.
  await expect.poll(async () => (await (await visitor.get("/about")).text()).includes(SHIPPED_STORY_START), { timeout: 15_000 }).toBe(true);
  await expect.poll(async () => (await (await visitor.get("/faq")).text()).includes(QUESTION), { timeout: 15_000 }).toBe(false);
  await visitor.dispose();
});
