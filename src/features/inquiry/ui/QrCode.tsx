"use client";

import { useEffect, useState } from "react";

const SIZE = 232;

/** QR code for a URL, drawn in the browser. The library is loaded only when a computer needs it. */
export function QrCode({ value, label }: { value: string; label: string }) {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    import("qrcode")
      .then((qr) => qr.toDataURL(value, { width: SIZE, margin: 2, errorCorrectionLevel: "M" }))
      .then((url) => {
        if (live) setSrc(url);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [value]);

  return (
    <div className="mx-auto grid size-[232px] place-items-center border border-line" data-testid="qr-code" data-value={value}>
      {src ? (
        // A data URL: next/image adds nothing here.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={label} width={SIZE} height={SIZE} />
      ) : (
        <span className="text-fg-2" role="status">
          מכינה את הקוד…
        </span>
      )}
    </div>
  );
}
