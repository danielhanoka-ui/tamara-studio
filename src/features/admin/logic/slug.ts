/**
 * Latin slugs from Hebrew product names, for addresses like /p/magash-agol. Hebrew is written without
 * vowels, so this is a readable approximation, not a dictionary transliteration; Tamara can edit it.
 * Pure; unit-tested.
 */

const letters: Record<string, string> = {
  א: "a",
  ב: "b",
  ג: "g",
  ד: "d",
  ה: "h",
  ו: "v",
  ז: "z",
  ח: "ch",
  ט: "t",
  י: "y",
  כ: "k",
  ך: "ch",
  ל: "l",
  מ: "m",
  ם: "m",
  נ: "n",
  ן: "n",
  ס: "s",
  ע: "a",
  פ: "p",
  ף: "f",
  צ: "tz",
  ץ: "tz",
  ק: "k",
  ר: "r",
  ש: "sh",
  ת: "t",
};

const MAX = 60;

function transliterateWord(word: string): string {
  const chars = [...word];
  let out = "";
  chars.forEach((c, i) => {
    const first = i === 0;
    const last = i === chars.length - 1;
    if (c === "ו") {
      // Word-initial vav is usually "v" ("and"); inside a word it is usually a vowel; doubled "וו" is "v".
      if (first) out += "v";
      else if (chars[i + 1] === "ו") return;
      else if (chars[i - 1] === "ו") out += "v";
      else out += "o";
      return;
    }
    if (c === "י") {
      if (first) out += "y";
      else if (chars[i + 1] === "י") return;
      else out += "i";
      return;
    }
    if (c === "ה" && last && !first) {
      out += "a";
      return;
    }
    if (c === "א" && !first && !last) return; // mostly silent inside a word
    if (c === "ע" && !first && !last) {
      out += "a";
      return;
    }
    out += letters[c] ?? c;
  });
  return out;
}

export function slugify(name: string): string {
  const cleaned = name
    .normalize("NFKD")
    .replace(/[֑-ׇ]/g, "") // niqqud and cantillation
    .replace(/[̀-ͯ]/g, "") // Latin accents
    .replace(/[״׳"'`]/g, "")
    .toLowerCase();
  const words = cleaned.split(/[^a-z0-9א-ת]+/).filter(Boolean);
  let slug = words
    .map((w) => transliterateWord(w))
    .map((w) => w.replace(/[^a-z0-9]/g, ""))
    .filter(Boolean)
    .join("-");
  if (slug.length > MAX) {
    const cut = slug.slice(0, MAX);
    slug = cut.includes("-") ? cut.slice(0, cut.lastIndexOf("-")) : cut;
  }
  return slug || "product";
}

/** Same shape the Product schema requires. */
export function isValidSlug(slug: string): boolean {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && slug.length <= 80;
}

/** Tidies what Tamara types into the slug field: lower case, hyphens for spaces, nothing else. */
export function cleanSlugInput(value: string): string {
  return value
    .toLowerCase()
    .replace(/[\s_]+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-{2,}/g, "-");
}

/** `base`, or `base-2`, `base-3`, … the first one not in `taken`. */
export function uniqueSlug(base: string, taken: ReadonlySet<string>): string {
  if (!taken.has(base)) return base;
  for (let n = 2; ; n++) {
    const candidate = `${base}-${n}`;
    if (!taken.has(candidate)) return candidate;
  }
}
