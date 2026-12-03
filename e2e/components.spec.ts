import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

/** T005: the design-system showcase passes axe and its interactive components work from the keyboard. */

test.beforeEach(async ({ page }) => {
  await page.goto("/dev/components");
});

test("showcase is not indexed and has no axe violations", async ({ page }) => {
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]).analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
});

test("no horizontal page scroll at 360px", async ({ page }) => {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test("colour drops: one tab stop, arrows move and select in visual order, expander reveals more", async ({ page }) => {
  const group = page.getByRole("radiogroup", { name: /^גוון:/ });
  const sea = group.getByRole("radio", { name: "כחול ים" });
  const blush = group.getByRole("radio", { name: "ורוד סומק" });
  await expect(sea).toHaveAttribute("aria-checked", "true");
  await expect(group.getByRole("radio")).toHaveCount(6);

  // Only the chosen swatch is in the tab order.
  await expect(group.locator('[role="radio"][tabindex="0"]')).toHaveCount(1);

  await sea.focus();
  // RTL: ArrowLeft is "forward".
  await page.keyboard.press("ArrowLeft");
  await expect(blush).toBeFocused();
  await expect(blush).toHaveAttribute("aria-checked", "true");
  await expect(sea).toHaveAttribute("aria-checked", "false");
  await expect(page.getByText("גוון: ורוד סומק")).toBeVisible();

  await page.keyboard.press("ArrowRight");
  await expect(sea).toBeFocused();
  await expect(sea).toHaveAttribute("aria-checked", "true");

  await page.keyboard.press("End");
  await expect(group.getByRole("radio", { name: "אפור פחם" })).toHaveAttribute("aria-checked", "true");

  // Tab leaves the group in one step, onto the expander.
  await page.keyboard.press("Tab");
  const more = page.getByRole("button", { name: /עוד גוונים/ });
  await expect(more).toBeFocused();
  await expect(more).toHaveAttribute("aria-expanded", "false");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: /פחות גוונים/ })).toHaveAttribute("aria-expanded", "true");
  await expect(group.getByRole("radio")).toHaveCount(9);

  // An unavailable colour is announced as disabled and is skipped by the arrows.
  const plum = group.getByRole("radio", { name: /סגול שזיף/ });
  await expect(plum).toHaveAttribute("aria-disabled", "true");
  await group.getByRole("radio", { name: "אפור פחם" }).focus();
  await page.keyboard.press("ArrowLeft");
  await expect(group.getByRole("radio", { name: "עלי זהב" })).toBeFocused();
  await expect(plum).toHaveAttribute("aria-checked", "false");
});

test("accordion: 56px headers, Enter and Space toggle", async ({ page }) => {
  const summary = page.locator("summary", { hasText: "אפשר לבחור כל גוון?" });
  const details = summary.locator("..");
  const box = await summary.boundingBox();
  expect(box?.height ?? 0).toBeGreaterThanOrEqual(56);

  await expect(details).not.toHaveAttribute("open");
  await summary.focus();
  await page.keyboard.press("Enter");
  await expect(details).toHaveAttribute("open", "");
  await expect(page.getByText("מתוך לוח הגוונים שלי")).toBeVisible();
  await page.keyboard.press("Space");
  await expect(details).not.toHaveAttribute("open");

  // Exclusive group: opening one closes the other.
  const material = page.locator("summary", { hasText: "חומר ומידות" });
  const care = page.locator("summary", { hasText: "טיפול ושמירה" });
  await material.focus();
  await page.keyboard.press("Enter");
  await expect(material.locator("..")).toHaveAttribute("open", "");
  await care.focus();
  await page.keyboard.press("Enter");
  await expect(care.locator("..")).toHaveAttribute("open", "");
  await expect(material.locator("..")).not.toHaveAttribute("open");
});

