import "server-only";
import { db } from "@/core/firebase/admin";
import { israelDateString } from "./quiet-hours";

const COLLECTIONS_PATH = "collections";
const YMD_RE = /^\d{4}-\d{2}-\d{2}$/;

export type SeasonalCollectionDoc = {
  id: string;
  active: boolean;
  /** Optional Gregorian window YYYY-MM-DD (inclusive). */
  activeFrom?: string;
  activeTo?: string;
  dateFrom?: string;
  dateTo?: string;
  /** Optional Hebrew/holiday date fields from docs/06 section 6.5. */
  hebrewDateFrom?: string;
  hebrewDateTo?: string;
  orderBy?: string;
};

export interface CalendarStore {
  listCollections(): Promise<SeasonalCollectionDoc[]>;
  setCollectionActive(id: string, active: boolean, updatedAt: string): Promise<void>;
}

export type CalendarResult = {
  date: string;
  checked: number;
  activated: number;
  deactivated: number;
  unchanged: number;
};

function pickDateBound(primary?: string, fallback?: string, legacy?: string): string | null {
  for (const candidate of [primary, fallback, legacy]) {
    if (typeof candidate === "string" && YMD_RE.test(candidate)) return candidate;
  }
  return null;
}

/**
 * Evaluates whether a seasonal collection should be active on `todayYmd` (Asia/Jerusalem).
 * Returns `null` if the document has no machine-readable YYYY-MM-DD activation bounds,
 * so manual collections are left untouched.
 */
export function desiredCollectionState(doc: SeasonalCollectionDoc, todayYmd: string): boolean | null {
  const from = pickDateBound(doc.activeFrom, doc.dateFrom, doc.hebrewDateFrom);
  const to = pickDateBound(doc.activeTo, doc.dateTo, doc.hebrewDateTo);
  if (!from && !to) return null;
  const afterStart = !from || todayYmd >= from;
  const beforeEnd = !to || todayYmd <= to;
  return afterStart && beforeEnd;
}

export function firestoreCalendarStore(): CalendarStore {
  return {
    async listCollections() {
      const snap = await db().collection(COLLECTIONS_PATH).get();
      return snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          active: Boolean(data.active),
          activeFrom: typeof data.activeFrom === "string" ? data.activeFrom : undefined,
          activeTo: typeof data.activeTo === "string" ? data.activeTo : undefined,
          dateFrom: typeof data.dateFrom === "string" ? data.dateFrom : undefined,
          dateTo: typeof data.dateTo === "string" ? data.dateTo : undefined,
          hebrewDateFrom: typeof data.hebrewDateFrom === "string" ? data.hebrewDateFrom : undefined,
          hebrewDateTo: typeof data.hebrewDateTo === "string" ? data.hebrewDateTo : undefined,
          orderBy: typeof data.orderBy === "string" ? data.orderBy : undefined,
        };
      });
    },
    async setCollectionActive(id, active, updatedAt) {
      await db().collection(COLLECTIONS_PATH).doc(id).update({ active, updatedAt });
    },
  };
}

/**
 * Daily seasonal collection activation/deactivation check (docs/06 section 6.4).
 * Compares each `collections` document's date window against today in `Asia/Jerusalem`.
 */
export async function runCalendar(
  deps: {
    store?: CalendarStore;
    now?: Date;
  } = {},
): Promise<CalendarResult> {
  const store = deps.store ?? firestoreCalendarStore();
  const now = deps.now ?? new Date();
  const todayYmd = israelDateString(now);
  const nowIso = now.toISOString();

  const docs = await store.listCollections();
  let activated = 0;
  let deactivated = 0;
  let unchanged = 0;

  for (const doc of docs) {
    const desired = desiredCollectionState(doc, todayYmd);
    if (desired === null || desired === doc.active) {
      unchanged += 1;
      continue;
    }
    await store.setCollectionActive(doc.id, desired, nowIso);
    if (desired) activated += 1;
    else deactivated += 1;
  }

  return {
    date: todayYmd,
    checked: docs.length,
    activated,
    deactivated,
    unchanged,
  };
}
