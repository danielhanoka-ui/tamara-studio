import { expect, test } from "@playwright/test";
import { codeOf, gotoReady, expectNoAxeViolations, interceptWhatsApp, leaveAndReturn, nextWhatsAppUrl, randomToken, tokenFrom, waitForInquiry } from "./inquiry-helpers";
import { signInAs } from "./session-helpers";

/** The WhatsApp hand-off at 360px (docs/01 section 1.7). Uses the seeded sample products. */

const SITE = "http://localhost:3000";

test.describe("ask on WhatsApp from a product", () => {
  test("opens wa.me with the spec message, and the code resolves to the shared inquiry page", async ({ page, request }) => {
    const wa = await interceptWhatsApp(page);
    await gotoReady(page, "/dev/inquiry");
    await expect(page.getByText("בלי התחייבות.").first()).toBeVisible();
    await expectNoAxeViolations(page);

    await page.getByRole("button", { name: "לשאול את תמרה בוואטסאפ" }).click();
    const url = await nextWhatsAppUrl(wa, 1);
    expect(url.origin + url.pathname).toBe("https://wa.me/972526595978");
    const text = url.searchParams.get("text")!;
    const token = tokenFrom(text);
    expect(text).toBe(`היי תמרה 😊\nראיתי באתר: מגש אפוקסי עגול\nגוון: כחול ים עם עלי זהב · הקדשה: ״משפחת כהן״\n${SITE}/i/${token}`);

    await waitForInquiry(request, token);
    const res = await page.goto(`/i/${token}`);
    expect(res?.status()).toBe(200);
    expect(res?.headers()["cache-control"]).toContain("no-store");
    // People see the short code; the long token is only in the address.
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(`פנייה ${codeOf(token)}`);
    // The short code alone opens nothing: it is not the key.
    expect((await request.get(`/i/${codeOf(token)}`)).status()).toBe(404);
    const item = page.getByTestId("inquiry-item");
    await expect(item).toHaveCount(1);
    await expect(item.getByRole("link", { name: "מגש אפוקסי עגול" })).toHaveAttribute("href", "/p/round-epoxy-tray");
    await expect(item).toContainText("כחול ים עם עלי זהב");
    await expect(item).toContainText("״משפחת כהן״");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    // A visitor gets no admin link; the details block is only for custom and events requests.
    await expect(page.getByRole("link", { name: "לפתוח באזור הניהול" })).toHaveCount(0);
    await expect(page.getByTestId("inquiry-details")).toHaveCount(0);
    await expectNoAxeViolations(page);

    // Signed in as Tamara (or support), the same page links to the inquiry in the admin, and stays no-store.
    for (const email of ["owner@example.test", "support@example.test"]) {
      await signInAs(page, email);
      const again = await page.goto(`/i/${token}`);
      expect(again?.headers()["cache-control"]).toContain("no-store");
      await expect(page.getByRole("link", { name: "לפתוח באזור הניהול" })).toHaveAttribute("href", `/admin/inquiries/${token}`);
    }
    await expectNoAxeViolations(page);
  });

  test("a chat preview bot gets Open Graph tags in the head, with the product image", async ({ page, request }) => {
    const wa = await interceptWhatsApp(page);
    await gotoReady(page, "/dev/inquiry");
    await page.getByRole("button", { name: "לשאול את תמרה בוואטסאפ" }).click();
    const token = tokenFrom((await nextWhatsAppUrl(wa, 1)).searchParams.get("text")!);
    await waitForInquiry(request, token);

    const res = await request.get(`/i/${token}`, { headers: { "user-agent": "WhatsApp/2.24.1 A" } });
    const head = (await res.text()).split("</head>")[0]!;
    expect(head).toContain('property="og:title" content="מגש אפוקסי עגול"');
    expect(head).toMatch(/property="og:image" content="[^"]*\/graphics\/sample\/product-1\.svg"/);
    expect(head).toMatch(/name="robots" content="noindex, nofollow/);
  });

  test("coming back to the tab shows the after panel, and resending reuses the same code", async ({ page }) => {
    const wa = await interceptWhatsApp(page);
    await gotoReady(page, "/dev/inquiry");
    const button = page.getByRole("button", { name: "לשאול את תמרה בוואטסאפ" });
    await button.click();
    const first = (await nextWhatsAppUrl(wa, 1)).searchParams.get("text")!;

    await leaveAndReturn(page);
    const panel = page.getByRole("dialog", { name: "ההודעה מוכנה אצלך בוואטסאפ" });
    await expect(panel).toBeVisible();
    await expect(panel).toContainText("אם לא נשלחה, אפשר לשלוח שוב.");
    await expect(panel).toContainText("אני בודקת זמינות.");
    await expect(panel).toContainText(codeOf(tokenFrom(first)));
    await expectNoAxeViolations(page);

    await panel.getByRole("button", { name: "לשלוח שוב" }).click();
    expect((await nextWhatsAppUrl(wa, 2)).searchParams.get("text")).toBe(first);
    // A second click on the main button with the same items does not start a second inquiry.
    await button.click();
    expect((await nextWhatsAppUrl(wa, 3)).searchParams.get("text")).toBe(first);
  });
});

test.describe("my list", () => {
  test("is empty at first, with the spec wording", async ({ page }) => {
    await page.goto("/list");
    await expect(page.getByText("עוד לא שמרת כלום. לב קטן על פריט שומר אותו כאן")).toBeVisible();
    await expectNoAxeViolations(page);
  });

  test("three saved items go out as one message and one inquiry", async ({ page, request }) => {
    const wa = await interceptWhatsApp(page);
    await gotoReady(page, "/dev/inquiry");
    const hearts = page.getByRole("button", { name: /^לשמור ברשימה:/ });
    await expect(hearts).toHaveCount(3);
    for (let i = 0; i < 3; i++) {
      await hearts.nth(i).click();
      await expect(hearts.nth(i)).toHaveAttribute("aria-pressed", "true");
    }

    await page.goto("/list");
    const rows = page.getByTestId("list-row");
    await expect(rows).toHaveCount(3);
    await rows.nth(1).getByLabel("הערה לתמרה (לא חובה)").fill("למתנה לאמא");
    await expectNoAxeViolations(page);

    // Survives a reload: it is in localStorage.
    await page.reload();
    await expect(rows).toHaveCount(3);
    await expect(rows.nth(1).getByLabel("הערה לתמרה (לא חובה)")).toHaveValue("למתנה לאמא");

    await page.getByRole("button", { name: "לשלוח את כל הרשימה לתמרה" }).click();
    const text = (await nextWhatsAppUrl(wa, 1)).searchParams.get("text")!;
    const token = tokenFrom(text);
    expect(text.split("\n")).toEqual([
      "היי תמרה 😊",
      "ראיתי באתר כמה דברים שאהבתי:",
      "• מגש אפוקסי עגול · גוון: ירוק מרווה",
      "• סט תחתיות אפוקסי · גוון: ירוק מרווה · הערה: למתנה לאמא",
      "• אגרטל גבס קטן · גוון: ירוק מרווה",
      `${SITE}/i/${token}`,
    ]);

    await waitForInquiry(request, token);
    await page.goto(`/i/${token}`);
    await expect(page.getByTestId("inquiry-item")).toHaveCount(3);
    await expect(page.getByTestId("inquiry-item").nth(1)).toContainText("למתנה לאמא");

    // Removing works and the heart follows.
    await page.goto("/list");
    await rows.first().getByRole("button", { name: /^להסיר מהרשימה/ }).click();
    await expect(rows).toHaveCount(2);
  });

  test("send a hint falls back to wa.me without a recipient when there is no share sheet", async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, "share", { configurable: true, value: undefined }));
    const wa = await interceptWhatsApp(page);
    await gotoReady(page, "/dev/inquiry");
    await page.getByRole("button", { name: /^לשמור ברשימה:/ }).first().click();
    await page.goto("/list");
    await page.getByRole("button", { name: "לשלוח רמז" }).click();
    const url = await nextWhatsAppUrl(wa, 1);
    expect(url.origin + url.pathname).toBe("https://wa.me/");
    expect(url.searchParams.get("text")!.split("\n")).toEqual([
      "רמז קטן, בלי לחץ 🙂",
      "שמרתי משהו מהסטודיו של תמרה, למקרה שמחפשים לי מתנה:",
      "• מגש אפוקסי עגול",
      `${SITE}/p/round-epoxy-tray`,
    ]);
  });

  test("still works, in memory, when localStorage is unavailable", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, "localStorage", {
        configurable: true,
        get() {
          throw new DOMException("blocked", "SecurityError");
        },
      });
    });
    await gotoReady(page, "/dev/inquiry");
    const heart = page.getByRole("button", { name: /^לשמור ברשימה:/ }).first();
    await heart.click();
    await expect(heart).toHaveAttribute("aria-pressed", "true");
  });

  test("shows the storage notice on the list page when localStorage is unavailable", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, "localStorage", {
        configurable: true,
        get() {
          throw new DOMException("blocked", "SecurityError");
        },
      });
    });
    await page.goto("/list");
    await expect(page.getByText("הדפדפן הזה לא מאפשר לשמור את הרשימה")).toBeVisible();
    await expect(page.getByText("עוד לא שמרת כלום.")).toBeVisible();
  });
});

