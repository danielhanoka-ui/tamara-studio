/**
 * Content-Security-Policy for the whole site, built from what the site actually loads. Pure and dependency-free
 * so `next.config.ts` can import it. Sent as Content-Security-Policy-Report-Only for now (see next.config.ts).
 *
 * Why 'unsafe-inline' for scripts: Next.js emits small inline bootstrap scripts, and a per-request nonce would
 * make every page dynamic (no CDN caching). Everything else is allow-listed by host.
 */

export type CspOptions = {
  /** Development server: allows eval (React refresh), the emulators on localhost and websockets. */
  dev?: boolean;
  /** GA4 measurement ID. Analytics hosts are allowed only when this is set. */
  gaMeasurementId?: string;
  /** Public media bucket origin or URL (NEXT_PUBLIC_MEDIA_BASE_URL). */
  mediaBaseUrl?: string;
};

const ANALYTICS = {
  script: ["https://www.googletagmanager.com"],
  connect: ["https://*.google-analytics.com", "https://*.analytics.google.com", "https://*.googletagmanager.com"],
  img: ["https://*.google-analytics.com", "https://*.googletagmanager.com"],
};

/** Firebase Auth (Google sign-in popup), Firestore, Storage, App Check and reCAPTCHA: the admin area and forms. */
const FIREBASE = {
  script: ["https://apis.google.com", "https://www.google.com/recaptcha/", "https://www.gstatic.com/recaptcha/"],
  connect: [
    "https://firestore.googleapis.com",
    "https://identitytoolkit.googleapis.com",
    "https://securetoken.googleapis.com",
    "https://www.googleapis.com",
    "https://firebaseinstallations.googleapis.com",
    // FCM token registration for admin push (src/features/admin/notifications.ts).
    "https://fcmregistrations.googleapis.com",
    "https://firebasestorage.googleapis.com",
    "https://storage.googleapis.com",
    "https://content-firebaseappcheck.googleapis.com",
    "https://recaptchaenterprise.googleapis.com",
  ],
  // 'self': the sign-in helper is served on the site's own domain (src/core/firebase/auth-proxy.ts).
  frame: ["'self'", "https://*.firebaseapp.com", "https://accounts.google.com", "https://www.google.com"],
  img: ["https://storage.googleapis.com", "https://firebasestorage.googleapis.com", "https://lh3.googleusercontent.com"],
};

const LOCAL = ["http://localhost:*", "http://127.0.0.1:*", "ws://localhost:*", "ws://127.0.0.1:*"];

function origin(url: string | undefined): string | undefined {
  if (!url) return undefined;
  try {
    return new URL(url).origin;
  } catch {
    return undefined;
  }
}

export function buildCsp(options: CspOptions = {}): string {
  const analytics = Boolean(options.gaMeasurementId);
  const media = origin(options.mediaBaseUrl);
  const dev = Boolean(options.dev);

  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": ["'self'", "'unsafe-inline'", ...(dev ? ["'unsafe-eval'"] : []), ...FIREBASE.script, ...(analytics ? ANALYTICS.script : [])],
    "style-src": ["'self'", "'unsafe-inline'"],
    // data: for the QR code, blob: for client-side previews, the media bucket for product photos.
    // In development the media variants come from the Storage emulator on localhost.
    "img-src": ["'self'", "data:", "blob:", ...FIREBASE.img, ...(media ? [media] : []), ...(analytics ? ANALYTICS.img : []), ...(dev ? LOCAL.filter((h) => h.startsWith("http")) : [])],
    "font-src": ["'self'"],
    "connect-src": ["'self'", ...FIREBASE.connect, ...(media ? [media] : []), ...(analytics ? ANALYTICS.connect : []), ...(dev ? LOCAL : [])],
    "media-src": ["'self'", "blob:", ...FIREBASE.img.slice(0, 2), ...(media ? [media] : [])],
    "frame-src": [...FIREBASE.frame],
    "worker-src": ["'self'", "blob:"],
    "manifest-src": ["'self'"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
  };

  const parts = Object.entries(directives).map(([name, values]) => `${name} ${[...new Set(values)].join(" ")}`);
  if (!dev) parts.push("upgrade-insecure-requests");
  return parts.join("; ");
}
