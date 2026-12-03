"use client";

import { Material } from "@/core/schemas";
import { diffFields } from "../logic/diff";
import { addEvent, batch, commit, ref, refreshPublicSite, toDoc, type CommitResult } from "./base";

export async function saveMaterial(input: Material, before: Material | null): Promise<CommitResult> {
  const m = Material.parse(input);
  const b = batch();
  b.set(ref("materials", m.id), toDoc(m));
  addEvent(b, before ? { entity: "material", entityId: m.id, action: "updated", changes: diffFields(before, m) } : { entity: "material", entityId: m.id, action: "created" });
  // Product pages offer only available colours: refresh them.
  return commit(b, undefined, () => refreshPublicSite());
}

export async function setMaterialAvailable(m: Material, available: boolean): Promise<CommitResult> {
  return saveMaterial({ ...m, available }, m);
}

/** Writes a new `sort` for every colour whose position changed. */
export async function reorderMaterials(ordered: Material[]): Promise<CommitResult> {
  const b = batch();
  let changed = 0;
  ordered.forEach((m, i) => {
    const sort = i + 1;
    if (m.sort === sort) return;
    changed++;
    b.set(ref("materials", m.id), toDoc(Material.parse({ ...m, sort })));
  });
  if (changed === 0) return "saved";
  addEvent(b, { entity: "material", entityId: "board", action: "reordered" });
  return commit(b, undefined, () => refreshPublicSite());
}
