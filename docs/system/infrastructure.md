# Infrastructure

Everything runs in one Google Cloud project, `tamara-design` (Firebase on the Blaze plan). Firebase App Hosting
builds the Next.js app from GitHub and runs it on Cloud Run behind its CDN, as two backends: production from `main`
and preview from `develop`. Data sits in `europe-west4` (Netherlands): Firestore with two databases, two Cloud
Storage buckets, Vertex AI. Cloud Tasks is the one exception, in `europe-west1`, because it is not offered in
`europe-west4`. Two service accounts split the roles: `tamara-app` is the runtime identity that calls every Google
API, `tamara-tasks` holds no roles and only signs the OIDC tokens that Cloud Scheduler and Cloud Tasks present to
`/api/tasks/*`. Secrets come from Secret Manager at runtime; [`infra/setup.sh`](../../infra/setup.sh) creates every
resource idempotently.

[System guide](README.md) · [Frontend](frontend.md) · [Backend](backend.md) · **Infrastructure** · [Data](data.md)

## Topology

```mermaid
flowchart LR
  GH["GitHub<br/>danielhanoka-ui/tamara-studio"]
  U(["Visitors and Tamara"])
  subgraph AH["Firebase App Hosting · europe-west4"]
    direction TB
    CDN["CDN + custom domain<br/>tamara-design.biz"]
    PROD["Backend: production<br/>branch main · Cloud Run<br/>1 vCPU, 512 MiB, 0 to 4 instances"]
    PREV["Backend: preview<br/>branch develop · Cloud Run<br/>tamara-preview--...hosted.app"]
  end
  subgraph DATA["Data · europe-west4"]
    direction TB
    FSD[("Firestore (default)<br/>PITR 7 days, daily backups")]
    FSP[("Firestore preview<br/>PITR 7 days, daily backups")]
    UPL[("tamara-design.firebasestorage.app<br/>uploads/, private, 30-day lifecycle")]
    MED[("tamara-design-media<br/>image variants")]
  end
  subgraph ASYNC["Background"]
    direction TB
    SCH["Cloud Scheduler · europe-west4<br/>reminders · digest · nightly"]
    CT["Cloud Tasks queue tamara-tasks<br/>europe-west1"]
  end
  subgraph SVC["Platform services"]
    direction TB
    SM["Secret Manager"]
    AUTH["Firebase Auth<br/>Google provider"]
    AC["App Check<br/>reCAPTCHA Enterprise"]
    VX["Vertex AI Gemini<br/>europe-west4"]
    FCM["Firebase Cloud Messaging"]
  end
  GH -- "push to main / develop" --> AH
  U --> CDN --> PROD
  U --> PREV
  PROD --> FSD
  PREV --> FSP
  PROD --> UPL
  PROD --> MED
  PREV --> UPL
  PREV --> MED
  SCH -- "OIDC" --> PROD
  CT -. "OIDC (targets ready)" .-> PROD
  PROD --> SVC
  classDef ext fill:#571e32,stroke:#391012,color:#fef7f6
  classDef run fill:#c88e90,stroke:#571e32,color:#391012
  classDef store fill:#fef7f6,stroke:#571e32,color:#391012
  classDef svc fill:#ebd2d1,stroke:#9a4f48,color:#391012
  class GH,U ext
  class CDN,PROD,PREV run
  class FSD,FSP,UPL,MED store
  class SCH,CT,SM,AUTH,AC,VX,FCM svc
  style AH fill:#c88e9018,stroke:#b1716b
  style DATA fill:#c88e9018,stroke:#b1716b
  style ASYNC fill:#c88e9018,stroke:#b1716b
  style SVC fill:#c88e9018,stroke:#b1716b
```

