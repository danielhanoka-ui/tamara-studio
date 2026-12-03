import { describe, expect, it, vi } from "vitest";
import { createTracker, loadAnalytics, pageLocationFor, revokeAnalytics, shouldLoadAnalytics, validMeasurementId } from "./analytics";
import { CONSENT_MAX_AGE_MS, decodeSnapshot, parseConsent, serializeConsent } from "./consent";
import { buildCsp } from "./csp";
import { EVENT_NAMES, sanitizeEvent, type EventMap } from "./events";

describe("stored choice", () => {
  const now = 1_800_000_000_000;
  it("round-trips both choices", () => {
    expect(parseConsent(serializeConsent("analytics", now), now)).toBe("analytics");
    expect(parseConsent(serializeConsent("necessary", now), now)).toBe("necessary");
  });
  it("treats missing, malformed, unknown and future values as no choice", () => {
    for (const raw of [null, "", "x", "{}", '{"v":2,"choice":"analytics","at":1}', `{"v":1,"choice":"all","at":${now}}`, `{"v":1,"choice":"analytics","at":${now + 3_600_000}}`]) {
      expect(parseConsent(raw, now)).toBeNull();
    }
  });
  it("asks again after 12 months", () => {
    const old = serializeConsent("analytics", now - CONSENT_MAX_AGE_MS - 1);
    expect(parseConsent(old, now)).toBeNull();
    expect(parseConsent(serializeConsent("analytics", now - CONSENT_MAX_AGE_MS + 1000), now)).toBe("analytics");
  });
  it("decodes the store snapshot", () => {
    expect(decodeSnapshot("none|closed")).toEqual({ choice: null, open: false });
    expect(decodeSnapshot("analytics|open")).toEqual({ choice: "analytics", open: true });
  });
});

describe("loader decision", () => {
  it("loads only with consent AND a valid measurement ID", () => {
    expect(shouldLoadAnalytics("analytics", "G-ABC123DEF4")).toBe(true);
    expect(shouldLoadAnalytics("analytics", undefined)).toBe(false);
    expect(shouldLoadAnalytics("analytics", "")).toBe(false);
    expect(shouldLoadAnalytics("analytics", "UA-12345-1")).toBe(false);
    expect(shouldLoadAnalytics("necessary", "G-ABC123DEF4")).toBe(false);
    expect(shouldLoadAnalytics(null, "G-ABC123DEF4")).toBe(false);
    expect(validMeasurementId("G-ABC123DEF4")).toBe(true);
  });
});

describe("page location", () => {
  it("drops query strings by construction and hides personal links", () => {
    expect(pageLocationFor("https://x.test", "/p/round-epoxy-tray")).toBe("https://x.test/p/round-epoxy-tray");
    expect(pageLocationFor("https://x.test", "/i/TM-AB23")).toBe("https://x.test/private");
    expect(pageLocationFor("https://x.test", "/o/0123456789abcdef")).toBe("https://x.test/private");
    expect(pageLocationFor("https://x.test", "/list")).toBe("https://x.test/private");
    expect(pageLocationFor("https://x.test", "/info")).toBe("https://x.test/info");
  });
});

