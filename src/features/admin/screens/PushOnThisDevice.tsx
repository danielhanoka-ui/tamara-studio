"use client";

import { useEffect, useState } from "react";
import { Button, Notice, type NoticeTone } from "@/components/ui";
import {
  browserPushDeps,
  derivePushStatus,
  disablePush,
  enablePush,
  readPushEnvironment,
  sendTestPush,
  type EnablePushResult,
  type PushEnvironment,
  type PushStatus,
  type TestPushResult,
} from "../notifications";

/** What each state says. Plural address, like the rest of the admin. */
function statusCopy(status: PushStatus, env: PushEnvironment): { tone: NoticeTone; text: string } {
  switch (status) {
    case "not_configured":
      return {
        tone: "info",
        text: "התראות דחיפה עוד לא הוגדרו בשרת. עד אז פנייה חדשה מופיעה באפליקציה, עם מונה על לשונית ״פניות״ וברשימה במסך ״היום״.",
      };
    case "ios_install":
      return {
        tone: "info",
        text: "כדי לקבל התראות באייפון, יש להוסיף את האתר למסך הבית ולפתוח משם. בספארי: כפתור השיתוף, ״הוספה למסך הבית״, ואז נכנסים מהסמל החדש וחוזרים למסך הזה. צריך iOS 16.4 ומעלה.",
      };
    case "unsupported":
      return env.ios
        ? { tone: "warning", text: "האייפון הזה עוד לא תומך בהתראות מהאתר. אחרי עדכון ל־iOS 16.4 ומעלה אפשר יהיה להפעיל אותן כאן." }
        : { tone: "warning", text: "הדפדפן הזה לא תומך בהתראות דחיפה. בטלפון אנדרואיד הן עובדות בכרום, ובאייפון מהאתר שנוסף למסך הבית." };
    case "denied":
      return {
        tone: "warning",
        text: "ההתראות חסומות בטלפון הזה, ולכן אי אפשר להפעיל אותן מכאן. באייפון: בהגדרות הטלפון, ״התראות״, בוחרים את האפליקציה ומאפשרים. באנדרואיד: בכרום, הסמל שליד הכתובת, ״הרשאות״, ומאפשרים התראות; אם האתר במסך הבית, זה בהגדרות האפליקציה. אחר כך חוזרים לכאן.",
      };
    case "off":
      return { tone: "info", text: "הטלפון הזה לא מקבל התראות על פניות חדשות." };
    case "on":
      return { tone: "success", text: "הטלפון הזה מקבל התראות על פניות חדשות." };
  }
}

const enableMessages: Record<Exclude<EnablePushResult, { ok: true }>["reason"], string | null> = {
  denied: null, // the status line explains how to unblock
  dismissed: "ההתראות לא אושרו. אפשר לנסות שוב.",
  token: "לא הצלחתי לרשום את הטלפון להתראות. כדאי לנסות שוב בעוד רגע.",
  server: "הטלפון אישר התראות, אבל השמירה בשרת נכשלה. כדאי לנסות שוב.",
};

const testMessages: Record<TestPushResult, { tone: NoticeTone; text: string }> = {
  sent: { tone: "success", text: "התראת בדיקה נשלחה. היא אמורה להופיע בעוד כמה שניות." },
  no_devices: { tone: "error", text: "הטלפון הזה לא רשום בשרת. כדאי לכבות ולהפעיל שוב." },
  not_delivered: { tone: "error", text: "השרת לא הצליח למסור את ההתראה לטלפון. כדאי לכבות ולהפעיל שוב." },
  failed: { tone: "error", text: "שליחת הבדיקה נכשלה. כדאי לנסות שוב." },
};

/**
 * Settings > התראות > "בטלפון הזה": turns Web Push on or off for this device and sends a test notification.
 * Permission is asked only from the enable button. `pushSwitchOn` is the "התראה לטלפון" switch above it: with
 * it off the server sends no inquiry notifications, though the test still arrives.
 */
export function PushOnThisDevice({ pushSwitchOn }: { pushSwitchOn: boolean }) {
  const [env, setEnv] = useState<PushEnvironment | null>(null);
  const [busy, setBusy] = useState<"enable" | "disable" | "test" | null>(null);
  const [message, setMessage] = useState<{ tone: NoticeTone; text: string } | null>(null);

  // Read on mount, and again when the page comes back (permission may have changed in the phone's settings).
  useEffect(() => {
    let live = true;
    const read = () => void readPushEnvironment().then((next) => live && setEnv(next));
    const onVisible = () => {
      if (document.visibilityState === "visible") read();
    };
    read();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      live = false;
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  async function refresh() {
    setEnv(await readPushEnvironment());
  }

  async function enable() {
    setMessage(null);
    setBusy("enable");
    // enablePush asks for permission before anything else is awaited: Safari only asks inside the tap.
    const result = await enablePush(browserPushDeps());
    await refresh();
    setBusy(null);
    if (result.ok) {
      setMessage({ tone: "success", text: "ההתראות הופעלו. כדאי לשלוח התראת בדיקה ולראות שהיא מגיעה." });
    } else {
      const text = enableMessages[result.reason];
      if (text) setMessage({ tone: "error", text });
    }
  }

  async function disable() {
    setMessage(null);
    setBusy("disable");
    await disablePush(browserPushDeps());
    await refresh();
    setBusy(null);
    setMessage({ tone: "success", text: "ההתראות כובו בטלפון הזה." });
  }

  async function test() {
    setMessage(null);
    setBusy("test");
    const result = await sendTestPush((input, init) => fetch(input, init));
    setBusy(null);
    setMessage(testMessages[result]);
  }

  const status = env ? derivePushStatus(env) : null;
  const copy = status && env ? statusCopy(status, env) : { tone: "info" as const, text: "בודקים אם הטלפון הזה יכול לקבל התראות…" };

  return (
    <div className="flex flex-col gap-3" data-testid="push-device" data-status={status ?? "checking"}>
      <h3 className="text-small font-medium">בטלפון הזה</h3>
      <Notice tone={copy.tone}>{copy.text}</Notice>
      {status === "on" && !pushSwitchOn ? (
        <Notice tone="warning">המתג ״התראה לטלפון״ כבוי, ולכן לא יישלחו התראות על פניות חדשות. התראת בדיקה תגיע בכל זאת.</Notice>
      ) : null}
      {status === "off" ? (
        <div>
          <Button variant="secondary" size="sm" disabled={busy !== null} onClick={enable}>
            {busy === "enable" ? "מפעילים…" : "הפעלת התראות בטלפון הזה"}
          </Button>
        </div>
      ) : null}
      {status === "on" ? (
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" size="sm" disabled={busy !== null} onClick={test}>
            {busy === "test" ? "שולחים…" : "שליחת התראת בדיקה"}
          </Button>
          <Button variant="ghost" size="sm" disabled={busy !== null} onClick={disable}>
            {busy === "disable" ? "מכבים…" : "כיבוי בטלפון הזה"}
          </Button>
        </div>
      ) : null}
      <div aria-live="polite">{message ? <Notice tone={message.tone}>{message.text}</Notice> : null}</div>
    </div>
  );
}
