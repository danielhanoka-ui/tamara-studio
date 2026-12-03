"use client";

import { useMemo, useSyncExternalStore } from "react";
import { defaultReplyLine, replyLine, type ReplyLine, type ReplySettings } from "@/features/inquiry/reply-time";

const MINUTE = 60_000;

function subscribeMinute(onChange: () => void): () => void {
  const id = setInterval(onChange, 30_000);
  return () => clearInterval(id);
}
const currentMinute = () => Math.floor(Date.now() / MINUTE);
const serverMinute = () => null;

/**
 * The reply line for the visitor's actual moment. Server render and hydration use the neutral line
 * (product pages are CDN cached, so the server's clock says nothing about the visitor's), then the
 * browser switches to the line for now and keeps it current.
 */
export function useReplyLine(settings: ReplySettings): ReplyLine {
  const minute = useSyncExternalStore(subscribeMinute, currentMinute, serverMinute);
  return useMemo(() => (minute === null ? defaultReplyLine(settings) : replyLine(settings, new Date(minute * MINUTE))), [minute, settings]);
}
