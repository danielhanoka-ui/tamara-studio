# Backend

The backend is the same Next.js server that renders the pages: 20 route handlers under `src/app/api`,
`src/app/admin` and `src/app/og`, running on Node.js in Cloud Run behind Firebase App Hosting. Each handler is a thin
file that delegates to a feature module (`src/features/*`), and every module puts its I/O behind injectable
dependencies so the logic is unit-tested. Callers fall into four trust levels, each with its own guard: anonymous
visitors (Origin check, App Check, rate limits), signed-in staff (Origin check plus a verified `__session` cookie,
`role` claim and allowlist), Google's own schedulers and queues (OIDC token for `tamara-tasks`), and Printful (HMAC
signature). Background work runs on Cloud Scheduler; notifications fan out to Web Push and Gmail with quiet hours
and Shabbat mode respected.

[System guide](README.md) · [Frontend](frontend.md) · **Backend** · [Infrastructure](infrastructure.md) · [Data](data.md)

## Route handlers and their guards

### Called by browsers

```mermaid
flowchart LR
  V(["Visitor"])
  T(["Tamara<br/>admin PWA"])
  subgraph public["Public"]
    INQ["POST /api/inquiries"]
    MEDIA["GET /api/media/[...path]"]
    HEALTH["GET /api/health"]
    OG["GET /og/default.png"]
  end
  subgraph session["Auth and session"]
    SESS["POST, DELETE /api/auth/session"]
    TOK["POST /admin/session-token"]
    SW["GET /admin/sw.js"]
  end
  subgraph admin["Admin API"]
    IMG["POST /api/admin/images"]
    REV["POST /api/admin/revalidate"]
    PSUB["POST, DELETE /api/admin/push-subscription"]
    PTEST["POST /api/admin/push-test"]
    AI["POST /api/admin/ai-listing"]
    PFQ["POST /api/admin/orders/[id]/printful"]
  end
  G1{{"Origin · body cap · App Check<br/>Zod · global cap · rate limit"}}
  G2{{"path must match<br/>name-WIDTH.avif or webp"}}
  G3{{"Origin · Google ID token<br/>verified e-mail · allowlist"}}
  G4{{"Origin · __session cookie verified<br/>role claim · e-mail still allowlisted"}}
  V --> G1 --> INQ
  V --> G2 --> MEDIA
  V --> HEALTH
  V --> OG
  T --> G3 --> SESS
  T --> G4
  G4 --> TOK
  G4 --> admin
  T --> SW
  classDef person fill:#571e32,stroke:#391012,color:#fef7f6
  classDef route fill:#c88e90,stroke:#571e32,color:#391012
  classDef guard fill:#9a4f48,stroke:#391012,color:#fef7f6
  class V,T person
  class INQ,MEDIA,HEALTH,OG,SESS,TOK,SW,IMG,REV,PSUB,PTEST,AI,PFQ route
  class G1,G2,G3,G4 guard
  style public fill:#c88e9018,stroke:#b1716b
  style session fill:#c88e9018,stroke:#b1716b
  style admin fill:#c88e9018,stroke:#b1716b
```

### Called by Google Cloud and Printful

