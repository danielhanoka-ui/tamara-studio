"use client";

/**
 * Feedback after every action: a toast (announced through aria-live) and a confirmation dialog for anything
 * destructive. Both are provided once by the admin shell.
 */
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Button, cx, ErrorMark, InfoMark, TickMark } from "@/components/ui";
import type { CommitResult } from "../data/base";

type Toast = { id: number; text: string; tone: "ok" | "err" | "info" };
type ConfirmRequest = { title: string; body?: string; confirm: string; danger?: boolean; resolve: (ok: boolean) => void };

type FeedbackApi = {
  toast: (text: string, tone?: Toast["tone"]) => void;
  /** "נשמר" or "נשמר בטלפון, יעלה כשתחזור הרשת", from a commit result. */
  saved: (result: CommitResult, text?: string) => void;
  failed: (e?: unknown) => void;
  confirm: (req: Omit<ConfirmRequest, "resolve">) => Promise<boolean>;
};

const Ctx = createContext<FeedbackApi | null>(null);

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [request, setRequest] = useState<ConfirmRequest | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const seq = useRef(0);

  const toast = useCallback((text: string, tone: Toast["tone"] = "ok") => {
    const id = ++seq.current;
    setToasts((t) => [...t.slice(-2), { id, text, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), tone === "err" ? 7000 : 3500);
  }, []);

  const api: FeedbackApi = {
    toast,
    saved: (result, text = "נשמר") => toast(result === "queued" ? `${text} בטלפון. יעלה לאתר כשתחזור הרשת` : text, result === "queued" ? "info" : "ok"),
    failed: (e) => {
      const code = (e as { code?: string } | undefined)?.code;
      toast(code === "permission-denied" ? "אין הרשאה לשמור. כדאי להתחבר מחדש." : "לא הצלחתי לשמור. מה שהקלדת נשאר כאן, אפשר לנסות שוב.", "err");
    },
    confirm: (req) => new Promise<boolean>((resolve) => setRequest({ ...req, resolve })),
  };

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (request && !d.open) d.showModal();
    if (!request && d.open) d.close();
  }, [request]);

  function answer(ok: boolean) {
    request?.resolve(ok);
    setRequest(null);
  }

  return (
    <Ctx.Provider value={api}>
      {children}
      <div aria-live="polite" role="status" className="pointer-events-none fixed inset-x-0 bottom-[calc(144px+env(safe-area-inset-bottom))] z-50 flex flex-col items-center gap-2 px-4">
        {toasts.map((t) => {
          const Mark = t.tone === "err" ? ErrorMark : t.tone === "info" ? InfoMark : TickMark;
          return (
            <p
              key={t.id}
              data-testid="toast"
              className={cx(
                "pointer-events-none flex max-w-md items-start gap-3 border border-line-strong border-s-[3px] bg-band px-4 py-3 text-body font-semibold",
                t.tone === "err" ? "border-error text-error" : "border-s-fg text-fg",
              )}
            >
              <Mark className="mt-[0.2em] shrink-0" />
              <span>{t.text}</span>
            </p>
          );
        })}
      </div>
      <dialog
        ref={dialog}
        aria-labelledby="confirm-title"
        onCancel={(e) => {
          e.preventDefault();
          answer(false);
        }}
        className="ui-dialog band-paper m-auto w-[min(92vw,26rem)] border-t-[3px] border-fg bg-band p-6 text-fg"
      >
        {request ? (
          <div className="flex flex-col gap-4">
            <h2 id="confirm-title" className="font-display text-subtitle leading-[1.25] font-semibold">
              {request.title}
            </h2>
            {request.body ? <p className="text-fg-2">{request.body}</p> : null}
            <div className="flex flex-col gap-2">
              {request.danger ? (
                <Button variant="secondary" onClick={() => answer(true)} className="border-error! text-error! hover:bg-error! hover:text-paper!" fullWidth>
                  {request.confirm}
                </Button>
              ) : (
                <Button onClick={() => answer(true)} fullWidth>
                  {request.confirm}
                </Button>
              )}
              <Button variant="secondary" onClick={() => answer(false)} fullWidth autoFocus>
                ביטול
              </Button>
            </div>
          </div>
        ) : null}
      </dialog>
    </Ctx.Provider>
  );
}

export function useFeedback(): FeedbackApi {
  const v = useContext(Ctx);
  if (!v) throw new Error("useFeedback outside FeedbackProvider");
  return v;
}
