"use client";

import { useRef, useState } from "react";
import type { ProductImage } from "@/core/schemas";
import { Button, buttonClasses, cx, FieldError, Notice } from "@/components/ui";
import { isProcessedPhoto, MAX_BYTES, MAX_PHOTOS, PhotoProcessingError, processProductPhoto, readImageSize, uploadProductPhoto } from "../../data/uploads";
import { isUnsupportedPhotoFile, processingFailureMessage, UNREADABLE_PHOTO_MESSAGE } from "../../logic/photoErrors";
import { useFeedback } from "../../ui/feedback";
import { ArrowDownIcon, ArrowUpIcon, CameraIcon, PlusIcon, TrashIcon } from "../../ui/icons";
import { rememberLocalPhoto, usePhotoUrl } from "../../ui/Photo";
import { inputClass } from "../../ui/fields";

type Pending = { key: string; name: string; progress: number; error?: string };

/** Local object URLs of files picked in this session, by upload path, for the thumbnail after processing. */
const localPhotos = new Map<string, string>();
let keySeq = 0;
const newKey = () => ++keySeq;

/** A file picker drawn as a secondary button: the screen's one primary button is "הבא" in the action bar. */
const pickerClass = cx(
  buttonClasses({ variant: "secondary" }),
  "relative flex-1 has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-3 has-[:focus-visible]:outline-focus",
);

function PhotoCard({
  image,
  index,
  count,
  onAlt,
  onMove,
  onRemove,
  onRetry,
  retrying,
  showError,
}: {
  image: ProductImage;
  index: number;
  count: number;
  onAlt: (alt: string) => void;
  onMove: (to: number) => void;
  onRemove: () => void;
  onRetry: () => void;
  retrying: boolean;
  showError: boolean;
}) {
  const url = usePhotoUrl(image.path);
  const altId = `alt-${index}`;
  const missing = showError && !image.alt.trim();
  const processed = isProcessedPhoto(image.path);
  return (
    <li className="flex gap-4 border-b border-line px-1 py-4" data-testid="photo-item" data-processed={processed ? "true" : "false"}>
      <span className="relative block h-30 w-24 shrink-0 overflow-hidden border border-line bg-line">
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element -- local object URL of a private upload
          <img src={url} alt="" className="size-full object-cover" />
        ) : null}
        {index === 0 ? <span className="absolute inset-x-0 bottom-0 bg-ink py-0.5 text-center text-micro text-paper">ראשית</span> : null}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <label htmlFor={altId} className={cx("text-small font-medium", missing ? "text-error" : "text-fg")}>
          מה רואים בתמונה <span className="font-normal text-fg-2">(חובה)</span>
        </label>
        <input
          id={altId}
          value={image.alt}
          maxLength={200}
          onChange={(e) => onAlt(e.target.value)}
          placeholder="למשל: מגש עגול בכחול, מבט מלמעלה"
          aria-invalid={missing || undefined}
          aria-describedby={missing ? `${altId}-err` : undefined}
          className={cx(inputClass, "min-h-11 text-body")}
        />
        {missing ? <FieldError id={`${altId}-err`}>צריך תיאור קצר</FieldError> : null}
        {!processed ? (
          <Notice tone="warning" role="status">
            <div className="flex flex-wrap items-center gap-x-3">
              <span className="font-semibold text-fg">{retrying ? "מכינה את התמונה לאתר…" : "התמונה עוד לא הוכנה לאתר, ולא תופיע בו."}</span>
              {!retrying ? (
                <Button variant="ghost" onClick={onRetry}>
                  לנסות שוב
                </Button>
              ) : null}
            </div>
          </Notice>
        ) : null}
        <div className="flex gap-1">
          <button type="button" onClick={() => onMove(index - 1)} disabled={index === 0} className="inline-flex size-12 cursor-pointer items-center justify-center rounded-control border border-line-strong hover:bg-line disabled:cursor-not-allowed disabled:opacity-40">
            <ArrowUpIcon size={20} />
            <span className="sr-only">להזיז קדימה</span>
          </button>
          <button type="button" onClick={() => onMove(index + 1)} disabled={index === count - 1} className="inline-flex size-12 cursor-pointer items-center justify-center rounded-control border border-line-strong hover:bg-line disabled:cursor-not-allowed disabled:opacity-40">
            <ArrowDownIcon size={20} />
            <span className="sr-only">להזיז אחורה</span>
          </button>
          <button type="button" onClick={onRemove} className="ms-auto inline-flex size-12 cursor-pointer items-center justify-center rounded-control text-error hover:bg-line">
            <TrashIcon size={20} />
            <span className="sr-only">להסיר את התמונה</span>
          </button>
        </div>
      </div>
    </li>
  );
}

