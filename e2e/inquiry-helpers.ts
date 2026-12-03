import AxeBuilder from "@axe-core/playwright";
import { expect, type APIRequestContext, type Page } from "@playwright/test";

/**
 * Stops every jump to WhatsApp before it leaves the browser and records where it was going. A 204 answer
 * to a navigation leaves the current page in place, as when the WhatsApp app takes over on a phone.
 */
export async function interceptWhatsApp(page: Page): Promise<string[]> {
  const urls: string[] = [];
  await page.context().route(/^https:\/\/(wa\.me|web\.whatsapp\.com)\//, async (route) => {
    urls.push(route.request().url());
    await route.fulfill({ status: 204 });
  });
  return urls;
}

export async function nextWhatsAppUrl(urls: string[], count: number): Promise<URL> {
  await expect.poll(() => urls.length, { message: "a WhatsApp navigation" }).toBeGreaterThanOrEqual(count);
  return new URL(urls[count - 1]!);
}

/** The inquiry token at the end of the message link: `TM-XXXX-` and 18 random characters. */
export function tokenFrom(text: string): string {
  const m = /\/i\/(TM-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{18})$/.exec(text);
  if (!m) throw new Error(`no inquiry link at the end of: ${text}`);
  return m[1]!;
}

/** The short code people see: the token's first seven characters. */
export const codeOf = (token: string) => token.slice(0, 7);

/** A fresh, valid inquiry token, as the browser would draw it. */
export function randomToken(): string {
  const alphabet = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
  const pick = (n: number) => Array.from({ length: n }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join("");
  return `TM-${pick(4)}-${pick(18)}`;
}

/** Opens a page and waits until the WhatsApp button is hydrated, so a click is never lost. */
export async function gotoReady(page: Page, path: string) {
  await page.goto(path);
  await page.locator('[data-testid="ask-on-whatsapp"][data-hydrated]').first().waitFor();
}

/** The beacon is fire-and-forget; wait until the server has stored it. */
export async function waitForInquiry(request: APIRequestContext, token: string) {
  await expect.poll(async () => (await request.get(`/i/${token}`)).status(), { timeout: 15_000 }).toBe(200);
}

/** As if the visitor went to WhatsApp and came back to this tab. */
export async function leaveAndReturn(page: Page) {
  await page.evaluate(() => {
    const set = (v: DocumentVisibilityState) => {
      Object.defineProperty(document, "visibilityState", { configurable: true, get: () => v });
      document.dispatchEvent(new Event("visibilitychange"));
    };
    set("hidden");
    set("visible");
  });
}

export async function expectNoAxeViolations(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
}
