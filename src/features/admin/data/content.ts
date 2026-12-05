"use client";

/**
 * The site copy Tamara edits in "תוכן האתר" (T109): one `content/{page}` document per public page. Read live
 * while the screen is open (not by the shell: no other screen needs it), merged over the shipped text, and saved
 * as the fields that differ from it, with a change-log entry per page. After the save reaches the server the
 * affected public pages are refreshed, so the change shows at once.
 */
import { useEffect, useState } from "react";
import { onSnapshot } from "firebase/firestore";
import { changedContentFields, contentOverrides, contentPages, defaultContent, mergePageContent } from "@/core/content";
import { contentSchemas, type ContentPage, type PageContent, type SiteContent } from "@/core/schemas";
import { addEvent, batch, col, commit, nowIso, ref, type CommitResult } from "./base";

export type SiteContentState = { ready: boolean; error: string | null; content: SiteContent };

export function useSiteContent(): SiteContentState {
  const [state, setState] = useState<SiteContentState>({ ready: false, error: null, content: defaultContent });
  useEffect(
    () =>
      onSnapshot(
        col("content"),
        (snap) => {
          const stored = new Map(snap.docs.map((d) => [d.id, d.data()]));
          const content = Object.fromEntries(contentPages.map((p) => [p, mergePageContent(p, stored.get(p)).content])) as SiteContent;
          setState({ ready: true, error: null, content });
        },
        (e) => setState((s) => ({ ...s, ready: true, error: (e as { code?: string }).code === "permission-denied" ? "permission" : "error" })),
      ),
    [],
  );
  return state;
}

/** The pages whose copy differs between two versions. */
export function changedPages(before: SiteContent, after: SiteContent): ContentPage[] {
  return contentPages.filter((p) => changedContentFields(p, before[p], after[p] as never).length > 0);
}

/**
 * Asks the server to drop its cached copy of these pages' text (POST /api/admin/revalidate), after the write
 * has reached it. Fire and forget: the cache expires within a minute anyway.
 */
export function refreshPublicContent(pages: readonly ContentPage[]): void {
  if (!pages.length) return;
  void fetch("/api/admin/revalidate", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ content: [...new Set(pages)] }),
  }).catch(() => {});
}

/**
 * Saves every page whose copy changed, validated with its schema (throws on invalid input; the screen checks
 * first). Each page document holds only the fields that differ from the shipped text.
 */
export async function saveSiteContent(after: SiteContent, before: SiteContent): Promise<CommitResult> {
  const pages = changedPages(before, after);
  const b = batch();
  const at = nowIso();
  for (const page of pages) {
    const parsed = contentSchemas[page].parse(after[page]) as PageContent<typeof page>;
    b.set(ref("content", page), { ...JSON.parse(JSON.stringify(contentOverrides(page, parsed))), updatedAt: at });
    // Field names only: the text itself is in the document, and the log stays short.
    const changes = changedContentFields(page, before[page], parsed).map((field) => ({ field }));
    addEvent(b, { entity: "content", entityId: page, action: "updated", changes }, at);
  }
  return commit(b, undefined, () => refreshPublicContent(pages));
}
