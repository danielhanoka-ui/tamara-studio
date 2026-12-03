"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { InquiryBeacon, InquiryItem } from "@/core/schemas";
import { buildInquiryMessage, inquiryCodeOf, newInquiryToken, waAppLink, waLink, waWebLink } from "@/core/whatsapp";
import { track } from "@/features/consent/analytics";
import { getCachedAppCheckToken, warmAppCheck } from "@/features/inquiry/app-check-client";
import { sendInquiryBeacon } from "@/features/inquiry/beacon";
import { buildBeacon, handoffMode, utmFromSearch, type HandoffMode, type InquiryDetails } from "@/features/inquiry/handoff";

/** docs/01 section 1.7.6: how long an in-app browser gets to hand over to WhatsApp before the fallback. */
export const IN_APP_FALLBACK_MS = 1500;

export type HandoffPhase = "idle" | "desktop" | "in_app_trying" | "in_app_fallback" | "after";

/** `code` is the short reference shown to people; `token` is the secret key in the link (never sent to analytics). */
export type HandoffSession = { code: string; token: string; message: string; waUrl: string; webUrl: string; appUrl: string };

export type UseWhatsAppHandoff = {
  phase: HandoffPhase;
  session: HandoffSession | null;
  /** Call from the click handler itself: it navigates synchronously, inside the user gesture. */
  start: () => void;
  /** Opens WhatsApp again with the same code and message. */
  resend: () => void;
  /** For the "continue in WhatsApp Web" link: the link opens the tab, this arms the after panel. */
  markLeftForWeb: () => void;
  dismiss: () => void;
};

export function useWhatsAppHandoff({
  items,
  source,
  details,
}: {
  items: InquiryItem[];
  source: InquiryBeacon["source"];
  details?: InquiryDetails;
}): UseWhatsAppHandoff {
  const [phase, setPhase] = useState<HandoffPhase>("idle");
  const [session, setSession] = useState<HandoffSession | null>(null);
  const awaitingReturn = useRef(false);
  const wentHidden = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  /** Same items, same code: a second click does not create a second inquiry. */
  const itemsKey = useMemo(() => JSON.stringify([source, items, details ?? null]), [source, items, details]);
  const sessionKey = useRef<string | null>(null);

  useEffect(() => {
    warmAppCheck();
  }, []);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        wentHidden.current = true;
        return;
      }
      if (awaitingReturn.current && wentHidden.current) {
        awaitingReturn.current = false;
        wentHidden.current = false;
        clearTimeout(timer.current);
        setPhase("after");
      }
    };
    // Back from a wa.me page that replaced this one, restored from the back/forward cache.
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted && awaitingReturn.current) {
        awaitingReturn.current = false;
        setPhase("after");
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pageshow", onPageShow);
      clearTimeout(timer.current);
    };
  }, []);

  const go = useCallback((mode: HandoffMode, s: HandoffSession) => {
    clearTimeout(timer.current);
    if (mode === "desktop") {
      setPhase("desktop");
      return;
    }
    awaitingReturn.current = true;
    wentHidden.current = false;
    if (mode === "mobile") {
      setPhase("idle");
      window.location.href = s.waUrl;
      return;
    }
    // In-app browser: try the app scheme; if this page is still in front after a moment, it did not open.
    setPhase("in_app_trying");
    window.location.href = s.appUrl;
    timer.current = setTimeout(() => {
      if (document.visibilityState === "visible" && !wentHidden.current) {
        awaitingReturn.current = false;
        setPhase("in_app_fallback");
      }
    }, IN_APP_FALLBACK_MS);
  }, []);

  const open = useCallback(
    (reuse: boolean) => {
      if (items.length === 0) return;
      const env = handoffMode(navigator.userAgent, navigator.maxTouchPoints ?? 0);
      let s = reuse || sessionKey.current === itemsKey ? session : null;
      if (!s) {
        const token = newInquiryToken();
        const message = buildInquiryMessage(items, token);
        s = { code: inquiryCodeOf(token), token, message, waUrl: waLink(message), webUrl: waWebLink(message), appUrl: waAppLink(message) };
        sessionKey.current = itemsKey;
        setSession(s);
      }
      // Sent again on a resend too: harmless (idempotent on the token) and covers a lost first beacon.
      sendInquiryBeacon(
        buildBeacon({ token: s.token, source, items, details, device: env.device, utm: utmFromSearch(window.location.search) }),
        getCachedAppCheckToken(),
      );
      if (!reuse) {
        // Identifiers and counts only (features/consent/events.ts); a no-op without measurement consent. The
        // short code only: the token is the secret part of the link.
        track("whatsapp_click", { source, inquiry_code: s.code, item_count: items.length });
        if (source === "custom" || source === "events") track("form_submit", { form: source });
      }
      go(env.mode, s);
    },
    [items, itemsKey, session, source, details, go],
  );

  const start = useCallback(() => open(false), [open]);
  const resend = useCallback(() => open(true), [open]);
  const markLeftForWeb = useCallback(() => {
    awaitingReturn.current = true;
    wentHidden.current = false;
    // Deferred: closing the dialog inside the click handler removes the link from the page before the
    // browser follows it, and a link that is no longer in the page opens nothing.
    setTimeout(() => setPhase("idle"), 0);
  }, []);
  const dismiss = useCallback(() => {
    clearTimeout(timer.current);
    setPhase("idle");
  }, []);

  return { phase, session, start, resend, markLeftForWeb, dismiss };
}
