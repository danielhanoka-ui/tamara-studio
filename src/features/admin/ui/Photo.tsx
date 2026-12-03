"use client";

import { useEffect, useState } from "react";
import { cx } from "@/components/ui";
import { photoObjectUrl } from "../data/uploads";

const cache = new Map<string, string>();

/** A local URL for a product photo path (sample files directly, private uploads through Storage). */
export function usePhotoUrl(path: string | undefined): string | undefined {
  const known = path ? (cache.get(path) ?? (path.startsWith("/") ? path : undefined)) : undefined;
  const [fetched, setFetched] = useState<{ path: string; url: string } | null>(null);
  useEffect(() => {
    if (!path || known) return;
    let live = true;
    photoObjectUrl(path)
      .then((url) => {
        cache.set(path, url);
        if (live) setFetched({ path, url });
      })
      .catch(() => {
        // not reachable (offline, or removed): the thumbnail stays empty
      });
    return () => {
      live = false;
    };
  }, [path, known]);
  return known ?? (fetched && fetched.path === path ? fetched.url : undefined);
}

export function rememberLocalPhoto(path: string, url: string) {
  cache.set(path, url);
}

/** A square thumbnail. Plain <img>: the bucket is private, so these are local object URLs. */
export function PhotoThumb({ path, alt = "", size = 64, className }: { path?: string; alt?: string; size?: number; className?: string }) {
  const url = usePhotoUrl(path);
  return (
    <span className={cx("inline-block shrink-0 overflow-hidden border border-line bg-line", className)} style={{ width: size, height: size }}>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element -- object URLs from the private bucket; nothing for next/image to optimise
        <img src={url} alt={alt} width={size} height={size} className="size-full object-cover" />
      ) : null}
    </span>
  );
}