/** Step 2: camera or gallery, up to eight photos, upload progress, order, alt text. */
export function PhotosStep({
  productId,
  images,
  onChange,
  showErrors,
  onBusyChange,
}: {
  productId: string;
  images: ProductImage[];
  onChange: (update: (images: ProductImage[]) => ProductImage[]) => void;
  showErrors: boolean;
  onBusyChange: (busy: boolean) => void;
}) {
  const fb = useFeedback();
  const [pending, setPending] = useState<Pending[]>([]);
  const [retrying, setRetrying] = useState<ReadonlySet<string>>(new Set());
  const active = useRef(0);
  const begin = () => {
    active.current++;
    onBusyChange(true);
  };
  const end = () => {
    active.current--;
    if (active.current === 0) onBusyChange(false);
  };

  /** Turns an upload into public variants. On failure the image keeps its upload path: marked, with a retry. */
  async function processInto(uploadPath: string): Promise<boolean> {
    try {
      const done = await processProductPhoto(uploadPath);
      const local = localPhotos.get(uploadPath);
      if (local) rememberLocalPhoto(done.path, local);
      onChange((imgs) => imgs.map((x) => (x.path === uploadPath ? { ...x, path: done.path, width: done.width, height: done.height, ...(done.dominantColor ? { dominantColor: done.dominantColor } : {}) } : x)));
      return true;
    } catch (e) {
      fb.toast(e instanceof PhotoProcessingError ? processingFailureMessage(e.status, e.code) : processingFailureMessage(0), "err");
      return false;
    }
  }

  async function retry(path: string) {
    setRetrying((r) => new Set(r).add(path));
    begin();
    try {
      await processInto(path);
    } finally {
      setRetrying((r) => {
        const next = new Set(r);
        next.delete(path);
        return next;
      });
      end();
    }
  }
  const room = MAX_PHOTOS - images.length - pending.filter((p) => !p.error).length;

  async function addFiles(list: FileList | null) {
    if (!list?.length) return;
    const files = [...list].slice(0, Math.max(0, room));
    if (list.length > files.length) fb.toast(`אפשר עד ${MAX_PHOTOS} תמונות למוצר`, "info");
    for (const file of files) {
      const key = `${file.name}-${file.size}-${newKey()}`;
      if (!file.type.startsWith("image/")) {
        fb.toast("אפשר להעלות רק תמונות", "err");
        continue;
      }
      if (file.size > MAX_BYTES) {
        fb.toast("התמונה גדולה מדי (עד 15MB)", "err");
        continue;
      }
      if (isUnsupportedPhotoFile(file)) {
        // The pipeline cannot decode HEIC: say so now, before uploading something that can never be published.
        fb.toast(UNREADABLE_PHOTO_MESSAGE, "err");
        continue;
      }
      setPending((p) => [...p, { key, name: file.name, progress: 0 }]);
      begin();
      let uploaded: string | null = null;
      try {
        const size = await readImageSize(file);
        const handle = uploadProductPhoto(productId, file, (progress) => setPending((p) => p.map((x) => (x.key === key ? { ...x, progress } : x))));
        await handle.promise;
        uploaded = handle.path;
        const local = URL.createObjectURL(file);
        localPhotos.set(handle.path, local);
        rememberLocalPhoto(handle.path, local);
        // Shown at once with the browser's size; processing then replaces path and size with the pipeline's.
        onChange((imgs) => [...imgs, { path: handle.path, width: size.width, height: size.height, alt: "" }]);
        setPending((p) => p.filter((x) => x.key !== key));
      } catch (e) {
        const msg = (e as Error).message === "decode" ? UNREADABLE_PHOTO_MESSAGE : navigator.onLine ? "ההעלאה לא הצליחה" : "אין רשת. התמונה תעלה כשתבחרו אותה שוב עם רשת.";
        setPending((p) => p.map((x) => (x.key === key ? { ...x, error: msg } : x)));
      }
      try {
        if (uploaded) await processInto(uploaded);
      } finally {
        end();
      }
    }
  }

  function move(from: number, to: number) {
    onChange((imgs) => {
      if (to < 0 || to >= imgs.length) return imgs;
      const next = [...imgs];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item!);
      return next;
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <p className="text-fg-2">
        עד <bdi>{MAX_PHOTOS}</bdi> תמונות. הראשונה מופיעה בכרטיס בקטלוג. צילום באור יום, על משטח ביתי.
      </p>
      {room > 0 ? (
        <div className="flex gap-3">
          <label className={pickerClass}>
            <CameraIcon size={22} />
            לצלם
            <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => (addFiles(e.target.files), (e.target.value = ""))} />
          </label>
          <label className={pickerClass}>
            <PlusIcon size={22} />
            מהגלריה
            <input type="file" accept="image/*" multiple className="sr-only" data-testid="photo-input" onChange={(e) => (addFiles(e.target.files), (e.target.value = ""))} />
          </label>
        </div>
      ) : (
        <Notice tone="info">הגעתם למקסימום של <bdi>{MAX_PHOTOS}</bdi> תמונות.</Notice>
      )}

      {pending.length ? (
        <ul className="flex flex-col border-t border-line" aria-live="polite">
          {pending.map((p) => (
            <li key={p.key} className="flex flex-col gap-1 border-b border-line px-1 py-3">
              {p.error ? (
                <span className="flex items-center justify-between gap-2 text-error">
                  {p.error}
                  <Button variant="ghost" onClick={() => setPending((x) => x.filter((y) => y.key !== p.key))}>
                    הבנתי
                  </Button>
                </span>
              ) : (
                <>
                  <span className="text-small">מעלה תמונה…</span>
                  <progress value={p.progress} max={1} aria-label="התקדמות ההעלאה" className="h-2 w-full accent-fg" />
                </>
              )}
            </li>
          ))}
        </ul>
      ) : null}

      {images.length ? (
        <ul className="flex flex-col border-t border-line">
          {images.map((img, i) => (
            <PhotoCard
              key={img.path}
              image={img}
              index={i}
              count={images.length}
              showError={showErrors}
              onAlt={(alt) => onChange((imgs) => imgs.map((x, j) => (j === i ? { ...x, alt } : x)))}
              onMove={(to) => move(i, to)}
              onRetry={() => retry(img.path)}
              retrying={retrying.has(img.path)}
              onRemove={async () => {
                if (await fb.confirm({ title: "להסיר את התמונה?", confirm: "להסיר", danger: true })) onChange((imgs) => imgs.filter((_, j) => j !== i));
              }}
            />
          ))}
        </ul>
      ) : pending.length === 0 ? (
        <p className="rounded-control border border-dashed border-fg-2 px-4 py-6 text-center text-fg-2">עוד אין תמונות. אפשר לצלם עכשיו או לבחור מהגלריה.</p>
      ) : null}
    </div>
  );
}