```mermaid
flowchart LR
  SCH(["Cloud Scheduler<br/>europe-west4"])
  CT(["Cloud Tasks queue tamara-tasks<br/>europe-west1"])
  PF(["Printful"])
  G5{{"OIDC bearer token<br/>aud = TASKS_OIDC_AUDIENCE<br/>email = tamara-tasks@..."}}
  G6{{"X-PF-Signature<br/>HMAC-SHA256, constant time<br/>dedup in printfulEvents"}}
  subgraph sched["Scheduled"]
    REM["POST /api/tasks/reminders<br/>every 15 min"]
    DIG["POST /api/tasks/digest<br/>07:00"]
    NIG["POST /api/tasks/nightly<br/>03:00"]
  end
  subgraph queued["Task targets"]
    NOT["POST /api/tasks/notify"]
    TIMG["POST /api/tasks/image"]
    PFS["POST /api/tasks/printful-submit"]
  end
  WH["POST /api/webhooks/printful"]
  SCH --> G5
  CT --> G5
  G5 --> sched
  G5 --> queued
  PF --> G6 --> WH
  classDef ext fill:#571e32,stroke:#391012,color:#fef7f6
  classDef route fill:#c88e90,stroke:#571e32,color:#391012
  classDef guard fill:#9a4f48,stroke:#391012,color:#fef7f6
  class SCH,CT,PF ext
  class REM,DIG,NIG,NOT,TIMG,PFS,WH route
  class G5,G6 guard
  style sched fill:#c88e9018,stroke:#b1716b
  style queued fill:#c88e9018,stroke:#b1716b
```

Against the Firebase emulators (and never when `NODE_ENV=production`) the task routes also accept the fixed header
`x-dev-task-secret`, so jobs can be triggered by hand and in tests.

> **Task targets are ready but not enqueued yet.** No code creates Cloud Tasks today: new-inquiry notifications are
> sent inline by `/api/inquiries`, photos are processed synchronously by `/api/admin/images` (same pipeline as
> `/api/tasks/image`), and nothing creates `printful-submit` tasks. The queue, the OIDC check and the
> `cloudtasks.enqueuer` role are in place for when they are.

### Reference

| Route | Method | Caller | Guard | Does |
|---|---|---|---|---|
| `/api/inquiries` | POST | visitor's beacon | Origin, 16 KB body cap, App Check (`APP_CHECK_ENFORCE=1`), `InquiryBeacon`, 60/min per instance, 30 per 10 min per hashed client | Resolves product names and prices from published products, stores `inquiries/{token}`, notifies Tamara |
| `/api/media/[...path]` | GET | `<picture>` on public pages | Path regex: variant names only | Streams a variant from `tamara-design-media`, cached a year |
| `/api/health` | GET | uptime check `tamara-health` | none | `{ ok: true }`, never touches Firestore |
| `/og/default.png` | GET | link previews | none (static, built once) | 1200 x 630 share image |
| `/api/auth/session` | POST, DELETE | login page, sign-out | Origin; ID token from `google.com`, verified e-mail, on `ADMIN_EMAILS` / `SUPPORT_EMAILS` | Sets the `role` claim, creates the 14-day `__session` cookie, writes `staff/{uid}`, reconciles the staff list |
| `/admin/session-token` | POST | `AuthGate` | Origin, session | Custom token so the browser SDK matches the cookie |
| `/admin/sw.js` | GET | admin shell | none | Service worker: offline admin pages, push display, notification taps |
| `/api/admin/images` | POST | photo step | Origin, session, role | Re-encodes `uploads/products/...` into ten variants |
| `/api/admin/revalidate` | POST | after public-facing saves | Origin, session, role | `revalidateTag` / `revalidatePath` for catalogue or `content:<page>` |
| `/api/admin/push-subscription` | POST, DELETE | Settings | Origin, session, role | Adds or removes an FCM token on `staff/{uid}.pushTokens` |
| `/api/admin/push-test` | POST | Settings | Origin, session, role | Pushes a test notification to the caller's own devices |
| `/api/admin/ai-listing` | POST | no screen yet | Origin, session, role | Vertex AI Gemini (`gemini-2.0-flash-001`, `europe-west4`) drafts name, description, tags, alt text in Hebrew |
| `/api/admin/orders/[id]/printful` | POST | no screen yet | Origin, session, role | `printful.state` none to queued, in a transaction |
| `/api/tasks/notify` | POST | Cloud Tasks | OIDC | `notifyAdmin()` with a validated body |
| `/api/tasks/image` | POST | Cloud Tasks | OIDC | Same image pipeline as `/api/admin/images` |
| `/api/tasks/printful-submit` | POST | Cloud Tasks | OIDC | Draft order at Printful for a `queued` order |
| `/api/tasks/reminders` | POST | `tamara-reminders` | OIDC | Unanswered inquiries, pending design approvals, near deliveries |
| `/api/tasks/digest` | POST | `tamara-digest` | OIDC | Morning summary "בוקר טוב תמרה" |
| `/api/tasks/nightly` | POST | `tamara-nightly` | OIDC | Retention and seasonal collections |
| `/api/webhooks/printful` | POST | Printful | HMAC signature, event dedup | Tracking, delivery, failure state on the order |

