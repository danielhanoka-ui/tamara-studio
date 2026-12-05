"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useSyncExternalStore, type ReactNode } from "react";
import { cx, Notice } from "@/components/ui";
import { AdminDataProvider, useAdminData } from "../data/live";
import { browserPushDeps, refreshPush, registerAdminServiceWorker } from "../notifications";
import { awaitingReply } from "../logic/today";
import { FeedbackProvider } from "../ui/feedback";
import { BoxIcon, ChatIcon, GridIcon, MoreIcon, SunIcon } from "../ui/icons";
import { AuthGate } from "./AuthGate";

const tabs = [
  { href: "/admin", label: "היום", icon: SunIcon, match: (p: string) => p === "/admin" },
  { href: "/admin/inquiries", label: "פניות", icon: ChatIcon, match: (p: string) => p.startsWith("/admin/inquiries") },
  { href: "/admin/orders", label: "הזמנות", icon: BoxIcon, match: (p: string) => p.startsWith("/admin/orders") },
  { href: "/admin/catalog", label: "קטלוג", icon: GridIcon, match: (p: string) => p.startsWith("/admin/catalog") },
  {
    href: "/admin/more",
    label: "עוד",
    icon: MoreIcon,
    match: (p: string) => ["/admin/more", "/admin/materials", "/admin/categories","/admin/customers", "/admin/messages", "/admin/settings"].some((x) => p.startsWith(x)),
  },
];

function BottomNav() {
  const pathname = usePathname();
  const { inquiries } = useAdminData();
  // A1 in the app: the badge counts inquiries waiting for a first reply, live.
  const waiting = useMemo(() => awaitingReply(inquiries, new Date()).length, [inquiries]);
  return (
    <nav aria-label="ניווט ראשי" className="band-paper fixed inset-x-0 bottom-0 z-40 border-t border-line-strong bg-band pb-[env(safe-area-inset-bottom)]">
      <ul className="mx-auto grid max-w-xl grid-cols-5">
        {tabs.map((t) => {
          const active = t.match(pathname);
          const Icon = t.icon;
          const badge = t.href === "/admin/inquiries" && waiting > 0 ? waiting : 0;
          return (
            <li key={t.href}>
              <Link
                href={t.href}
                aria-current={active ? "page" : undefined}
                className={cx(
                  "relative flex min-h-16 flex-col items-center justify-center gap-1 text-small no-underline",
                  active ? "font-bold text-fg" : "font-medium text-fg-2",
                )}
              >
                {/* The current tab: a 3px bar over the hairline, and a bold, underlined label. */}
                {active ? <span aria-hidden="true" className="absolute inset-x-2 top-[-1.5px] h-[3px] bg-fg" /> : null}
                <span className="relative flex h-7 w-14 items-center justify-center">
                  <Icon size={24} />
                  {badge ? (
                    <span data-testid="inquiry-badge" className="absolute -top-1 end-1 inline-flex min-w-5 items-center justify-center rounded-control bg-ink px-1 text-micro leading-5 text-paper">
                      <bdi>{badge}</bdi>
                      <span className="sr-only"> מחכות למענה</span>
                    </span>
                  ) : null}
                </span>
                <span className={active ? "underline decoration-2 underline-offset-[0.3em]" : undefined}>{t.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function subscribeOnline(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

/**
 * The first snapshot always comes from the device cache, so `fromCache` alone would flash an offline line
 * on every load; the browser's own online state is the signal, with Firestore's cache flag as a second one.
 */
function OfflineLine() {
  const { fromCache, error } = useAdminData();
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
  if (error === "permission") {
    return (
      <div className="mx-auto max-w-xl px-4 pt-3">
        <Notice tone="error" role="alert">
          החיבור פג. כדאי לצאת ולהתחבר מחדש מהמסך ״עוד״.
        </Notice>
      </div>
    );
  }
  if (online || !fromCache) return null;
  return (
    <div className="mx-auto max-w-xl px-4 pt-3">
      <Notice tone="warning" role="status">
        בלי רשת כרגע. מה שתשמרו נשמר בטלפון ויעלה כשהרשת תחזור.
      </Notice>
    </div>
  );
}

/**
 * Registers the admin's service worker (the admin works without it, only not offline from a cold start and
 * without push), then refreshes this device's push token if notifications were enabled here: FCM rotates tokens.
 * Never asks for permission; that happens only from the button in Settings.
 */
function useServiceWorker() {
  useEffect(() => {
    registerAdminServiceWorker()
      .then(() => refreshPush(browserPushDeps()))
      .catch(() => {});
  }, []);
}

export function AdminShell({ uid, children }: { uid: string; children: ReactNode }) {
  useServiceWorker();
  return (
    <FeedbackProvider>
      <AuthGate uid={uid}>
        <AdminDataProvider>
          <OfflineLine />
          <main id="main" className="mx-auto max-w-xl px-4 pt-4 pb-[calc(88px+env(safe-area-inset-bottom))]">
            {children}
          </main>
          <BottomNav />
        </AdminDataProvider>
      </AuthGate>
    </FeedbackProvider>
  );
}
