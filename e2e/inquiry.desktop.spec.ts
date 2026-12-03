import { expect, test } from "@playwright/test";
import { codeOf, tokenFrom, gotoReady, expectNoAxeViolations, interceptWhatsApp, leaveAndReturn, nextWhatsAppUrl, waitForInquiry } from "./inquiry-helpers";

/** On a computer the button opens a QR dialog instead of leaving the page (docs/01 section 1.7.5). */

test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "desktop-only behaviour");
});

test("shows a QR code of the wa.me link and offers WhatsApp Web", async ({ page, request }) => {
  const wa = await interceptWhatsApp(page);
  await gotoReady(page, "/dev/inquiry");
  const button = page.getByRole("button", { name: "לשאול את תמרה בוואטסאפ" });
  await button.click();

  const dialog = page.getByRole("dialog", { name: "ממשיכים בטלפון" });
  await expect(dialog).toBeVisible();
  expect(wa).toHaveLength(0); // the page did not leave

  const web = dialog.getByRole("link", { name: "להמשיך ב־WhatsApp Web" });
  const webUrl = new URL((await web.getAttribute("href"))!);
  expect(webUrl.origin + webUrl.pathname).toBe("https://web.whatsapp.com/send");
  expect(webUrl.searchParams.get("phone")).toBe("972526595978");
  const text = webUrl.searchParams.get("text")!;
  expect(text).toMatch(/^היי תמרה 😊\nראיתי באתר: מגש אפוקסי עגול\nגוון: כחול ים עם עלי זהב · הקדשה: ״משפחת כהן״\nhttp:\/\/localhost:3000\/i\/TM-/);

  const qr = dialog.getByTestId("qr-code");
  await expect(qr).toHaveAttribute("data-value", `https://wa.me/972526595978?text=${encodeURIComponent(text)}`);
  const img = qr.getByRole("img", { name: "קוד QR שפותח את ההודעה לתמרה בוואטסאפ בטלפון" });
  await expect(img).toHaveAttribute("src", /^data:image\/png;base64,/);
  expect(await img.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(100);

  const token = tokenFrom(text);
  await expect(dialog).toContainText(codeOf(token));
  await expect(dialog).not.toContainText(token); // the secret part stays in the link only
  await expectNoAxeViolations(page);

  // The beacon went out on the click, so the link in the message already works.
  await waitForInquiry(request, token);

  // Escape closes and focus returns to the button.
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(button).toBeFocused();
});

test("after continuing in WhatsApp Web, coming back shows the after panel", async ({ page }) => {
  const wa = await interceptWhatsApp(page);
  await gotoReady(page, "/dev/inquiry");
  await page.getByRole("button", { name: "לשאול את תמרה בוואטסאפ" }).click();
  // The intercepted navigation answers 204, so no new tab is created; the recorded URL is the evidence.
  await page.getByRole("link", { name: "להמשיך ב־WhatsApp Web" }).click();
  const url = await nextWhatsAppUrl(wa, 1);
  expect(url.hostname).toBe("web.whatsapp.com");

  await leaveAndReturn(page);
  await expect(page.getByRole("dialog", { name: "ההודעה מוכנה אצלך בוואטסאפ" })).toBeVisible();
});
