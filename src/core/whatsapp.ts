/**
 * The WhatsApp hand-off. Pure functions, safe on server and client.
 * Spec: docs/01-strategy-and-ux.md section 1.7.
 */
import type { InquiryItem } from "@/core/schemas";
import { site } from "@/core/site";

/** No 0/O, 1/I/L: a code is read aloud and typed by hand. 31 characters. */
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

/** Length of the random part of an inquiry token: 18 characters of 31 is about 89 bits. */
export const INQUIRY_SECRET_LENGTH = 18;

type Random = (n: number) => Uint8Array;
const cryptoRandom: Random = (n) => crypto.getRandomValues(new Uint8Array(n));

function randomChars(length: number, random: Random): string {
  let out = "";
  // Rejection sampling keeps the distribution uniform over the 31-character alphabet.
  while (out.length < length) {
    for (const b of random(length * 2)) {
      if (b < 248 && out.length < length) out += ALPHABET[b % ALPHABET.length];
    }
  }
  return out;
}

/** The short, human reference (`TM-4K7Q`): shown to people and in the admin. Not unique and not secret. */
export function newInquiryCode(random: Random = cryptoRandom): string {
  return `TM-${randomChars(4, random)}`;
}

/**
 * The inquiry's key: the short code plus an unguessable part, e.g. `TM-4K7Q-8C2X…`. It is the document id
 * and the shared link `/i/<token>`, so an inquiry can be neither guessed, enumerated nor claimed ahead of time.
 */
export function newInquiryToken(random: Random = cryptoRandom): string {
  return `${newInquiryCode(random)}-${randomChars(INQUIRY_SECRET_LENGTH, random)}`;
}

/** `TM-4K7Q-…` → `TM-4K7Q`. */
export function inquiryCodeOf(token: string): string {
  return token.slice(0, 7);
}

export function inquiryUrl(token: string, base: string = site.url): string {
  return `${base.replace(/\/$/, "")}/i/${token}`;
}

function describeItem(item: InquiryItem): string {
  const qty = item.qty > 1 ? ` × ${item.qty}` : "";
  const choices = Object.entries(item.choices)
    .filter(([, v]) => v.trim() !== "")
    .map(([k, v]) => `${k}: ${v}`)
    .join(" · ");
  return choices ? `${item.productName}${qty}\n${choices}` : `${item.productName}${qty}`;
}

/**
 * The prefilled message. Short, first person, no empty fields, and the link on the last line so the chat
 * shows its preview.
 */
export function buildInquiryMessage(items: InquiryItem[], token: string, base?: string): string {
  const first = items[0];
  if (!first) throw new Error("An inquiry needs at least one item");
  const lines = ["היי תמרה 😊"];
  if (items.length === 1) {
    lines.push(`ראיתי באתר: ${describeItem(first)}`);
  } else {
    lines.push("ראיתי באתר כמה דברים שאהבתי:");
    for (const item of items) lines.push(`• ${describeItem(item).replace("\n", " · ")}`);
  }
  lines.push(inquiryUrl(token, base));
  return lines.join("\n");
}

export function waLink(text: string, number: string = site.whatsappNumber): string {
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}

/** Fallback for in-app browsers that do not hand wa.me links to the WhatsApp app. */
export function waAppLink(text: string, number: string = site.whatsappNumber): string {
  return `whatsapp://send?phone=${number}&text=${encodeURIComponent(text)}`;
}

/** Desktop: opens the chat in WhatsApp Web directly, skipping the wa.me landing page. */
export function waWebLink(text: string, number: string = site.whatsappNumber): string {
  return `https://web.whatsapp.com/send?phone=${number}&text=${encodeURIComponent(text)}`;
}

/** No recipient: WhatsApp asks whom to send it to. Used for sharing a list with someone else. */
export function waShareLink(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

/** Link Tamara uses from the admin to message a customer. `phone` is E.164. */
export function waLinkTo(phone: string, text: string): string {
  return waLink(text, phone.replace(/^\+/, ""));
}

export type InAppBrowser = "instagram" | "tiktok" | "facebook" | null;

export function detectInAppBrowser(userAgent: string): InAppBrowser {
  if (/Instagram/i.test(userAgent)) return "instagram";
  if (/musical_ly|BytedanceWebview|TikTok/i.test(userAgent)) return "tiktok";
  if (/FBAN|FBAV|FB_IAB/i.test(userAgent)) return "facebook";
  return null;
}

export function fillTemplate(body: string, values: Record<string, string>): string {
  return body.replace(/\{([^}]+)\}/g, (whole, key: string) => values[key] ?? whole);
}