describe("loadAnalytics", () => {
  function fakeEnv() {
    const appended: { src: string }[] = [];
    const doc = { head: { appendChild: (el: { src: string }) => appended.push(el) }, createElement: () => ({ src: "", async: false }), cookie: "" } as unknown as Document;
    const win = { location: { hostname: "tamara.example", origin: "https://tamara.example" } } as unknown as Window & Record<string, unknown>;
    return { appended, doc, win };
  }
  it("injects gtag.js once, with private defaults, and re-enables after revoke", () => {
    const { appended, doc, win } = fakeEnv();
    loadAnalytics("G-ABC123DEF4", win as never, doc);
    loadAnalytics("G-ABC123DEF4", win as never, doc);
    expect(appended).toHaveLength(1);
    expect(appended[0]!.src).toBe("https://www.googletagmanager.com/gtag/js?id=G-ABC123DEF4");
    const layer = (win as unknown as { dataLayer: IArguments[] }).dataLayer.map((a) => Array.from(a));
    expect(layer[0]).toEqual(["consent", "default", { analytics_storage: "granted", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" }]);
    const config = layer.find((a) => a[0] === "config")!;
    expect(config[2]).toMatchObject({ anonymize_ip: true, allow_google_signals: false, allow_ad_personalization_signals: false, send_page_view: false });
    revokeAnalytics("G-ABC123DEF4", win as never, doc);
    expect(win["ga-disable-G-ABC123DEF4"]).toBe(true);
    loadAnalytics("G-ABC123DEF4", win as never, doc);
    expect(win["ga-disable-G-ABC123DEF4"]).toBe(false);
    expect(appended).toHaveLength(1);
  });
});

describe("track", () => {
  function setup(consent: "analytics" | "necessary" | null, ready = true) {
    const send = vi.fn();
    const track = createTracker({ getConsent: () => consent, isReady: () => ready, send });
    return { send, track };
  }

  it("is a no-op until consent is given", () => {
    for (const consent of [null, "necessary"] as const) {
      const { send, track } = setup(consent);
      track("view_item", { item_id: "round-tray" });
      expect(send).not.toHaveBeenCalled();
    }
  });

  it("is a no-op when analytics is not loaded (no measurement ID)", () => {
    const { send, track } = setup("analytics", false);
    track("view_item", { item_id: "round-tray" });
    expect(send).not.toHaveBeenCalled();
  });

  it("sends the funnel events after consent", () => {
    const { send, track } = setup("analytics");
    track("view_item", { item_id: "round-tray", category_id: "home-decor", price_mode: "from" });
    track("select_option", { item_id: "round-tray", option_type: "color", option_id: "sea-blue" });
    track("add_to_list", { item_id: "round-tray", source: "product" });
    track("whatsapp_click", { source: "product", inquiry_code: "TM-AB23", item_count: 1 });
    track("sim_start", { template_id: "tray" });
    track("sim_color", { template_id: "tray", color_id: "sea-blue" });
    track("sim_text", { template_id: "tray" });
    track("sim_complete", { template_id: "tray" });
    track("form_submit", { form: "custom" });
    expect(send).toHaveBeenCalledTimes(9);
    expect(send).toHaveBeenCalledWith("whatsapp_click", { source: "product", inquiry_code: "TM-AB23", item_count: 1 });
  });

  it("never sends typed text, names, phone numbers or message content", () => {
    const { send, track } = setup("analytics");
    // The types refuse extra keys...
    // @ts-expect-error `dedication` is not a parameter of sim_text
    track("sim_text", { template_id: "tray", dedication: "משפחת כהן" });
    // @ts-expect-error `message` is not a parameter of whatsapp_click
    track("whatsapp_click", { source: "product", inquiry_code: "TM-AB23", message: "שלום, מעוניינת במגש" });
    // ...and at run time they are dropped anyway, as are free-text values in allowed keys.
    expect(send.mock.calls[0]).toEqual(["sim_text", { template_id: "tray" }]);
    expect(send.mock.calls[1]).toEqual(["whatsapp_click", { source: "product", inquiry_code: "TM-AB23" }]);

    const bad: unknown[] = ["משפחת כהן", "Dana Cohen", "050-1234567", "0501234567", "dana@example.com", "+972501234567", "a".repeat(65), "", "x y"];
    for (const value of bad) {
      expect(sanitizeEvent("sim_color", { template_id: "tray", color_id: value }), String(value)).toBeNull();
      expect(sanitizeEvent("view_item", { item_id: "ok", category_id: value })).toEqual({ item_id: "ok" });
    }
    expect(sanitizeEvent("select_option", { item_id: "ok", option_type: "text", option_id: "הקדשה לדנה" })).toEqual({ item_id: "ok", option_type: "text" });
    expect(sanitizeEvent("form_submit", { form: "someone typed this" })).toBeNull();
    expect(sanitizeEvent("whatsapp_click", { source: "product", inquiry_code: "TM-AB23", item_count: "5" })).toEqual({ source: "product", inquiry_code: "TM-AB23" });
    expect(sanitizeEvent("view_item", null)).toBeNull();
  });

  it("only accepts the documented event names", () => {
    expect([...EVENT_NAMES].sort()).toEqual(["add_to_list", "form_submit", "select_option", "sim_color", "sim_complete", "sim_start", "sim_text", "view_item", "whatsapp_click"]);
    const keys: (keyof EventMap)[] = EVENT_NAMES;
    expect(keys).toHaveLength(9);
  });
});

describe("Content-Security-Policy", () => {
  it("allows only the site's own origin plus what it uses, and no analytics without an ID", () => {
    const csp = buildCsp();
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("img-src 'self' data:");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("firestore.googleapis.com");
    expect(csp).toContain("upgrade-insecure-requests");
    expect(csp).not.toContain("googletagmanager");
    expect(csp).not.toContain("google-analytics");
    expect(csp).not.toContain("unsafe-eval");
    expect(csp).not.toContain("localhost");
  });
  it("adds the analytics hosts only when a measurement ID is configured", () => {
    const csp = buildCsp({ gaMeasurementId: "G-ABC123DEF4" });
    expect(csp).toContain("script-src");
    expect(csp).toContain("https://www.googletagmanager.com");
    expect(csp).toContain("https://*.google-analytics.com");
  });
  it("adds the media origin, and the emulators and eval only in development", () => {
    expect(buildCsp({ mediaBaseUrl: "https://storage.googleapis.com/tamara-studio-media" })).toContain("img-src 'self' data: blob: https://storage.googleapis.com");
    const dev = buildCsp({ dev: true });
    expect(dev).toContain("'unsafe-eval'");
    expect(dev).toContain("http://127.0.0.1:*");
    expect(dev).toMatch(/img-src [^;]*http:\/\/127\.0\.0\.1:\*/);
    expect(dev).not.toContain("upgrade-insecure-requests");
  });
});