## Inquiry submission and notification fan-out

```mermaid
sequenceDiagram
  autonumber
  actor V as Visitor
  box rgba(200,142,144,0.15) Firebase App Hosting
    participant API as /api/inquiries
    participant N as notifyAdmin()
  end
  participant FS as Firestore
  participant FCM as FCM (Web Push)
  participant GM as Gmail API
  actor T as Tamara

  V->>API: sendBeacon {token, source, items, appCheckToken}
  rect rgba(154,79,72,0.15)
    Note over API: Origin, body cap, App Check,<br/>InquiryBeacon schema, per-instance cap
    API->>FS: rateLimits/{salted hash} (fixed window, TTL)
  end
  API->>FS: read published products by id
  Note over API: names and prices resolved on the server
  API->>FS: create inquiries/{token} (opened_whatsapp or new)
  alt token already used by another inquiry
    API-->>V: 409 conflict, nothing overwritten
  else created
    API->>N: new_inquiry "פנייה חדשה באתר"
    N->>FS: settings/main (channels, quiet hours, Shabbat mode)
    alt inside quiet hours or Shabbat
      N-->>API: suppressed
    else
      N->>FS: staff tokens (pushTokens)
      N->>FCM: send to every registered device
      FCM-->>T: notification, tap opens /admin/inquiries
      opt e-mail on, and push off or delivered to 0 devices
        N->>GM: send to ADMIN_EMAILS (keyless DWD)
        GM-->>T: e-mail with admin link
      end
    end
    API-->>V: 201 (the browser has already left for WhatsApp)
  end
```

A failed notification never fails the inquiry. Logs carry error kinds only: no names, phone numbers, dedications or
message text.

### Who gets what

```mermaid
flowchart TD
  IN["notifyAdmin(kind, title, body, url)"] --> Q{"Quiet hours<br/>or Shabbat mode?"}
  Q -- "yes" --> S["Suppressed<br/>nothing sent"]
  Q -- "no" --> P{"settings.notifications.push?"}
  P -- "yes" --> PUSH["Web Push to all staff tokens<br/>invalid tokens pruned"]
  P -- "no" --> E
  PUSH --> D{"Delivered to<br/>at least one device?"}
  D -- "yes" --> K{"kind = digest?"}
  D -- "no" --> E{"settings.notifications.email?"}
  K -- "yes" --> E
  K -- "no" --> DONE["Done"]
  E -- "yes" --> MAIL["Gmail to each ADMIN_EMAILS address"]
  E -- "no" --> DONE
  MAIL --> DONE
  classDef step fill:#c88e90,stroke:#571e32,color:#391012
  classDef q fill:#fef7f6,stroke:#571e32,color:#391012
  classDef stop fill:#571e32,stroke:#391012,color:#fef7f6
  class IN,PUSH,MAIL step
  class Q,P,D,K,E q
  class S,DONE stop
```

Quiet hours are `settings.notifications.quietFrom` to `quietTo` (default 21:00 to 08:00, Asia/Jerusalem). Shabbat
mode silences from Friday's closing time (14:00 if none is set) until Saturday 20:00. Kinds: `new_inquiry`,
`reminder`, `digest`, `low_stock`, `printful_error`, `system`.

### Keyless Gmail

