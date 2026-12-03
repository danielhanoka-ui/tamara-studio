import "server-only";
import { db } from "@/core/firebase/admin";
import { collections, type InquiryStatus } from "@/core/schemas";

const DAY_MS = 86_400_000;
export const CLOSE_OPENED_WA_AFTER_DAYS = 7;
export const DELETE_UNTOUCHED_AFTER_DAYS = 90;
export const RETENTION_BATCH_SIZE = 400;

export type RetentionInquiryDoc = {
  id: string;
  status: InquiryStatus;
  createdAt: string;
  firstReplyAt?: string;
  customerId?: string;
  hasContact?: boolean;
};

export interface RetentionStore {
  /** Inquiries with `status === "opened_whatsapp"` created before `cutoffIso`. */
  listStaleOpenedWhatsapp(cutoffIso: string): Promise<RetentionInquiryDoc[]>;
  /** Inquiries created before `cutoffIso` that may be eligible for 90-day deletion. */
  listOldInquiries(cutoffIso: string): Promise<RetentionInquiryDoc[]>;
  /** `rateLimits` document IDs whose `expiresAt` is before `now`. */
  listExpiredRateLimitIds(now: Date): Promise<string[]>;
  /** Batch-updates inquiries to `lost` with `lostReason: "no_reply"`. */
  closeInquiriesBatch(ids: readonly string[], nowIso: string): Promise<void>;
  /** Batch-deletes inquiries by ID. */
  deleteInquiriesBatch(ids: readonly string[]): Promise<void>;
  /** Batch-deletes expired `rateLimits` documents by ID. */
  deleteRateLimitsBatch(ids: readonly string[]): Promise<void>;
}

export type RetentionResult = {
  closedOpenedWhatsapp: number;
  deletedOldInquiries: number;
  deletedExpiredRateLimits: number;
};

function chunk<T>(items: readonly T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(items.slice(i, i + size));
  }
  return out;
}

/** Pure predicate: untouched `opened_whatsapp` inquiry older than 7 days. */
export function shouldAutoCloseInquiry(doc: RetentionInquiryDoc, cutoff7dMs: number): boolean {
  if (doc.status !== "opened_whatsapp") return false;
  if (doc.firstReplyAt || doc.customerId || doc.hasContact) return false;
  const createdMs = Date.parse(doc.createdAt);
  return !Number.isNaN(createdMs) && createdMs < cutoff7dMs;
}

/**
 * Pure predicate: untouched anonymous inquiry older than 90 days (docs/05 5.3 & docs/legal/03-privacy.md §7).
 * Never deletes inquiries that became a conversation (`firstReplyAt`), were linked to a customer,
 * or reached `won`/`in_talk`/`quoted`/`new`.
 */
export function shouldDeleteOldInquiry(doc: RetentionInquiryDoc, cutoff90dMs: number): boolean {
  if (doc.status !== "opened_whatsapp" && doc.status !== "lost") return false;
  if (doc.firstReplyAt || doc.customerId || doc.hasContact) return false;
  const createdMs = Date.parse(doc.createdAt);
  return !Number.isNaN(createdMs) && createdMs < cutoff90dMs;
}

function toRetentionDoc(id: string, data: Record<string, unknown>): RetentionInquiryDoc | null {
  if (typeof data.status !== "string" || typeof data.createdAt !== "string") return null;
  return {
    id,
    status: data.status as InquiryStatus,
    createdAt: data.createdAt,
    firstReplyAt: typeof data.firstReplyAt === "string" ? data.firstReplyAt : undefined,
    customerId: typeof data.customerId === "string" ? data.customerId : undefined,
    hasContact: data.contact !== undefined && data.contact !== null,
  };
}

