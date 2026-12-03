/** Field-by-field differences for the change log. Pure; unit-tested. */

type Change = { field: string; from?: string; to?: string };

const IGNORED = new Set(["updatedAt", "createdAt", "id"]);

function flatten(value: unknown, prefix: string, out: Map<string, string>) {
  if (value === undefined || value === null) return;
  if (Array.isArray(value)) {
    out.set(prefix, JSON.stringify(value));
    return;
  }
  if (typeof value === "object") {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (!prefix && IGNORED.has(k)) continue;
      flatten(v, prefix ? `${prefix}.${k}` : k, out);
    }
    return;
  }
  out.set(prefix, String(value));
}

const MAX_VALUE = 300;
const clip = (v: string | undefined) => (v === undefined ? undefined : v.length > MAX_VALUE ? `${v.slice(0, MAX_VALUE - 1)}…` : v);

/**
 * Which leaf fields differ between two versions of a document. Arrays compare as a whole. Free-text fields
 * listed in `redact` are reported as changed without their content (notes can hold personal details).
 */
export function diffFields(before: object, after: object, redact: readonly string[] = []): Change[] {
  const a = new Map<string, string>();
  const b = new Map<string, string>();
  flatten(before, "", a);
  flatten(after, "", b);
  const fields = [...new Set([...a.keys(), ...b.keys()])].sort();
  const changes: Change[] = [];
  for (const field of fields) {
    const from = a.get(field);
    const to = b.get(field);
    if (from === to) continue;
    if (redact.includes(field)) changes.push({ field });
    else changes.push({ field, from: clip(from), to: clip(to) });
  }
  return changes.slice(0, 40);
}