```mermaid
sequenceDiagram
  autonumber
  participant APP as App runtime<br/>tamara-app
  participant IAM as IAM Credentials API
  participant OA as oauth2.googleapis.com
  participant GM as Gmail API
  APP->>IAM: signJwt as tamara-app<br/>(iss tamara-app, sub GMAIL_SENDER, scope gmail.send)
  Note over IAM: needs Token Creator of tamara-app on itself
  IAM-->>APP: signed assertion
  APP->>OA: JWT bearer grant
  Note over OA: needs the Workspace domain-wide delegation<br/>entry for tamara-app's client ID
  OA-->>APP: access token (cached)
  APP->>GM: users/me/messages/send from admin@tamara-design.biz
```

Selected by `GMAIL_DWD_SERVICE_ACCOUNT` (production: `tamara-app@tamara-design.iam.gserviceaccount.com`; preview:
`off`, so preview sends no e-mail). Key-based variables still work and take precedence when set; no key exists in
the project.

## Admin sign-in

```mermaid
sequenceDiagram
  autonumber
  actor T as Tamara
  participant B as Browser<br/>/admin/login
  box rgba(200,142,144,0.15) tamara-design.biz
    participant PX as /__/auth/* proxy
    participant SES as /api/auth/session
    participant LAY as (panel) layout
  end
  participant FA as Firebase Auth<br/>tamara-design.firebaseapp.com
  participant G as Google
  participant FS as Firestore

  T->>B: "כניסה עם Google"
  alt phone or installed PWA
    B->>PX: signInWithRedirect
    PX->>FA: rewrite to the Firebase auth helper
    FA->>G: account chooser
    G-->>PX: /__/auth/handler on the site's own domain
    PX-->>B: back to /admin/login with the result
  else desktop
    B->>G: popup
    G-->>B: result
  end
  B->>SES: POST {idToken} (Origin checked)
  rect rgba(154,79,72,0.15)
    Note over SES: verify ID token, provider google.com,<br/>email_verified, on ADMIN_EMAILS or SUPPORT_EMAILS
  end
  alt role claim missing or different
    SES->>FA: setCustomUserClaims {role}
    SES-->>B: 202 refresh
    B->>SES: POST fresh idToken (now with role)
  end
  SES->>FS: staff/{uid} written, removed staff reconciled
  SES-->>B: 200 + __session cookie (httpOnly, 14 days)
  B->>LAY: /admin
  LAY->>LAY: verifySessionCookie(checkRevoked) + allowlist
  LAY-->>B: AdminShell
  B->>FS: live listeners (rules: role claim + staff/{uid})
```

Serving the auth helper on the site's own domain (`next.config.ts` rewrites `/__/auth/*` and `/__/firebase/*` to
`tamara-design.firebaseapp.com`) keeps redirect sign-in working under storage partitioning on phones and in the
installed app. `__session` is the only cookie the Firebase CDN forwards to the backend. Off-boarding: remove the
address from the secret and roll out; at the next sign-in of any staff member the server deletes the old
`staff/{uid}`, clears the claim and revokes refresh tokens ([infra/offboard.md](../../infra/offboard.md)).

## Product photos, publish and cache refresh

```mermaid
sequenceDiagram
  autonumber
  actor T as Tamara
  participant AD as Admin<br/>/admin/catalog/[id]
  participant UP as Storage<br/>firebasestorage.app
  participant IMG as /api/admin/images
  participant MB as tamara-design-media
  participant FS as Firestore
  participant REV as /api/admin/revalidate
  participant MP as /api/media/[...path]
  actor V as Visitor

  T->>AD: add photo
  AD->>UP: uploadBytesResumable uploads/products/id/uuid.jpg<br/>(storage.rules: role claim, image up to 15 MB)
  AD->>IMG: POST {path} (Origin, session, role)
  IMG->>UP: download original
  rect rgba(200,142,144,0.15)
    Note over IMG: sharp: orientation applied, EXIF/GPS dropped,<br/>5 widths x AVIF + WebP, dominant colour
    IMG->>MB: write products/id/uuid-WIDTH.FORMAT (immutable)
  end
  IMG-->>AD: {path, width, height, dominantColor}
  T->>AD: publish
  AD->>FS: batch: products/{id} (status published) + events entry
  FS-->>AD: write reached the server
  AD->>REV: POST {slugs}
  REV->>REV: revalidateTag("catalog"), revalidatePath("/", layout), /p/slug
  V->>MP: GET products/id/uuid-960.webp (from the page's srcset)
  MP->>MB: download with the Admin SDK
  MP-->>V: image, Cache-Control immutable, one year
```

