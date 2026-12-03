"use client";

import { useCallback, useSyncExternalStore } from "react";
import {
  addItem,
  hasItem,
  MAX_ITEMS,
  parseStored,
  removeItem,
  serialize,
  updateNote,
  type WishlistItem,
  type WishlistProduct,
} from "@/features/inquiry/list/wishlist";

const KEY = "tamara.list.v1";

type Snapshot = { items: WishlistItem[]; persistent: boolean };
const SERVER: Snapshot = { items: [], persistent: true };

/**
 * One store per tab, shared by every heart and the list page. localStorage can be missing or throw
 * (private mode, blocked storage, quota): the list then lives in memory for this page view and
 * `persistent` turns false so the page can say so.
 */
let snapshot: Snapshot | null = null;
const listeners = new Set<() => void>();

function storage(): Storage | null {
  try {
    const s = window.localStorage;
    const probe = "__tamara_probe__";
    s.setItem(probe, probe);
    s.removeItem(probe);
    return s;
  } catch {
    return null;
  }
}

function load(): Snapshot {
  const s = storage();
  if (!s) return { items: snapshot?.items ?? [], persistent: false };
  try {
    return { items: parseStored(s.getItem(KEY)), persistent: true };
  } catch {
    return { items: [], persistent: false };
  }
}

function getSnapshot(): Snapshot {
  if (!snapshot) snapshot = load();
  return snapshot;
}

function emit() {
  for (const l of listeners) l();
}

function commit(items: WishlistItem[]) {
  let persistent = false;
  const s = storage();
  if (s) {
    try {
      s.setItem(KEY, serialize(items));
      persistent = true;
    } catch {
      persistent = false;
    }
  }
  snapshot = { items, persistent };
  emit();
}

function onStorage(e: StorageEvent) {
  if (e.key !== null && e.key !== KEY) return;
  snapshot = load();
  emit();
}

function subscribe(listener: () => void): () => void {
  if (listeners.size === 0) window.addEventListener("storage", onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("storage", onStorage);
  };
}

const noop = () => () => {};

export type UseWishlist = {
  items: WishlistItem[];
  /** False before hydration: the server cannot know what is saved, so render a neutral state. */
  hydrated: boolean;
  /** False when the browser will not keep the list (storage unavailable). */
  persistent: boolean;
  full: boolean;
  has: (productId: string) => boolean;
  add: (product: WishlistProduct, choices?: Record<string, string>) => void;
  remove: (productId: string) => void;
  toggle: (product: WishlistProduct, choices?: Record<string, string>) => void;
  updateNote: (productId: string, note: string) => void;
  clear: () => void;
};

export function useWishlist(): UseWishlist {
  const snap = useSyncExternalStore(subscribe, getSnapshot, () => SERVER);
  const hydrated = useSyncExternalStore(noop, () => true, () => false);
  const { items } = snap;

  const add = useCallback((p: WishlistProduct, choices?: Record<string, string>) => commit(addItem(getSnapshot().items, p, choices)), []);
  const remove = useCallback((id: string) => commit(removeItem(getSnapshot().items, id)), []);
  const toggle = useCallback((p: WishlistProduct, choices?: Record<string, string>) => {
    const current = getSnapshot().items;
    commit(hasItem(current, p.id) ? removeItem(current, p.id) : addItem(current, p, choices));
  }, []);
  const note = useCallback((id: string, text: string) => commit(updateNote(getSnapshot().items, id, text)), []);
  const clear = useCallback(() => commit([]), []);
  const has = useCallback((id: string) => hasItem(items, id), [items]);

  return { items, hydrated, persistent: snap.persistent, full: items.length >= MAX_ITEMS, has, add, remove, toggle, updateNote: note, clear };
}
