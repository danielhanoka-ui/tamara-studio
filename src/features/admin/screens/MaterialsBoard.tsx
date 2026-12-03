"use client";

import { useState } from "react";
import type { Material, MaterialKind } from "@/core/schemas";
import { Button, ColorDrop } from "@/components/ui";
import { useAdminData } from "../data/live";
import { reorderMaterials, saveMaterial, setMaterialAvailable } from "../data/materials";
import { materialKindLabel } from "../logic/labels";
import { slugify } from "../logic/slug";
import { useFeedback } from "../ui/feedback";
import { ChoiceGroup, Section, Switch, TextField } from "../ui/fields";
import { ArrowDownIcon, ArrowUpIcon, PlusIcon } from "../ui/icons";
import { Empty, PageHeader, Ready, rowList } from "../ui/layout";

const kinds = Object.keys(materialKindLabel) as MaterialKind[];

function MaterialForm({ initial, onDone, existingIds }: { initial: Material | null; onDone: () => void; existingIds: Set<string> }) {
  const fb = useFeedback();
  const [m, setM] = useState<Material>(initial ?? { id: "", name: "", kind: "pigment", color: "#8DA487", available: true, sort: 999 });
  const [error, setError] = useState<string | null>(null);

  async function save() {
    if (!m.name.trim()) return setError("צריך שם לגוון");
    let id = m.id;
    if (!id) {
      const base = slugify(m.name);
      id = base;
      for (let n = 2; existingIds.has(id); n++) id = `${base}-${n}`;
    }
    try {
      fb.saved(await saveMaterial({ ...m, id, name: m.name.trim() }, initial), initial ? "הגוון עודכן" : "הגוון נוסף ללוח");
      onDone();
    } catch (e) {
      fb.failed(e);
    }
  }

  return (
    <Section title={initial ? `עריכת ״${initial.name}״` : "גוון חדש"}>
      <TextField label="שם הגוון" value={m.name} maxLength={40} onChange={(e) => (setM({ ...m, name: e.target.value }), setError(null))} error={error} />
      <ChoiceGroup legend="סוג" columns={2} value={m.kind} onChange={(kind) => setM({ ...m, kind })} options={kinds.map((k) => ({ value: k, label: materialKindLabel[k] }))} />
      <div className="flex items-center gap-4">
        <ColorDrop color={m.color} kind={m.kind} size={56} pour />
        <label className="flex flex-col gap-2 text-small font-medium">
          הצבע לתצוגה
          <input type="color" value={m.color} onChange={(e) => setM({ ...m, color: e.target.value.toUpperCase() })} className="h-12 w-24 cursor-pointer rounded-control border border-field bg-raised" />
        </label>
      </div>
      <div className="flex gap-3">
        <Button size="sm" className="flex-1" onClick={save}>
          לשמור
        </Button>
        <Button size="sm" variant="secondary" onClick={onDone}>
          ביטול
        </Button>
      </div>
    </Section>
  );
}

function Board() {
  const fb = useFeedback();
  const { materials } = useAdminData();
  const [editing, setEditing] = useState<Material | "new" | null>(null);
  const ids = new Set(materials.map((m) => m.id));

  async function toggle(m: Material, available: boolean) {
    try {
      fb.saved(await setMaterialAvailable(m, available), available ? `״${m.name}״ זמין` : `״${m.name}״ סומן לא זמין`);
    } catch (e) {
      fb.failed(e);
    }
  }

  async function move(i: number, to: number) {
    if (to < 0 || to >= materials.length) return;
    const next = [...materials];
    const [item] = next.splice(i, 1);
    next.splice(to, 0, item!);
    try {
      await reorderMaterials(next);
    } catch (e) {
      fb.failed(e);
    }
  }

  return (
    <>
      <PageHeader
        title="לוח הגוונים"
        back={{ href: "/admin/more", label: "עוד" }}
        sub="גוון שמסומן ״לא זמין״ לא מוצע ללקוחות בעמודי המוצר ובהדמיה."
        action={
          editing === null ? (
            <Button size="sm" icon={<PlusIcon size={20} />} onClick={() => setEditing("new")}>
              גוון
            </Button>
          ) : undefined
        }
      />
      {editing !== null ? (
        <div className="mb-4">
          <MaterialForm key={editing === "new" ? "new" : editing.id} initial={editing === "new" ? null : editing} existingIds={ids} onDone={() => setEditing(null)} />
        </div>
      ) : null}
      {materials.length === 0 ? (
        <Empty message="הלוח ריק. מוסיפים את הגוון הראשון." action={editing === null ? <Button onClick={() => setEditing("new")}>להוסיף גוון</Button> : undefined} />
      ) : (
        <ul className={rowList} data-testid="materials-list">
          {materials.map((m, i) => (
            <li key={m.id} className="flex items-center gap-3 border-b border-line px-1 py-3" data-testid={`material-${m.id}`}>
              <ColorDrop color={m.color} kind={m.kind} size={40} />
              <div className="flex min-w-0 flex-1 flex-col">
                <Switch label={m.name} hint={`${materialKindLabel[m.kind]} · ${m.available ? "זמין" : "לא זמין"}`} checked={m.available} onChange={(v) => toggle(m, v)} />
                <div className="flex gap-1">
                  <Button variant="ghost" onClick={() => setEditing(m)}>
                    עריכה<span className="sr-only"> של {m.name}</span>
                  </Button>
                  <button type="button" disabled={i === 0} onClick={() => move(i, i - 1)} className="ms-auto inline-flex size-12 cursor-pointer items-center justify-center rounded-control hover:bg-line disabled:cursor-not-allowed disabled:opacity-30">
                    <ArrowUpIcon size={20} />
                    <span className="sr-only">להזיז למעלה: {m.name}</span>
                  </button>
                  <button type="button" disabled={i === materials.length - 1} onClick={() => move(i, i + 1)} className="inline-flex size-12 cursor-pointer items-center justify-center rounded-control hover:bg-line disabled:cursor-not-allowed disabled:opacity-30">
                    <ArrowDownIcon size={20} />
                    <span className="sr-only">להזיז למטה: {m.name}</span>
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export function MaterialsBoard() {
  return (
    <Ready>
      <Board />
    </Ready>
  );
}
