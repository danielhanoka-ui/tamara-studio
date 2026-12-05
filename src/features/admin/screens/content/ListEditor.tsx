"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui";
import { newId } from "../../logic/token";
import { useFeedback } from "../../ui/feedback";
import { ArrowDownIcon, ArrowUpIcon, PlusIcon, TrashIcon } from "../../ui/icons";

/** Moves the item at `from` to `to`; out-of-range moves return the list unchanged. Pure; unit-tested. */
export function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
  if (from < 0 || from >= list.length || to < 0 || to >= list.length || from === to) return [...list];
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item!);
  return next;
}

const iconButton =
  "inline-flex size-12 cursor-pointer items-center justify-center rounded-control text-fg hover:bg-line disabled:cursor-not-allowed disabled:opacity-30";

type Focus = { id: string; target: "up" | "down" | "first" } | { id: null; target: "add" };

/**
 * An ordered list of small forms (FAQ questions, materials, care rows): add, edit, remove, and move up or down
 * with real buttons (no dragging), each named after its item for screen readers. Focus follows the item that
 * moved, goes to the new item's first field after adding, and to the next item (or "add") after removing.
 */
export function ListEditor<T extends { id: string }>({
  id,
  legend,
  hint,
  items,
  onChange,
  max,
  addLabel,
  create,
  itemTitle,
  itemName,
  confirmRemove,
  renderItem,
}: {
  /** The fieldset's id: the error summary links here for list-wide problems. */
  id: string;
  legend: ReactNode;
  hint?: ReactNode;
  items: readonly T[];
  onChange: (next: T[]) => void;
  max: number;
  addLabel: string;
  create: (id: string) => T;
  /** The visible title of each item ("שאלה 3"). */
  itemTitle: (item: T, index: number) => string;
  /** How the move and remove buttons name the item for a screen reader (its text, or the title when empty). */
  itemName: (item: T, index: number) => string;
  /** Ask before removing an item with text in it. */
  confirmRemove?: { title: string; body: string };
  renderItem: (item: T, update: (patch: Partial<T>) => void, index: number) => ReactNode;
}) {
  const fb = useFeedback();
  const root = useRef<HTMLFieldSetElement>(null);
  const [focus, setFocus] = useState<Focus | null>(null);

  useEffect(() => {
    if (!focus || !root.current) return;
    const el = root.current;
    const pick = (selector: string) => el.querySelector<HTMLElement>(selector);
    let target: HTMLElement | null = null;
    if (focus.id === null) target = pick('[data-list-add="true"]');
    else if (focus.target === "first") target = pick(`[data-item="${focus.id}"] input, [data-item="${focus.id}"] textarea`);
    else {
      const wanted = pick(`[data-item="${focus.id}"] [data-move="${focus.target}"]`);
      target = wanted && !(wanted as HTMLButtonElement).disabled ? wanted : pick(`[data-item="${focus.id}"] [data-move="${focus.target === "up" ? "down" : "up"}"]`);
    }
    target?.focus();
    setFocus(null);
  }, [focus]);

  const update = (i: number) => (patch: Partial<T>) => onChange(items.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  function move(i: number, to: number, target: "up" | "down") {
    onChange(moveItem(items, i, to));
    setFocus({ id: items[i]!.id, target });
  }

  async function remove(i: number) {
    const item = items[i]!;
    const hasText = Object.entries(item).some(([k, v]) => k !== "id" && typeof v === "string" && v.trim() !== "");
    if (confirmRemove && hasText && !(await fb.confirm({ ...confirmRemove, confirm: "למחוק", danger: true }))) return;
    const next = items.filter((_, j) => j !== i);
    onChange(next);
    const neighbour = next[i] ?? next[i - 1];
    setFocus(neighbour ? { id: neighbour.id, target: "first" } : { id: null, target: "add" });
  }

  function add() {
    const item = create(newId());
    onChange([...items, item]);
    setFocus({ id: item.id, target: "first" });
  }

  return (
    <fieldset ref={root} id={id} tabIndex={-1} className="flex flex-col gap-3">
      <legend className="mb-1 text-lead font-semibold">{legend}</legend>
      {hint ? <p className="text-small leading-snug text-fg-2">{hint}</p> : null}
      <ol className="flex flex-col border-t border-line">
        {items.map((item, i) => {
          const name = itemName(item, i);
          return (
            <li key={item.id} data-item={item.id} className="flex flex-col gap-3 border-b border-line py-4">
              <div className="flex items-center gap-1">
                <h3 className="flex-1 font-semibold text-fg-2">{itemTitle(item, i)}</h3>
                <button type="button" data-move="up" disabled={i === 0} onClick={() => move(i, i - 1, "up")} className={iconButton}>
                  <ArrowUpIcon size={20} />
                  <span className="sr-only">להזיז למעלה: {name}</span>
                </button>
                <button type="button" data-move="down" disabled={i === items.length - 1} onClick={() => move(i, i + 1, "down")} className={iconButton}>
                  <ArrowDownIcon size={20} />
                  <span className="sr-only">להזיז למטה: {name}</span>
                </button>
                <button type="button" onClick={() => remove(i)} className={iconButton}>
                  <TrashIcon size={20} />
                  <span className="sr-only">למחוק: {name}</span>
                </button>
              </div>
              {renderItem(item, update(i), i)}
            </li>
          );
        })}
      </ol>
      {items.length < max ? (
        <div>
          <Button variant="secondary" size="sm" icon={<PlusIcon size={20} />} onClick={add} data-list-add="true">
            {addLabel}
          </Button>
        </div>
      ) : (
        <p className="text-small text-fg-2">
          אפשר עד <bdi>{max}</bdi>. כדי להוסיף, מוחקים אחד קודם.
        </p>
      )}
    </fieldset>
  );
}
