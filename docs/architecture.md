# Architecture

The site is one Next.js 16 application deployed to Firebase App Hosting. It serves the public storefront, the
admin PWA and every API route from the same Cloud Run service. All state lives in one Google Cloud project
(`tamara-design`, Firebase on the Blaze plan).

The original planning document, in Hebrew, with cost estimates and the reasoning behind each service, is
[06-architecture-gcp.md](06-architecture-gcp.md). This page describes what is built. The same system in diagrams
(route maps, sequences, topology, state machines) is the [system guide](system/README.md).

## Runtime components

| Component | Where | Purpose |
|---|---|---|
| Next.js server | App Hosting, `europe-west4`, 0 to 4 instances, 512 MiB | Pages, route handlers, server actions |
| Firestore `(default)` | `europe-west4` | Production data |
| Firestore `preview` | same project | Data for the preview backend |
| Firebase Storage bucket | `<project>.firebasestorage.app` | Private uploads under `uploads/` (admin only) |
| Media bucket | `<project>-media` | Resized images, served through `/api/media/[...path]` |
| Cloud Tasks queue `tamara-tasks` | `europe-west1` | Ready for notification, image and Printful tasks; no code enqueues tasks yet |
| Cloud Scheduler | three jobs, `europe-west4` | Reminders every 15 minutes, morning digest at 07:00, nightly retention at 03:00 |
| Secret Manager | | Admin allowlists, rate-limit salt, Printful and reCAPTCHA secrets, web config |
| Firebase Cloud Messaging | | Web Push to the admin's registered devices |
| Gmail API | Google Workspace | E-mail notifications, keyless domain-wide delegation as `tamara-app` |
| Vertex AI | `europe-west4` | Product listing assistant in the admin |
| Firebase Auth | | Google sign-in for staff |

## Request paths

**Public pages** (`src/app/(site)`) are server components. They read the catalogue through `src/core/data` with
the Admin SDK and are revalidated on demand when the admin changes a product (`/api/admin/revalidate`). The
browser never talks to Firestore on public pages.

**Inquiries.** `POST /api/inquiries` accepts a beacon from `navigator.sendBeacon`. The handler checks, in order:
the `Origin` header, the body size cap (16 KB), App Check (reCAPTCHA Enterprise, enforced when
`APP_CHECK_ENFORCE=1`), the JSON schema (`InquiryBeacon`), an in-memory cap per instance, and a per-client rate
limit stored in `rateLimits` and keyed by a salted hash of the client address (`TRUSTED_PROXY_HOPS` decides which
`X-Forwarded-For` entry is trusted). Product names and prices are resolved on the server from published products;
the browser sends only IDs and choices. The inquiry is stored under the browser-drawn token, and Tamara is
notified directly from the same request (`notifyAdmin`, best effort: a failed notification never fails the
inquiry).

**Shared inquiry page.** `/i/{token}` renders the request for Tamara and provides the Open Graph image that
WhatsApp shows in the chat preview. The 22-character token is the only key; there is no listing endpoint.

**Admin** (`src/app/admin`). Google sign-in through Firebase Auth. `/api/auth/session` checks the address
against `ADMIN_EMAILS` / `SUPPORT_EMAILS`, sets the `role` custom claim and writes `staff/{uid}`. The admin then
uses the client SDK directly, with live listeners, under the security rules. Sign-in runs on the site's own
domain: `next.config.ts` proxies `/__/auth/*` to `<project>.firebaseapp.com` so redirect sign-in survives
storage partitioning on phones and in the installed PWA.

**Media.** Uploads go to the private Firebase bucket. Right after each upload the admin calls
`POST /api/admin/images`, which produces AVIF and WebP variants with `sharp` into the media bucket and answers with
the stored path and size (`/api/tasks/image` runs the same pipeline for Cloud Tasks). `/api/media/[...path]` streams them with long-lived cache headers,
which keeps the bucket private under the organisation's domain-restricted sharing policy.

**Background work.** `/api/tasks/*` routes accept only requests carrying a Google-signed OIDC token for
`TASKS_SERVICE_ACCOUNT_EMAIL` with audience `TASKS_OIDC_AUDIENCE` (`src/core/tasks/auth.ts`). In emulator
development a fixed header is accepted instead, never when `NODE_ENV=production`.

| Route | Trigger | Work |
|---|---|---|
| `/api/tasks/notify` | Cloud Tasks (not enqueued yet) | Web Push to subscribed admin devices, Gmail message to Tamara |
| `/api/tasks/reminders` | Scheduler, every 15 min | Unanswered inquiries, pending design approvals, upcoming deliveries |
| `/api/tasks/digest` | Scheduler, 07:00 | Morning summary |
| `/api/tasks/nightly` | Scheduler, 03:00 | Retention: close untouched WhatsApp inquiries after 7 days, delete untouched ones after 90, delete expired rate-limit counters; toggle seasonal `collections` by date |
| `/api/tasks/image` | Cloud Tasks (not enqueued yet) | Image variants |
| `/api/tasks/printful-submit` | Cloud Tasks (not enqueued yet) | Submit a queued order to Printful as a draft, once |
| `/api/webhooks/printful` | Printful | Signed webhook; updates order state and tracking |

Notifications (`notifyAdmin`, `src/features/notifications/notify.ts`) respect quiet hours and Shabbat mode from
`settings/main`, send Web Push to every token on `staff/{uid}.pushTokens`, and send Gmail for the digest or when
push is off or reached no device.

`/api/health` returns 200 for uptime checks. It does not touch Firestore.

## Security model

- Default-deny Firestore rules. Staff access needs both the `role` claim and a `staff/{uid}` document, so
  removing an address from the allowlist revokes access on the next owner sign-in, even while the old token is
  still valid ([infra/offboard.md](../infra/offboard.md)).
- `staff` and `rateLimits` are server-only.
- An order is created under its inquiry's ID; a second conversion cannot overwrite it (token and creation time
  are immutable in the rules).
- Storage: `uploads/` is staff-only, images up to 15 MB and MP4 up to 60 MB. The media bucket is read through
  the proxy.
- No personal data in logs: names, phone numbers and message text are kept out of `console.*`, and a test
  asserts it for the Gmail sender.
- Secrets come from Secret Manager at runtime. Nothing secret is stored in `apphosting*.yaml` or the repository.

## Code layout

| Path | Contents |
|---|---|
| `src/core/schemas` | Zod schemas for every document and request body; the single source of document shapes |
| `src/core/data` | All server-side Firestore access, rate limiting, staff registry |
| `src/core/auth`, `src/core/firebase` | Session handling, Admin and client SDK setup, auth proxy |
| `src/core/tasks` | OIDC verification for `/api/tasks/*` |
| `src/features/*` | Feature modules: catalogue, inquiry, admin, media, notifications, printful, ai, tasks, consent, seo, content |
| `src/components/ui` | Design-system components (see [02-brand-design-system.md](02-brand-design-system.md)) |
| `src/content` | Long-form Hebrew copy: legal texts and the default site copy (`site-content.ts`) |

## Demo mode

`DEMO_DATA=1` runs the public site on the sample catalogue with no database. Inquiries are kept in the memory of
the instance and the admin cannot sign anyone in. It was used to show the design before the cloud project existed.