Both backends share the project, the buckets, the secrets and the `tamara-app` identity; each has its own Firestore
database and address. Gmail (Google Workspace, `admin@tamara-design.biz`) and Printful sit outside the project and are
covered under [identities](#service-accounts-and-what-they-can-call) and the [backend flows](backend.md).

## Environments

| | Production | Preview | Local |
|---|---|---|---|
| Branch | `main` | `develop` | any |
| Runtime | App Hosting backend, `europe-west4` | App Hosting backend, environment name `preview` | `next dev` |
| Config | `apphosting.yaml` | `apphosting.yaml` + `apphosting.preview.yaml` | `.env.local` from `.env.example` |
| Address | https://tamara-design.biz | `https://tamara-preview--tamara-design.europe-west4.hosted.app` | http://localhost:3000 |
| Firestore | `(default)` | `preview` | emulator, project `demo-tamara` |
| Storage | `tamara-design.firebasestorage.app`, `tamara-design-media` | same buckets | Storage emulator |
| Auth domain | `tamara-design.biz` (proxied `/__/auth`) | its own `hosted.app` address | Auth emulator |
| OIDC audience | `https://tamara-design.biz` | the preview address | `x-dev-task-secret` header |
| Scheduler jobs | three, created paused | none | triggered by hand |
| E-mail | keyless Gmail DWD | off (`GMAIL_DWD_SERVICE_ACCOUNT=off`) | not configured |
| Search engines | `SITE_INDEXING=off` until launch | always `off` | |

`DEMO_DATA=1` is a fourth mode: the public site on the sample catalogue with no database, inquiries in memory and
the admin disabled.

## Delivery pipeline

```mermaid
flowchart LR
  DEV(["Developer"]) --> PR["Pull request<br/>to develop or main"]
  subgraph CI["GitHub Actions · ci.yml"]
    direction TB
    I["pnpm install<br/>--frozen-lockfile"] --> L["lint"] --> TC["typecheck"] --> U["unit tests<br/>Vitest"] --> R["rules tests<br/>emulators"] --> M["media tests<br/>Storage emulator"] --> B["next build"]
    B -. "manual run, e2e: true" .-> E["Playwright + axe<br/>360 px and desktop"]
  end
  PR --> CI
  CI -- "merge" --> DVL["develop"]
  DVL -- "App Hosting rollout" --> PRV["Preview backend"]
  PRV -- "check /api/health,<br/>home, shop, one inquiry" --> MAIN["merge develop into main"]
  MAIN -- "App Hosting rollout" --> PRD["Production<br/>tamara-design.biz"]
  RULES["firebase deploy --only<br/>firestore:rules,firestore:indexes,storage"] -. "separate, by hand" .-> FS[("Firestore and Storage rules")]
  classDef person fill:#571e32,stroke:#391012,color:#fef7f6
  classDef step fill:#c88e90,stroke:#571e32,color:#391012
  classDef env fill:#ebd2d1,stroke:#9a4f48,color:#391012
  classDef store fill:#fef7f6,stroke:#571e32,color:#391012
  class DEV person
  class I,L,TC,U,R,M,B,E,PR,RULES step
  class DVL,PRV,MAIN,PRD env
  class FS store
  style CI fill:#c88e9018,stroke:#b1716b
```

App Hosting builds and rolls out by itself on every push to a live branch; CI never deploys. Rollback: pick an
earlier rollout in the Firebase console, or revert the commit. An optional Cloud Build trigger
([`infra/cloudbuild.checks.yaml`](../../infra/cloudbuild.checks.yaml)) runs the same checks plus Playwright on pull
requests. Security rules and indexes are deployed separately; `infra/setup.sh` deploys them to both databases.

## Service accounts and what they can call

```mermaid
flowchart LR
  subgraph ids["Identities"]
    direction TB
    APP["tamara-app<br/>App Hosting runtime, both backends"]
    TASKS["tamara-tasks<br/>no project roles"]
  end
  subgraph proj["Project roles of tamara-app"]
    direction TB
    R1["datastore.user<br/>Firestore"]
    R2["firebaseauth.admin<br/>claims, session cookies"]
    R3["cloudtasks.enqueuer"]
    R4["aiplatform.user<br/>Vertex AI"]
    R5["firebasecloudmessaging.admin<br/>Web Push"]
    R6["logging, error reporting,<br/>monitoring writers"]
  end
  subgraph scoped["Scoped grants to tamara-app"]
    direction TB
    S1["storage.objectAdmin<br/>on both buckets"]
    S2["secretAccessor<br/>on each secret"]
    S3["serviceAccountTokenCreator<br/>on itself: custom tokens, Gmail signJwt"]
    S4["serviceAccountUser<br/>on tamara-tasks"]
  end
  SCH["Cloud Scheduler"] -- "OIDC token as" --> TASKS
  CT["Cloud Tasks"] -- "OIDC token as" --> TASKS
  TASKS -- "aud + email checked by<br/>/api/tasks/*" --> APP
  APP --> proj
  APP --> scoped
  S3 --> GM["Gmail API via<br/>Workspace domain-wide delegation<br/>scope gmail.send"]
  classDef id fill:#571e32,stroke:#391012,color:#fef7f6
  classDef role fill:#ebd2d1,stroke:#9a4f48,color:#391012
  classDef svc fill:#c88e90,stroke:#571e32,color:#391012
  class APP,TASKS id
  class R1,R2,R3,R4,R5,R6,S1,S2,S3,S4 role
  class SCH,CT,GM svc
  style ids fill:#c88e9018,stroke:#b1716b
  style proj fill:#c88e9018,stroke:#b1716b
  style scoped fill:#c88e9018,stroke:#b1716b
```

The Token Creator binding on itself serves two purposes: `/admin/session-token` signs Firebase custom tokens, and
the Gmail sender signs its delegation JWT through the IAM Credentials API, so no service-account key exists. Preview
and production share `tamara-app`; splitting it is an open item in [docs/deployment.md](../deployment.md).

## Secrets

| Secret (Secret Manager) | Variable | Used for |
|---|---|---|
| `admin-emails` | `ADMIN_EMAILS` | owner allowlist, e-mail recipients |
| `support-emails` | `SUPPORT_EMAILS` | support allowlist |
| `rate-limit-salt` | `RATE_LIMIT_SALT` | hashing client addresses; inquiries refused without it |
| `firebase-web-api-key`, `firebase-web-app-id` | `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_APP_ID` | public browser config, inlined at build |
| `recaptcha-secret-key` | `RECAPTCHA_SECRET_KEY` | App Check / reCAPTCHA Enterprise |
| `printful-api-key` | `PRINTFUL_API_KEY` | draft orders |
| `printful-webhook-secret` | `PRINTFUL_WEBHOOK_SECRET` | webhook HMAC |

Each secret is replicated in `europe-west4` only, readable by `tamara-app`, and each backend needs its own grant
(`firebase apphosting:secrets:grantaccess <secret> --backend <id>`). Public values (site key, VAPID key, GA4 id)
are plain variables in `apphosting.yaml`.

## Trust boundaries

```mermaid
flowchart LR
  subgraph net["Internet: untrusted"]
    direction TB
    VIS(["Visitor browser"])
    ADM(["Admin browser<br/>Firebase ID token, __session cookie"])
    PFW(["Printful"])
  end
  subgraph edge["Next.js on App Hosting"]
    direction TB
    G1{{"Public routes<br/>Origin, App Check, Zod,<br/>rate limit, path allowlist"}}
    G2{{"Admin routes<br/>Origin + verified session<br/>+ role + allowlist"}}
    G3{{"Task routes<br/>Google OIDC for tamara-tasks"}}
    G4{{"Webhook<br/>HMAC signature"}}
    SRV["Server code<br/>Admin SDK as tamara-app"]
  end
  subgraph gcp["Google Cloud: trusted"]
    direction TB
    RULES{{"firestore.rules / storage.rules<br/>role claim + staff/uid"}}
    FS[("Firestore")]
    ST[("Storage")]
    GOOG["Scheduler, Tasks"]
  end
  VIS --> G1 --> SRV
  ADM --> G2 --> SRV
  PFW --> G4 --> SRV
  GOOG --> G3 --> SRV
  ADM -- "client SDK" --> RULES
  RULES --> FS
  RULES --> ST
  SRV -- "IAM, bypasses rules" --> FS
  SRV --> ST
  classDef person fill:#571e32,stroke:#391012,color:#fef7f6
  classDef guard fill:#9a4f48,stroke:#391012,color:#fef7f6
  classDef app fill:#c88e90,stroke:#571e32,color:#391012
  classDef store fill:#fef7f6,stroke:#571e32,color:#391012
  class VIS,ADM,PFW person
  class G1,G2,G3,G4,RULES guard
  class SRV,GOOG app
  class FS,ST store
  style net fill:#9a4f4818,stroke:#9a4f48,stroke-dasharray: 5 5
  style edge fill:#c88e9018,stroke:#b1716b
  style gcp fill:#ebd2d118,stroke:#571e32
```

- **Visitors never reach the database.** Public pages and `/api/inquiries` use the Admin SDK on the server; the rules
  deny every client request that is not from staff.
- **Staff need two keys.** The rules require the `role` custom claim and a `staff/{uid}` document; route handlers
  re-check the allowlist on every request. Removing an address revokes access at the next owner sign-in, even while an
  old token is still valid. Storage rules check the claim only (no customer data lives there).
- **Orders cannot be overwritten.** `token` and `createdAt` are immutable in the rules, so a second conversion from
  another phone is refused.
- **CSRF:** every state-changing browser route compares `Origin` with the site URL (plus `AUTH_EXTRA_ORIGINS`).
- **Headers:** HSTS with preload, `X-Frame-Options: DENY` (`SAMEORIGIN` on the auth helper paths), `nosniff`, strict
  referrer, Permissions-Policy, and a Content-Security-Policy in report-only mode until production has been browsed
  clean.
- **No personal data in logs.** Handlers log error kinds only; a test asserts it for the Gmail sender.
- **Media stays private.** The organisation's domain-restricted sharing policy can block public buckets, so variants
  are served through the `/api/media` proxy with a strict path pattern.

## Monitoring and cost guards

| Resource | Setting |
|---|---|
| Uptime check `tamara-health` | `GET https://tamara-design.biz/api/health` every 5 minutes |
| Alert policy "tamara site down" | uptime check failing for 10 minutes, e-mail to `admin@tamara-design.biz` |
| Budget `tamara-design-monthly` | 20 in the billing currency, alerts at 50, 90 and 100 percent |
| Cloud Tasks queue | 5 dispatches per second, 5 concurrent, 5 attempts, backoff 10 s to 600 s |
| Rate limits | 30 inquiries per 10 minutes per hashed client, 60 per minute per instance |
| Vertex AI | daily request quota lowered by hand (setup checklist item 7) |
| Firestore TTL | `rateLimits.expiresAt` |