test("QR dialog: opens modal, traps focus, Escape closes and returns focus", async ({ page }) => {
  const trigger = page.getByRole("button", { name: "לפתוח את חלון ה־QR" });
  await trigger.focus();
  await page.keyboard.press("Enter");

  const dialog = page.getByRole("dialog", { name: "להמשיך בטלפון" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("img", { name: /QR/ })).toBeVisible();

  // Focus starts inside and Tab never leaves the dialog.
  const inside = () => page.evaluate(() => !!document.activeElement?.closest("dialog"));
  expect(await inside()).toBe(true);
  for (let i = 0; i < 5; i++) {
    await page.keyboard.press("Tab");
    expect(await inside()).toBe(true);
  }
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press("Shift+Tab");
    expect(await inside()).toBe(true);
  }

  const axe = await new AxeBuilder({ page }).include("dialog").analyze();
  expect(axe.violations.map((v) => v.id)).toEqual([]);

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();

  // The close button works too.
  await page.keyboard.press("Enter");
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "סגירה" }).click();
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("dedication field counts characters and announces when few remain", async ({ page }) => {
  const input = page.getByRole("textbox", { name: /^הקדשה/ });
  await input.fill("משפחת כהן");
  await expect(page.getByText("9/24")).toBeVisible();
  // Quiet while there is room; announced once few characters remain.
  await expect(page.locator('[aria-live="polite"]', { hasText: "נשארו 4 תווים" })).toHaveCount(0);
  await input.fill("משפחת כהן היקרה מאוד");
  await expect(page.getByText("20/24")).toBeVisible();
  await expect(page.locator('[aria-live="polite"]', { hasText: "נשארו 4 תווים" })).toHaveCount(1);
  // The live preview shows the text.
  await expect(page.getByRole("figure").getByText("משפחת כהן היקרה מאוד")).toBeVisible();
});

test("heart toggle and filter chips expose their state", async ({ page }) => {
  const heart = page.getByRole("button", { name: "לשמור ברשימה: מגש אפוקסי עגול" }).first();
  await expect(heart).toHaveAttribute("aria-pressed", "false");
  await heart.click();
  await expect(heart).toHaveAttribute("aria-pressed", "true");

  const chip = page.getByRole("group", { name: "סינון הקטלוג" }).getByRole("button", { name: /מגשים/ });
  await expect(chip).toHaveAttribute("aria-pressed", "false");
  await chip.focus();
  await page.keyboard.press("Space");
  await expect(chip).toHaveAttribute("aria-pressed", "true");
});

test("sticky bar sits at the bottom with the full WhatsApp label", async ({ page }) => {
  const bar = page.getByRole("region", { name: "פעולות מוצר" });
  await expect(bar).toBeVisible();
  await expect(bar.getByRole("link", { name: "לשאול את תמרה בוואטסאפ" })).toBeVisible();
  const box = await bar.boundingBox();
  const vh = page.viewportSize()?.height ?? 0;
  expect(Math.round((box?.y ?? 0) + (box?.height ?? 0))).toBe(vh);
});

/* The block and the print (docs/02 section 2.7): the same components on all five grounds. */

const grounds = ["paper", "dark", "blush", "burgundy", "action"] as const;

test("every ground is shown, and text contrast passes on each with the textures switched off", async ({ page }) => {
  for (const g of grounds) await expect(page.getByTestId(`ground-${g}`)).toHaveClass(new RegExp(`band-${g}`));
  // axe cannot measure text over a band's texture pseudo-elements (it reports them as "incomplete"), so measure the
  // flat grounds: the textures are low-opacity specks and the contract's ratios are for the flat inks.
  await page.addStyleTag({ content: ".ui-band::before, .ui-band::after { content: none !important; }" });
  const results = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
  // It really measured the page (with the textures on, nearly every node is "incomplete")...
  expect(results.passes.flatMap((v) => v.nodes).length).toBeGreaterThan(300);
  // ...and the only text it could not measure is chips scrolled out of view inside the filter row.
  const unmeasured = results.incomplete.flatMap((v) => v.nodes).filter((n) => !n.target.join(" ").includes("ui-chip"));
  expect(unmeasured.map((n) => n.target.join(" "))).toEqual([]);
});

test("focus ring: 3px, offset 3px, in the ground's focus colour on every ground", async ({ page }) => {
  const expected: Record<(typeof grounds)[number], string> = {
    paper: "rgb(57, 16, 18)",
    blush: "rgb(57, 16, 18)",
    dark: "rgb(200, 142, 144)",
    burgundy: "rgb(254, 247, 246)",
    action: "rgb(57, 16, 18)",
  };
  for (const g of grounds) {
    const band = page.getByTestId(`ground-${g}`);
    for (const target of [band.locator(".ui-btn-primary").first(), band.getByRole("link", { name: "לעצב משהו משלך" }), band.getByRole("textbox")]) {
      await target.focus();
      const ring = await target.evaluate((el) => {
        const s = getComputedStyle(el);
        return { visible: el.matches(":focus-visible"), width: s.outlineWidth, style: s.outlineStyle, offset: s.outlineOffset, color: s.outlineColor };
      });
      expect(ring, g).toEqual({ visible: true, width: "3px", style: "solid", offset: "3px", color: expected[g] });
    }
  }
});

