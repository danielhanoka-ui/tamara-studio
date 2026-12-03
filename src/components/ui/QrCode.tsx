import QRCode from "qrcode";
import { cx } from "./cx";

export type QrCodeProps = {
  /** The URL (or any text) to encode. */
  value: string;
  /** Rendered size in px. */
  size?: number;
  /** Accessible name. Defaults to a generic description; the dialog around it explains what to do. */
  label?: string;
  className?: string;
};

/**
 * A QR code drawn as one SVG path in currentColor (dark ink on paper), so it uses the palette instead of
 * the library's hard-coded black. Generated synchronously; safe on the server and the client.
 */
export function QrCode({ value, size = 224, label = "קוד QR לפתיחה בטלפון", className }: QrCodeProps) {
  const qr = QRCode.create(value, { errorCorrectionLevel: "M" });
  const n = qr.modules.size;
  const quiet = 3;
  let d = "";
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (qr.modules.get(y, x)) d += `M${x + quiet} ${y + quiet}h1v1h-1z`;
    }
  }
  const box = n + quiet * 2;
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${box} ${box}`}
      width={size}
      height={size}
      shapeRendering="crispEdges"
      className={cx("bg-paper text-ink", className)}
    >
      <path d={d} fill="currentColor" />
    </svg>
  );
}