If processing fails, the image keeps its upload path, the editor marks it "not prepared for the site" with a retry,
and the product can be saved only as a draft. The same `/api/admin/revalidate` call follows category edits,
colour availability changes and public settings.

## Editable site copy

```mermaid
sequenceDiagram
  autonumber
  actor T as Tamara
  participant CS as /admin/more/content<br/>"תוכן האתר"
  participant FS as Firestore
  participant REV as /api/admin/revalidate
  participant PG as Public page<br/>/, /about, /faq, /care

  CS->>FS: onSnapshot(content)
  FS-->>CS: stored overrides, merged over site-content.ts defaults
  T->>CS: edit and save
  CS->>CS: Zod schema per page, keep only fields that differ
  CS->>FS: batch: content/{page} + events entry (field names only)
  FS-->>CS: synced
  CS->>REV: POST {content: [page]}
  REV->>REV: revalidateTag("content:page"), revalidatePath(page paths)
  PG->>FS: next request reads fresh copy
```

FAQ changes refresh both `/faq` and `/` (the home page shows the first three answers). "Back to the original" deletes
the field, so the shipped text shows again.

## Web Push activation

```mermaid
sequenceDiagram
  autonumber
  actor T as Tamara
  participant SET as Settings<br/>PushOnThisDevice
  participant SW as /admin/sw.js
  participant FCMJS as firebase/messaging
  participant SUB as /api/admin/push-subscription
  participant TEST as /api/admin/push-test
  participant FS as staff/{uid}

  Note over SET: needs NEXT_PUBLIC_FIREBASE_VAPID_KEY at build,<br/>iPhone only from the home-screen app (iOS 16.4+)
  T->>SET: "הפעלת התראות בטלפון הזה"
  SET->>SET: Notification.requestPermission()
  SET->>FCMJS: getToken(vapidKey, registration of /admin/sw.js)
  FCMJS-->>SET: FCM registration token
  SET->>SUB: POST {token} (Origin, session, role)
  SUB->>FS: pushTokens arrayUnion(token)
  T->>SET: "שליחת התראת בדיקה"
  SET->>TEST: POST
  TEST->>FS: this user's tokens
  TEST-->>SW: FCM delivers the push
  SW-->>T: RTL notification, tap opens /admin/settings
```

Every admin load refreshes the token while permission is granted; "כיבוי בטלפון הזה" and sign-out call
`DELETE /api/admin/push-subscription`. Tokens FCM reports as invalid are pruned on the next send.

## Scheduled jobs

```mermaid
sequenceDiagram
  autonumber
  participant SCH as Cloud Scheduler<br/>Asia/Jerusalem
  participant APP as /api/tasks/*
  participant FS as Firestore
  participant N as notifyAdmin()

  rect rgba(200,142,144,0.15)
    SCH->>APP: tamara-reminders, every 15 min (OIDC as tamara-tasks)
    APP->>FS: inquiries status new past unansweredHours,<br/>orders awaiting approval past approvalDays,<br/>deliveries within deliveryDays
    APP->>FS: stamp reminder metadata (no repeats)
    APP->>N: reminder "תזכורת מהסטודיו" (only if anything is due)
  end
  rect rgba(235,210,209,0.25)
    SCH->>APP: tamara-digest, 07:00
    APP->>FS: new inquiries, active orders, deliveries this week
    APP->>N: digest "בוקר טוב תמרה" (push and e-mail)
  end
  rect rgba(87,30,50,0.18)
    SCH->>APP: tamara-nightly, 03:00
    APP->>FS: close opened_whatsapp untouched 7 days (lost, no_reply)
    APP->>FS: delete never-answered inquiries older than 90 days
    APP->>FS: delete expired rateLimits
    APP->>FS: toggle collections/{id}.active by date window
  end
```