test("primary button: block 3px off register at rest, in register on hover; nothing rounded or shadowed", async ({ page }) => {
  for (const g of grounds) {
    const btn = page.getByTestId(`ground-${g}`).getByRole("link", { name: "לראות את העבודות" });
    await btn.scrollIntoViewIfNeeded();
    const rest = await btn.evaluate((el) => {
      const s = getComputedStyle(el);
      const a = getComputedStyle(el, "::after");
      return { top: a.top, outline: a.borderTopStyle, radius: s.borderTopLeftRadius, shadow: s.boxShadow, height: el.getBoundingClientRect().height };
    });
    expect(rest, g).toEqual({ top: "-3px", outline: "solid", radius: "2px", shadow: "none", height: 50 });
    await btn.hover();
    await expect.poll(() => btn.evaluate((el) => getComputedStyle(el, "::after").top), { message: g }).toBe("0px");
  }
});

test("numerals keep two digits on one line on every ground", async ({ page }) => {
  const numerals = page.locator(".ui-numeral");
  expect(await numerals.count()).toBeGreaterThan(10);
  const bad = await numerals.evaluateAll((els) =>
    els
      .map((el) => ({ n: el.getAttribute("data-n"), h: el.getBoundingClientRect().height, fs: parseFloat(getComputedStyle(el).fontSize), color: getComputedStyle(el, "::before").color, bg: getComputedStyle(el.closest(".ui-band") ?? document.body).backgroundColor }))
      .filter((x) => x.n?.length !== 2 || x.h > x.fs * 1.2 || x.color === x.bg),
  );
  expect(bad).toEqual([]);
});

test("plate corners mirror in RTL: top inline-start is on the right, bottom inline-end on the left", async ({ page }) => {
  const plate = page.locator("#plate .ui-plate").first();
  const [frame, start, end] = await Promise.all([
    plate.locator(".ui-plate-frame").boundingBox(),
    plate.locator('[data-at="start"]').boundingBox(),
    plate.locator('[data-at="end"]').boundingBox(),
  ]);
  expect(frame && start && end).toBeTruthy();
  expect(start!.x + start!.width).toBeGreaterThan(frame!.x + frame!.width - 4);
  expect(end!.x).toBeLessThan(frame!.x + 4);
  expect(await plate.getByText("תמונה לדוגמה").count()).toBe(1);
});

test("error summary takes focus after a failed submit and each error clears when its field is fixed", async ({ page }) => {
  await page.getByRole("button", { name: "לשלוח לבדיקה" }).click();
  const summary = page.getByTestId("error-summary");
  await expect(summary).toBeFocused();
  await expect(summary.getByRole("link")).toHaveCount(3);
  await summary.getByRole("link", { name: "צריך לכתוב שם" }).click();
  const name = page.getByRole("textbox", { name: /^שם$/ });
  await expect(name).toBeFocused();
  await expect(name).toHaveAttribute("aria-invalid", "true");
  await name.fill("תמר");
  await expect(name).not.toHaveAttribute("aria-invalid", "true");
  await expect(summary.getByRole("link")).toHaveCount(2);
  await expect(page.getByRole("textbox", { name: /^טלפון/ })).toHaveAttribute("dir", "ltr");
});

test("prints: the wrapper is one labelled image and never carries a stacking context", async ({ page }) => {
  const prints = page.locator(".ui-print");
  expect(await prints.count()).toBeGreaterThan(2);
  const bad = await prints.evaluateAll((els) =>
    els
      .map((el) => {
        const s = getComputedStyle(el);
        return { label: el.getAttribute("aria-label"), role: el.getAttribute("role"), transform: s.transform, opacity: s.opacity, z: s.zIndex, filter: s.filter, isolation: s.isolation, mask: s.maskImage };
      })
      .filter((x) => x.role !== "img" || !x.label || x.transform !== "none" || x.opacity !== "1" || x.z !== "auto" || x.filter !== "none" || x.isolation !== "auto" || x.mask !== "none"),
  );
  expect(bad).toEqual([]);
});

test.describe("with reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("nothing animates or transitions, and every print layer is fully shown", async ({ page }) => {
    const moving = await page.evaluate(() =>
      [...document.querySelectorAll("body *")]
        .filter((el) => {
          const s = getComputedStyle(el);
          return s.animationName !== "none" || s.transitionDuration.split(",").some((d) => parseFloat(d) > 0);
        })
        .map((el) => el.className.toString().slice(0, 60)),
    );
    expect(moving).toEqual([]);
    const masked = await page.locator(".ui-print-layer").evaluateAll((els) => els.filter((el) => getComputedStyle(el).maskImage !== "none").length);
    expect(masked).toBe(0);
  });
});

test.describe("at 320px", () => {
  test.use({ viewport: { width: 320, height: 720 } });

  test("no horizontal page scroll", async ({ page }) => {
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