test.describe("in-app browser", () => {
  test.use({
    userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36 Instagram 300.0.0.0",
    permissions: ["clipboard-read", "clipboard-write"],
  });

  test("tries whatsapp:// and, if the page is still there after 1.5s, offers to copy the message", async ({ page }) => {
    const wa = await interceptWhatsApp(page);
    await gotoReady(page, "/dev/inquiry");
    await page.getByRole("button", { name: "לשאול את תמרה בוואטסאפ" }).click();
    const panel = page.getByRole("dialog", { name: "וואטסאפ לא נפתח מכאן" });
    await expect(panel).toBeVisible({ timeout: 5000 });
    expect(wa).toHaveLength(0); // the app scheme was tried, not wa.me
    const message = await panel.getByLabel("ההודעה").inputValue();
    expect(message).toMatch(/^היי תמרה 😊\nראיתי באתר: מגש אפוקסי עגול\n/);
    await panel.getByRole("button", { name: "להעתיק את ההודעה" }).click();
    await expect(panel.getByText("ההודעה הועתקה.")).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(message);
    await expectNoAxeViolations(page);
  });
});

test.describe("shared inquiry page and endpoint", () => {
  test("unknown and malformed tokens, and bare short codes, are a real 404, marked noindex", async ({ page }) => {
    const unknown = await page.goto(`/i/${randomToken()}`);
    expect(unknown?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("לא מצאנו את הפנייה הזו");
    await expectNoAxeViolations(page);
    for (const bad of ["TM-2222", "not-a-code", "TM-0000", "TM-2222-22222222222222222", "tm-2222-222222222222222222"]) {
      expect((await page.goto(`/i/${bad}`))?.status(), bad).toBe(404);
    }
  });

  test("an inquiry Tamara typed in herself has no public page", async ({ page, request }) => {
    // Created through the admin (source "manual"), then looked up by its id at the public address.
    await signInAs(page);
    await page.goto("/admin/inquiries/new");
    await page.getByLabel("שם הלקוח").fill("בדיקה ידנית");
    await page.getByLabel("טלפון").fill("050-123 4567");
    await page.getByLabel("פריט").fill("מגש");
    await page.getByRole("button", { name: "לשמור פנייה" }).click();
    await expect(page).toHaveURL(/\/admin\/inquiries\/TM-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{18}$/);
    const id = page.url().split("/").pop()!;
    await expect(page.getByRole("heading", { level: 1 })).toContainText(codeOf(id));
    expect((await request.get(`/i/${id}`)).status()).toBe(404);
  });

  test("the endpoint validates, caps size, trusts the catalog over the browser, and is idempotent", async ({ request }) => {
    const token = randomToken();
    const post = (data: string, type = "text/plain;charset=UTF-8") => request.post("/api/inquiries", { data, headers: { "content-type": type } });

    expect((await post("{nope")).status()).toBe(400);
    expect((await post(JSON.stringify({ token: "bad", source: "product", items: [] }))).status()).toBe(400);
    // The short code alone is not accepted: the browser must send the full token.
    expect((await post(JSON.stringify({ code: codeOf(token), source: "product", items: [{ productName: "x", choices: {}, qty: 1 }] }))).status()).toBe(400);
    expect((await post("x".repeat(20_000))).status()).toBe(413);
    expect((await post("{}", "application/x-www-form-urlencoded")).status()).toBe(415);
    expect((await request.post("/api/inquiries", { data: "{}", headers: { origin: "https://evil.example", "content-type": "text/plain" } })).status()).toBe(403);

    const beacon = {
      token,
      source: "product",
      device: "mobile",
      items: [
        { productId: "round-tray", productName: "שם מזויף", productSlug: "evil", choices: { גוון: "כחול ים" }, qty: 1 },
        { productId: "draft-bowl", productName: "קערה", productSlug: "draft-bowl", choices: {}, qty: 1 },
      ],
    };
    const created = await post(JSON.stringify(beacon));
    expect(created.status()).toBe(201);
    // "Send again": the same inquiry under the same token is acknowledged and changes nothing.
    expect((await post(JSON.stringify(beacon))).status()).toBe(200);
    // A different inquiry under a taken token is refused, never stored or merged, never reported as stored.
    const clash = await post(JSON.stringify({ ...beacon, items: [{ productName: "פריט חלופי לבדיקה", choices: {}, qty: 1 }] }));
    expect(clash.status()).toBe(409);
    expect(await clash.json()).toEqual({ error: "conflict" });

    const page = await (await request.get(`/i/${token}`)).text();
    expect(page).toContain("מגש אפוקסי עגול");
    expect(page).not.toContain("שם מזויף");
    expect(page).not.toContain("/p/evil");
    expect(page).not.toContain("/p/draft-bowl"); // a draft product is not linked
    expect(page).not.toContain("פריט חלופי לבדיקה"); // the repeat did not overwrite
  });
});
