"use client";

import { clearIndexedDbPersistence, terminate } from "firebase/firestore";
import { signOutAdmin } from "@/core/auth/client";
import { getClientFirestore } from "@/core/firebase/client";
import { disablePushOnSignOut } from "@/features/admin/notifications";
import { DRAFT_PREFIX } from "@/features/admin/ui/useDraft";

/** The service worker's caches (src/app/admin/sw.js/route.ts): admin pages saved for offline use. */
export const ADMIN_CACHE_PREFIX = "tm-admin-";

/** Removes every form draft the admin kept in localStorage (useDraft). Returns how many were removed. */
export function clearAdminDrafts(store: Pick<Storage, "length" | "key" | "removeItem"> | undefined = safeLocalStorage()): number {
  if (!store) return 0;
  const keys: string[] = [];
  try {
    for (let i = 0; i < store.length; i++) {
      const k = store.key(i);
      if (k?.startsWith(DRAFT_PREFIX)) keys.push(k);
    }
    for (const k of keys) store.removeItem(k);
  } catch {
    // storage blocked: nothing was stored either
  }
  return keys.length;
}

/** Deletes the service worker's cached admin pages, so they cannot be opened offline after sign-out. */
export async function clearAdminCaches(storage: Pick<CacheStorage, "keys" | "delete"> | undefined = typeof caches === "undefined" ? undefined : caches): Promise<void> {
  if (!storage) return;
  try {
    const keys = await storage.keys();
    await Promise.all(keys.filter((k) => k.startsWith(ADMIN_CACHE_PREFIX)).map((k) => storage.delete(k)));
  } catch {
    // not available (private mode); nothing was cached either
  }
}

function safeLocalStorage(): Storage | undefined {
  try {
    return typeof localStorage === "undefined" ? undefined : localStorage;
  } catch {
    return undefined;
  }
}

/**
 * Ends the session and removes what the admin kept on this device: the offline copy of the data, unsaved form
 * drafts and the pages saved for offline use. A shared or lost phone then keeps no customer details.
 * First, while the session cookie still works, this device's push token is removed from the server, so it stops
 * receiving notifications about inquiries.
 */
export async function signOutEverywhere(): Promise<void> {
  await disablePushOnSignOut();
  await signOutAdmin();
  clearAdminDrafts();
  await clearAdminCaches();
  try {
    const db = getClientFirestore();
    await terminate(db);
    await clearIndexedDbPersistence(db);
  } catch {
    // another tab still holds the cache; it is cleared the next time it is free
  }
}
