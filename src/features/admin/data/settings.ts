"use client";

import { MessageTemplate, Settings } from "@/core/schemas";
import { diffFields } from "../logic/diff";
import { addEvent, batch, commit, ref, refreshPublicSite, type CommitResult } from "./base";

export async function saveSettings(after: Settings, before: Settings): Promise<CommitResult> {
  const s = Settings.parse(after);
  const b = batch();
  b.set(ref("settings", "main"), JSON.parse(JSON.stringify(s)));
  addEvent(b, { entity: "settings", entityId: "main", action: "updated", changes: diffFields(before, s, ["vacation.message", "business.taxId", "business.postalAddress"]) });
  // Reply time, hours, vacation notice, shipping cost, social links, business details and the legal pages'
  // placeholders and draft notice all show on public pages. The revalidate route clears every page under the
  // site layout, /terms, /privacy, /returns, /accessibility and /delivery included.
  return commit(b, undefined, () => refreshPublicSite());
}

export async function saveTemplate(after: MessageTemplate): Promise<CommitResult> {
  const t = MessageTemplate.parse(after);
  const b = batch();
  b.set(ref("messageTemplates", t.key), t);
  addEvent(b, { entity: "template", entityId: t.key, action: "updated" });
  return commit(b);
}