export function firestoreRetentionStore(): RetentionStore {
  return {
    async listStaleOpenedWhatsapp(cutoffIso) {
      // Single-field range query on createdAt avoids requiring an extra (status ASC, createdAt ASC) composite index.
      const snap = await db()
        .collection(collections.inquiries)
        .where("createdAt", "<", cutoffIso)
        .get();
      const out: RetentionInquiryDoc[] = [];
      for (const d of snap.docs) {
        const doc = toRetentionDoc(d.id, d.data());
        if (doc && doc.status === "opened_whatsapp") out.push(doc);
      }
      return out;
    },
    async listOldInquiries(cutoffIso) {
      const snap = await db()
        .collection(collections.inquiries)
        .where("createdAt", "<", cutoffIso)
        .get();
      const out: RetentionInquiryDoc[] = [];
      for (const d of snap.docs) {
        const doc = toRetentionDoc(d.id, d.data());
        if (doc) out.push(doc);
      }
      return out;
    },
    async listExpiredRateLimitIds(now) {
      const snap = await db()
        .collection(collections.rateLimits)
        .where("expiresAt", "<", now)
        .get();
      return snap.docs.map((d) => d.id);
    },
    async closeInquiriesBatch(ids, nowIso) {
      if (ids.length === 0) return;
      const batch = db().batch();
      const col = db().collection(collections.inquiries);
      for (const id of ids) {
        batch.update(col.doc(id), { status: "lost", lostReason: "no_reply", updatedAt: nowIso });
      }
      await batch.commit();
    },
    async deleteInquiriesBatch(ids) {
      if (ids.length === 0) return;
      const batch = db().batch();
      const col = db().collection(collections.inquiries);
      for (const id of ids) {
        batch.delete(col.doc(id));
      }
      await batch.commit();
    },
    async deleteRateLimitsBatch(ids) {
      if (ids.length === 0) return;
      const batch = db().batch();
      const col = db().collection(collections.rateLimits);
      for (const id of ids) {
        batch.delete(col.doc(id));
      }
      await batch.commit();
    },
  };
}

/**
 * Enforces the data retention policy (docs/05 5.3 & docs/legal/03-privacy.md):
 * 1. Auto-close untouched `opened_whatsapp` inquiries older than 7 days.
 * 2. Delete untouched closed/old inquiries older than 90 days in batches.
 * 3. Delete expired `rateLimits` documents in batches.
 */
export async function runRetention(
  deps: {
    store?: RetentionStore;
    now?: Date;
    batchSize?: number;
  } = {},
): Promise<RetentionResult> {
  const store = deps.store ?? firestoreRetentionStore();
  const now = deps.now ?? new Date();
  const batchSize = deps.batchSize ?? RETENTION_BATCH_SIZE;
  const nowMs = now.getTime();
  const nowIso = now.toISOString();

  const cutoff7dMs = nowMs - CLOSE_OPENED_WA_AFTER_DAYS * DAY_MS;
  const cutoff90dMs = nowMs - DELETE_UNTOUCHED_AFTER_DAYS * DAY_MS;
  const cutoff7dIso = new Date(cutoff7dMs).toISOString();
  const cutoff90dIso = new Date(cutoff90dMs).toISOString();

  // 1. Delete untouched inquiries older than 90 days first so we don't redundantly close then delete them.
  const oldCandidates = await store.listOldInquiries(cutoff90dIso);
  const toDeleteIds = oldCandidates
    .filter((doc) => shouldDeleteOldInquiry(doc, cutoff90dMs))
    .map((doc) => doc.id);
  const deletedSet = new Set(toDeleteIds);

  for (const group of chunk(toDeleteIds, batchSize)) {
    await store.deleteInquiriesBatch(group);
  }

  // 2. Auto-close untouched `opened_whatsapp` inquiries older than 7 days (excluding those just deleted).
  const staleCandidates = await store.listStaleOpenedWhatsapp(cutoff7dIso);
  const toCloseIds = staleCandidates
    .filter((doc) => !deletedSet.has(doc.id) && shouldAutoCloseInquiry(doc, cutoff7dMs))
    .map((doc) => doc.id);

  for (const group of chunk(toCloseIds, batchSize)) {
    await store.closeInquiriesBatch(group, nowIso);
  }

  // 3. Delete expired rate limit counters.
  const expiredRateLimitIds = await store.listExpiredRateLimitIds(now);
  for (const group of chunk(expiredRateLimitIds, batchSize)) {
    await store.deleteRateLimitsBatch(group);
  }

  return {
    closedOpenedWhatsapp: toCloseIds.length,
    deletedOldInquiries: toDeleteIds.length,
    deletedExpiredRateLimits: expiredRateLimitIds.length,
  };
}
