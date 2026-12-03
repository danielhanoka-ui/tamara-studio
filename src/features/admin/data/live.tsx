"use client";

/**
 * Live data for the whole admin. A one-person studio has hundreds of documents, not millions, so the shell
 * subscribes once to each collection Tamara works with and every screen reads from memory: switching tabs
 * is instant, counts are always current, and everything works from the offline cache when the network is
 * weak. Each document is validated with its schema; one that does not parse is skipped (and counted).
 */
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { limit, onSnapshot, orderBy, query, where, type DocumentData, type Query, type QuerySnapshot } from "firebase/firestore";
import {
  AdminEvent,
  Category,
  Customer,
  Inquiry,
  Material,
  MessageTemplate,
  Order,
  Product,
  Settings,
  type MessageTemplateKey,
} from "@/core/schemas";
import { defaultMessageTemplates, defaultSettings } from "@/core/defaults";
import { col, ref } from "./base";

type Parser<T> = { safeParse: (v: unknown) => { success: true; data: T } | { success: false } };

function parseSnap<T>(snap: QuerySnapshot<DocumentData>, schema: Parser<T>): { items: T[]; invalid: number } {
  const items: T[] = [];
  let invalid = 0;
  for (const d of snap.docs) {
    const r = schema.safeParse({ ...d.data(), id: d.id });
    if (r.success) items.push(r.data);
    else invalid++;
  }
  return { items, invalid };
}

export type AdminData = {
  ready: boolean;
  /** Firestore refused (usually: the sign-in expired). */
  error: string | null;
  /** True while showing data from the device only. */
  fromCache: boolean;
  products: Product[];
  categories: Category[];
  materials: Material[];
  inquiries: Inquiry[];
  orders: Order[];
  customers: Customer[];
  templates: Record<MessageTemplateKey, MessageTemplate>;
  settings: Settings;
  invalid: number;
};

const Ctx = createContext<AdminData | null>(null);

const defaultsByKey = Object.fromEntries(defaultMessageTemplates.map((t) => [t.key, t])) as Record<MessageTemplateKey, MessageTemplate>;

export function AdminDataProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Omit<AdminData, "ready" | "invalid"> & { loaded: Set<string>; invalidBy: Record<string, number> }>(() => ({
    error: null,
    fromCache: false,
    products: [],
    categories: [],
    materials: [],
    inquiries: [],
    orders: [],
    customers: [],
    templates: defaultsByKey,
    settings: defaultSettings,
    loaded: new Set(),
    invalidBy: {},
  }));

  useEffect(() => {
    const onError = (e: { code?: string }) =>
      setState((s) => ({ ...s, error: e.code === "permission-denied" ? "permission" : "error" }));

    function listen<T>(name: string, q: Query<DocumentData>, schema: Parser<T>, apply: (items: T[]) => Partial<AdminData>) {
      return onSnapshot(
        q,
        { includeMetadataChanges: false },
        (snap: QuerySnapshot<DocumentData>) => {
          const { items, invalid } = parseSnap(snap, schema);
          setState((s) => {
            const loaded = new Set(s.loaded);
            loaded.add(name);
            return { ...s, ...apply(items), loaded, error: null, fromCache: snap.metadata.fromCache, invalidBy: { ...s.invalidBy, [name]: invalid } };
          });
        },
        onError,
      );
    }

    const unsubs = [
      listen("products", col("products"), Product, (products) => ({ products: products.sort((a, b) => a.sort - b.sort || b.updatedAt.localeCompare(a.updatedAt)) })),
      listen("categories", col("categories"), Category, (categories) => ({ categories: categories.sort((a, b) => a.sort - b.sort) })),
      listen("materials", col("materials"), Material, (materials) => ({ materials: materials.sort((a, b) => a.sort - b.sort) })),
      listen("inquiries", query(col("inquiries"), orderBy("createdAt", "desc"), limit(500)), Inquiry, (inquiries) => ({ inquiries })),
      listen("orders", query(col("orders"), orderBy("createdAt", "desc"), limit(500)), Order, (orders) => ({ orders })),
      listen("customers", col("customers"), Customer, (customers) => ({ customers: customers.sort((a, b) => a.name.localeCompare(b.name, "he")) })),
      listen("templates", col("messageTemplates"), MessageTemplate, (list) => ({
        templates: { ...defaultsByKey, ...Object.fromEntries(list.map((t) => [t.key, t])) } as Record<MessageTemplateKey, MessageTemplate>,
      })),
      onSnapshot(
        ref("settings", "main"),
        (snap) => {
          const r = Settings.safeParse(snap.data() ?? defaultSettings);
          setState((s) => {
            const loaded = new Set(s.loaded);
            loaded.add("settings");
            return { ...s, settings: r.success ? r.data : defaultSettings, loaded };
          });
        },
        onError,
      ),
    ];
    return () => unsubs.forEach((u) => u());
  }, []);

  const value = useMemo<AdminData>(() => {
    const { loaded, invalidBy, ...rest } = state;
    return { ...rest, ready: loaded.size >= 8, invalid: Object.values(invalidBy).reduce((a, b) => a + b, 0) };
  }, [state]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAdminData(): AdminData {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAdminData outside AdminDataProvider");
  return v;
}

/** The change log of one order, inquiry, product…, newest first. */
export function useEvents(entity: AdminEvent["entity"], entityId: string | undefined): AdminEvent[] {
  const [events, setEvents] = useState<AdminEvent[]>([]);
  useEffect(() => {
    if (!entityId) return;
    return onSnapshot(
      query(col("events"), where("entityId", "==", entityId), limit(200)),
      (snap) => {
        const { items } = parseSnap(snap, AdminEvent);
        setEvents(items.filter((e) => e.entity === entity).sort((a, b) => b.at.localeCompare(a.at)));
      },
      () => setEvents([]),
    );
  }, [entity, entityId]);
  return events;
}
