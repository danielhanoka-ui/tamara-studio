/**
 * Funnel events (docs/01 section 1.3, docs/04 section 4.7) and what may travel with them.
 *
 * The rule: parameters are catalogue identifiers, small enumerations and counts. Never free text the visitor
 * typed (dedication, notes), never names, phone numbers or message content. Two layers enforce it:
 * the types below (each event accepts exactly its own keys), and `sanitizeEvent`, which at run time drops
 * anything that is not an identifier-shaped string, a listed enumeration value or a small count.
 */

export type EventMap = {
  /** A product page was viewed. */
  view_item: { item_id: string; category_id?: string; price_mode?: "fixed" | "from" | "quote" };
  /** A customization was chosen. `option_id` is a catalogue id (a material id), never the visible label. */
  select_option: { item_id: string; option_type: "color" | "choice" | "text" | "image" | "number"; option_id?: string };
  add_to_list: { item_id: string; source?: "product" | "sim" | "card" };
  /** `inquiry_code` is the TM-XXXX code, which carries no personal data. */
  whatsapp_click: { source: "product" | "sim" | "list" | "custom" | "events"; inquiry_code: string; item_count?: number };
  sim_start: { template_id: string };
  sim_color: { template_id: string; color_id: string };
  /** A dedication was typed. The content is deliberately not part of the event. */
  sim_text: { template_id: string };
  sim_complete: { template_id: string };
  form_submit: { form: "custom" | "events" | "review" };
};

export type EventName = keyof EventMap;
export type EventParams<E extends EventName> = EventMap[E];

type Kind = "id" | "count" | readonly string[];
type Spec = { [E in EventName]: { [K in keyof EventMap[E]]-?: Kind } };

/** Per event: the only keys that may be sent, and the shape of each value. Must list every key of `EventMap`. */
const SPEC: Spec = {
  view_item: { item_id: "id", category_id: "id", price_mode: ["fixed", "from", "quote"] },
  select_option: { item_id: "id", option_type: ["color", "choice", "text", "image", "number"], option_id: "id" },
  add_to_list: { item_id: "id", source: ["product", "sim", "card"] },
  whatsapp_click: { source: ["product", "sim", "list", "custom", "events"], inquiry_code: "id", item_count: "count" },
  sim_start: { template_id: "id" },
  sim_color: { template_id: "id", color_id: "id" },
  sim_text: { template_id: "id" },
  sim_complete: { template_id: "id" },
  form_submit: { form: ["custom", "events", "review"] },
};

const REQUIRED: { [E in EventName]: readonly (keyof EventMap[E])[] } = {
  view_item: ["item_id"],
  select_option: ["item_id", "option_type"],
  add_to_list: ["item_id"],
  whatsapp_click: ["source", "inquiry_code"],
  sim_start: ["template_id"],
  sim_color: ["template_id", "color_id"],
  sim_text: ["template_id"],
  sim_complete: ["template_id"],
  form_submit: ["form"],
};

/** Latin letters, digits, `_` and `-`, up to 64: ids, slugs and inquiry codes. Spaces, Hebrew and `@` never pass. */
const ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
/** A run of 7 or more digits (with or without separators) looks like a phone number. */
const PHONE_LIKE = /^\d{7,}$|\d{3}[-_]\d{3,}[-_]?\d*/;

function accept(kind: Kind, value: unknown): string | number | undefined {
  if (kind === "id") return typeof value === "string" && ID.test(value) && !PHONE_LIKE.test(value) ? value : undefined;
  if (kind === "count") return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 1000 ? value : undefined;
  return typeof value === "string" && kind.includes(value) ? value : undefined;
}

/**
 * The parameters that may be sent for `event`, or `null` when a required one is missing or not allowed (the event
 * is then not sent at all). Unknown keys and values of the wrong shape are dropped.
 */
export function sanitizeEvent<E extends EventName>(event: E, params: unknown): Record<string, string | number> | null {
  const spec = SPEC[event] as Record<string, Kind> | undefined;
  if (!spec || typeof params !== "object" || params === null) return null;
  const input = params as Record<string, unknown>;
  const out: Record<string, string | number> = {};
  for (const [key, kind] of Object.entries(spec)) {
    const v = accept(kind, input[key]);
    if (v !== undefined) out[key] = v;
  }
  for (const key of REQUIRED[event] as string[]) if (!(key in out)) return null;
  return out;
}

export const EVENT_NAMES = Object.keys(SPEC) as EventName[];
