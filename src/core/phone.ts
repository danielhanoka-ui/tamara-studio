/**
 * Phone numbers as people type them in Israel ("052-123 4567", "+972 52 1234567", "00972521234567") turned
 * into E.164 ("+972521234567"), the form `Customer.phone` stores and wa.me expects. Pure; unit-tested.
 */

/** Israeli national significant numbers: mobile 5X + 7 digits, VoIP 7X + 7 digits, landline 2/3/4/8/9 + 7 digits. */
const ISRAELI_NSN = /^(?:5\d{8}|7\d{8}|[23489]\d{7})$/;

/**
 * Returns the number in E.164, or null when it is not a plausible phone number. Numbers without a country
 * code are read as Israeli. A number with another country code (+1…, +44…) is kept as typed, digits only,
 * as long as it has a plausible length.
 */
export function normalizePhone(input: string | null | undefined): string | null {
  if (!input) return null;
  // Keep digits and a leading plus; drop spaces, dashes, dots, brackets and invisible direction marks.
  const trimmed = input.trim();
  const plus = trimmed.startsWith("+");
  let digits = trimmed.replace(/\D/g, "");
  if (!digits) return null;

  let international = plus;
  if (!plus && digits.startsWith("00")) {
    digits = digits.slice(2);
    international = true;
  }

  if (international || (digits.startsWith("972") && digits.length >= 11)) {
    if (digits.startsWith("972")) {
      let nsn = digits.slice(3);
      if (nsn.startsWith("0")) nsn = nsn.slice(1); // "+972 052…" is a common slip
      return ISRAELI_NSN.test(nsn) ? `+972${nsn}` : null;
    }
    return /^[1-9]\d{7,14}$/.test(digits) ? `+${digits}` : null;
  }

  const nsn = digits.startsWith("0") ? digits.slice(1) : digits;
  return ISRAELI_NSN.test(nsn) ? `+972${nsn}` : null;
}

/** "+972521234567" → "052-1234567" for display. Anything else is returned unchanged. */
export function formatPhoneForDisplay(e164: string): string {
  const m = /^\+972(\d)(\d+)$/.exec(e164);
  if (!m) return e164;
  const nsn = `${m[1]}${m[2]}`;
  if (nsn.length === 9) return `0${nsn.slice(0, 2)}-${nsn.slice(2)}`;
  if (nsn.length === 8) return `0${nsn.slice(0, 1)}-${nsn.slice(1)}`;
  return e164;
}

/** Digits only, for matching a search box against stored numbers ("0526" finds "+972526…"). */
export function phoneSearchKey(value: string): string {
  const digits = value.replace(/\D/g, "");
  if (digits.startsWith("972")) return digits.slice(3);
  if (digits.startsWith("0")) return digits.slice(1);
  return digits;
}
