"use client";

/**
 * Never lose what Tamara typed: a form's state is mirrored to localStorage on every change and restored
 * when she comes back (after a call, a closed tab or a dead battery). `clear()` after a successful save.
 */
import { useCallback, useEffect, useRef, useState } from "react";

export const DRAFT_PREFIX = "tm-admin-draft:";

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(DRAFT_PREFIX + key);
    return raw ? (JSON.parse(raw) as { v: T }).v : null;
  } catch {
    return null;
  }
}

export function useDraft<T>(key: string, initial: T | null) {
  const [value, setValue] = useState<T | null>(initial);
  const [restored, setRestored] = useState(false);
  const started = useRef(false);

  // Restore once, on the client, before the first edit.
  useEffect(() => {
    if (started.current) return;
    const saved = read<T>(key);
    if (saved !== null) {
      started.current = true;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- restoring from storage only exists after mount
      setValue(saved);
      setRestored(true);
    } else if (initial !== null) {
      started.current = true;
      setValue(initial);
    }
  }, [key, initial]);

  const update = useCallback(
    (next: T | ((prev: T) => T)) => {
      setValue((prev) => {
        const v = typeof next === "function" ? (next as (p: T) => T)(prev as T) : next;
        try {
          localStorage.setItem(DRAFT_PREFIX + key, JSON.stringify({ v, at: Date.now() }));
        } catch {
          // storage full or blocked: the form still works, only without the safety net
        }
        return v;
      });
    },
    [key],
  );

  const clear = useCallback(() => {
    try {
      localStorage.removeItem(DRAFT_PREFIX + key);
    } catch {
      // ignore
    }
    setRestored(false);
  }, [key]);

  /** Throw the draft away and go back to the stored version. */
  const discard = useCallback(
    (fresh: T | null) => {
      clear();
      setValue(fresh);
    },
    [clear],
  );

  return { value, update, clear, discard, restored };
}