The three jobs live in `europe-west4`, POST to the production origin with an OIDC token for `tamara-tasks` and
audience `https://tamara-design.biz`, and were created paused by `infra/setup.sh`; they run only after being resumed.
The preview backend has no scheduler jobs.

## Printful orders

```mermaid
sequenceDiagram
  autonumber
  actor T as Tamara
  participant Q as /api/admin/orders/[id]/printful
  participant FS as orders/{id}
  participant CT as Cloud Tasks
  participant S as /api/tasks/printful-submit
  participant PF as Printful API
  participant WH as /api/webhooks/printful

  T->>Q: queue a paid Printful order (Origin, session, role)
  Q->>FS: transaction: printful.state none to queued
  Q-->>T: 202 (409 if already queued or submitted)
  CT->>S: POST {orderId} (OIDC)
  Note over CT,S: no code enqueues this task yet
  S->>FS: load order + customer, must be queued
  S->>PF: POST /orders?confirm=false (draft, external_id = order id)
  alt accepted
    S->>FS: state submitted, printful.orderId
  else no address or error
    S->>FS: state failed, lastError (5xx is retried)
  end
  PF->>WH: package_shipped / order_failed / order_put_hold
  WH->>WH: verify X-PF-Signature (HMAC-SHA256)
  WH->>FS: transaction: printfulEvents/{eventId} dedup,<br/>tracking, stage delivered or state failed
```

Today Tamara types the Printful order id and tracking link into the order screen by hand; the queue route has no
button yet. The webhook answers 503 while `PRINTFUL_WEBHOOK_SECRET` is unset and 401 for a bad signature.

## Configuration the backend reads

| Variable | Where | Used by |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | plain | Origin checks, links, OIDC audience default |
| `NEXT_PUBLIC_FIRESTORE_DATABASE_ID` | plain | `(default)` or `preview`, server and browser |
| `SITE_INDEXING` | plain, build | robots.txt, `X-Robots-Tag`, page metadata |
| `ADMIN_EMAILS`, `SUPPORT_EMAILS` | secrets | allowlist, e-mail recipients |
| `RATE_LIMIT_SALT`, `TRUSTED_PROXY_HOPS` | secret, plain | inquiry rate limit (fails closed without the salt) |
| `APP_CHECK_ENFORCE`, `NEXT_PUBLIC_RECAPTCHA_SITE_KEY`, `RECAPTCHA_SECRET_KEY` | plain, plain, secret | App Check on inquiries |
| `TASKS_OIDC_AUDIENCE`, `TASKS_SERVICE_ACCOUNT_EMAIL`, `TASKS_REGION` | plain | task route auth, queue region |
| `MEDIA_BUCKET`, `NEXT_PUBLIC_MEDIA_BASE_URL` | plain | image pipeline, media proxy |
| `GMAIL_SENDER`, `GMAIL_DWD_SERVICE_ACCOUNT` | plain | keyless e-mail |
| `PRINTFUL_API_KEY`, `PRINTFUL_WEBHOOK_SECRET` | secrets | Printful client, webhook |
| `NEXT_PUBLIC_FIREBASE_VAPID_KEY` | plain, build (not set yet) | admin Web Push |
| `VERTEX_AI_MODEL`, `VERTEX_AI_LOCATION` | optional | AI listing (defaults `gemini-2.0-flash-001`, `europe-west4`) |
