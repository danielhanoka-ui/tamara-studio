"use client";

/**
 * The admin's one door to Firestore and Storage (client SDK, offline cache, security rules for owner and
 * support). Screens never import firebase/firestore directly: they use the hooks in `live.tsx` and the
 * write functions in this folder, and every write is validated with the zod schemas first.
 */
import { collection, doc, writeBatch, type WriteBatch } from "firebase/firestore";
import { AdminEvent, collections } from "@/core/schemas";
import { getClientAuth, getClientFirestore } from "@/core/firebase/client";
import { newId } from "../logic/token";

export { collections };

export const fs = () => getClientFirestore();
export const col = (name: keyof typeof collections) => collection(fs(), collections[name]);
export const ref = (name: keyof typeof collections, id: string) => doc(fs(), collections[name], id);

export function nowIso(): string {
  return new Date().toISOString();
}

export type Actor = { uid: string; email?: string };

export function currentActor(): Actor {
  const user = getClientAuth().currentUser;
  if (!user) throw new Error("not signed in");
  return { uid: user.uid, email: user.email ?? undefined };
}

/** Drops `id` (it is the document id) and undefined values before a write. */
export function toDoc<T extends { id?: string }>(value: T): Omit<T, "id"> {
  const { id: _id, ...rest } = value;
  return JSON.parse(JSON.stringify(rest)) as Omit<T, "id">;
}

export type EventInput = Omit<AdminEvent, "id" | "by" | "at" | "changes"> & { changes?: AdminEvent["changes"] };

/** Appends a change-log entry to the same batch as the change it describes. */
export function addEvent(batch: WriteBatch, input: EventInput, at: string = nowIso()): void {
  const id = newId();
  const event = AdminEvent.parse({ ...input, id, by: currentActor(), at, changes: input.changes ?? [] });
  batch.set(ref("events", id), toDoc(event));
}

export function batch(): WriteBatch {
  return writeBatch(fs());
}

export type CommitResult = "saved" | "queued";

/**
 * Commits a batch. Offline, Firestore keeps the write on the device and the promise only settles once the
 * server has it; after a short wait we report "queued" so the screen can say "saved on the phone, will sync".
 * A later rejection (rules, validation on the server) is still reported through `onLateError`.
 */
export async function commit(b: WriteBatch, onLateError?: (e: unknown) => void, onSynced?: () => void): Promise<CommitResult> {
  const pending = b.commit();
  // Runs once the server has the write, now or after the phone comes back online.
  if (onSynced) pending.then(onSynced, () => {});
  const timeout = new Promise<"queued">((resolve) => setTimeout(() => resolve("queued"), navigator.onLine ? 8000 : 400));
  const result = await Promise.race([pending.then(() => "saved" as const), timeout]);
  if (result === "queued") pending.catch((e) => onLateError?.(e));
  return result;
}

/**
 * Asks the server to drop its cached copy of the public catalog (POST /api/admin/revalidate), so a product
 * Tamara publishes, hides or edits, a colour she turns off, or a public setting shows on the site at once.
 * Called after the write has reached the server; fire and forget (the cache expires within a minute anyway).
 */
export function refreshPublicSite(slugs: readonly string[] = []): void {
  void fetch("/api/admin/revalidate", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ slugs: [...new Set(slugs)].slice(0, 20) }),
  }).catch(() => {});
}
