<h1 align="center">Tamara Studio</h1>

<p align="center">
  <strong>Handmade epoxy, plaster and Judaica: from a product page to a WhatsApp chat in one tap.</strong><br/>
  A Hebrew, right-to-left storefront and a phone-first admin for a one-person studio.
</p>

<div dir="rtl" align="center">

**אתר וניהול לסטודיו של תמרה: בוחרים פריט, גוון והקדשה, ולחיצה אחת פותחת וואטסאפ עם פנייה מוכנה.**

</div>

<p align="center">
  <img src="docs/screenshots/hero.png" alt="Tamara Studio: the storefront on a desktop and the admin on a phone" width="100%">
</p>

<p align="center">
  <a href="https://github.com/danielhanoka-ui/tamara-studio/actions/workflows/ci.yml"><img src="https://github.com/danielhanoka-ui/tamara-studio/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://tamara-design.biz"><img src="https://img.shields.io/badge/live-tamara--design.biz-c88e90?labelColor=391012" alt="Live site"></a>
  <img src="https://img.shields.io/badge/tests-491%20unit%20%C2%B7%2032%20rules%20%C2%B7%2092%20e2e-c88e90?labelColor=391012" alt="Tests: 491 unit, 32 rules, 92 end-to-end">
  <br/>
  <img src="https://img.shields.io/badge/Next.js-16-571e32?logo=nextdotjs&logoColor=white&labelColor=391012" alt="Next.js 16">
  <img src="https://img.shields.io/badge/React-19-571e32?logo=react&logoColor=white&labelColor=391012" alt="React 19">
  <img src="https://img.shields.io/badge/TypeScript-6-571e32?logo=typescript&logoColor=white&labelColor=391012" alt="TypeScript 6">
  <img src="https://img.shields.io/badge/Tailwind%20CSS-4-571e32?logo=tailwindcss&logoColor=white&labelColor=391012" alt="Tailwind CSS 4">
  <img src="https://img.shields.io/badge/Firebase-App%20Hosting-9a4f48?logo=firebase&logoColor=white&labelColor=391012" alt="Firebase App Hosting">
  <img src="https://img.shields.io/badge/Cloud-Firestore-9a4f48?logo=googlecloud&logoColor=white&labelColor=391012" alt="Cloud Firestore">
  <img src="https://img.shields.io/badge/admin-PWA-b1716b?logo=pwa&logoColor=white&labelColor=391012" alt="Installable PWA">
  <img src="https://img.shields.io/badge/RTL-%D7%A2%D7%91%D7%A8%D7%99%D7%AA-b1716b?labelColor=391012" alt="RTL Hebrew">
</p>

<p align="center">
  <a href="https://tamara-design.biz"><b>Live site</b></a> &nbsp;·&nbsp;
  <a href="docs/system/README.md"><b>System guide</b></a> &nbsp;·&nbsp;
  <a href="#architecture"><b>Architecture</b></a> &nbsp;·&nbsp;
  <a href="#getting-started"><b>Getting started</b></a> &nbsp;·&nbsp;
  <a href="#documentation"><b>Docs</b></a>
</p>

## At a glance

Visitors browse the catalogue, choose a colour and a dedication, and send the request to Tamara on WhatsApp in one
tap. Every request is saved with a short code (`TM-4K7Q`) and lands in an admin area Tamara runs from her phone.
Printed products are fulfilled through Printful.

<table>
  <tr>
    <th colspan="3" align="left">For the visitor</th>
  </tr>
  <tr>
    <td width="33%" valign="top"><b>A catalogue that tells the truth</b><br/>Categories, filters, and every piece marked handmade, supplied or printed by Printful.</td>
    <td width="33%" valign="top"><b>Choose it, see the price</b><br/>Only colours Tamara has in stock on her materials board, an optional dedication, a live price.</td>
    <td width="33%" valign="top"><b>One tap to WhatsApp</b><br/>A prepared message with a link to the request; works on phones, on desktop (QR code) and in Instagram's browser.</td>
  </tr>
  <tr>
    <td valign="top"><b>My list</b><br/>Save pieces on the device and send them as one inquiry.</td>
    <td valign="top"><b>Custom and events</b><br/>Describe an idea and a date; it arrives as a request with notes.</td>
    <td valign="top"><b>Accessible and private</b><br/>RTL Hebrew, axe-checked screens, cookie consent, GA4 only after consent.</td>
  </tr>
  <tr>
    <th colspan="3" align="left">For Tamara</th>
  </tr>
  <tr>
    <td valign="top"><b>Today, on her phone</b><br/>Unanswered inquiries, pending design approvals, deliveries this week, monthly capacity.</td>
    <td valign="top"><b>Inquiry to order</b><br/>Status timeline, quote, one-tap conversion, payments, delivery, fulfiller and an audit log.</td>
    <td valign="top"><b>Catalogue editor</b><br/>Photos re-encoded to AVIF and WebP in five sizes, categories, colours, publish or hide.</td>
  </tr>
  <tr>
    <td valign="top"><b>Her own words</b><br/>Edits home, about, FAQ and care copy; legal pages fill in her business details.</td>
    <td valign="top"><b>Push and e-mail</b><br/>New inquiries, 15-minute reminders and a 07:00 digest, silent in quiet hours and on Shabbat.</td>
    <td valign="top"><b>Installable, works offline</b><br/>A home-screen app with Google sign-in; changes made offline sync when the phone is back online.</td>
  </tr>
</table>

### Public site

<table>
  <tr>
    <td colspan="4" align="center" valign="top"><img src="docs/screenshots/home-desktop.png" width="290" alt="Home page"><br><sub><b>Home</b>: hand-drawn illustration and display type</sub></td>
    <td colspan="4" align="center" valign="top"><img src="docs/screenshots/product-desktop.png" width="290" alt="Product page with colour and dedication options"><br><sub><b>Product</b>: colours from the materials board, dedication, live price</sub></td>
    <td colspan="4" align="center" valign="top"><img src="docs/screenshots/shop-desktop.png" width="290" alt="Catalogue"><br><sub><b>Catalogue</b>: handmade pieces shown as plates</sub></td>
  </tr>
  <tr>
    <td colspan="3" align="center" valign="top"><img src="docs/screenshots/home-mobile.png" width="200" alt="Home page at phone width"><br><sub><b>Home</b> on a phone</sub></td>
    <td colspan="3" align="center" valign="top"><img src="docs/screenshots/product-mobile.png" width="200" alt="Product page at phone width with a colour chosen"><br><sub><b>Product</b>, with the WhatsApp bar</sub></td>
    <td colspan="3" align="center" valign="top"><img src="docs/screenshots/inquiry-handoff-mobile.png" width="200" alt="The panel shown after coming back from WhatsApp, with the inquiry code"><br><sub><b>Back from WhatsApp</b>: what happens next, and the inquiry code</sub></td>
    <td colspan="3" align="center" valign="top"><img src="docs/screenshots/about-mobile.png" width="200" alt="About page at phone width"><br><sub><b>About</b>: Tamara's story, editable from the admin</sub></td>
  </tr>
</table>

### Admin, on Tamara's phone

<table>
  <tr>
    <td align="center" valign="top"><img src="docs/screenshots/admin-today.png" width="240" alt="Admin Today screen"><br><sub><b>Today</b>: waiting inquiries, approvals, deliveries this week</sub></td>
    <td align="center" valign="top"><img src="docs/screenshots/admin-inquiry.png" width="240" alt="Inquiry detail in the admin"><br><sub><b>Inquiry</b>: what was asked, from where, and one-tap status</sub></td>
    <td align="center" valign="top"><img src="docs/screenshots/admin-order.png" width="240" alt="Order detail with its stages"><br><sub><b>Order</b>: stages from design approval to delivery</sub></td>
  </tr>
  <tr>
    <td align="center" valign="top"><img src="docs/screenshots/admin-catalog.png" width="240" alt="Catalogue list in the admin"><br><sub><b>Catalogue</b>: published, hidden and draft products</sub></td>
    <td align="center" valign="top"><img src="docs/screenshots/admin-product-editor.png" width="240" alt="Product editor, photos step"><br><sub><b>Product editor</b>: four steps, photos with alt text</sub></td>
    <td align="center" valign="top"><img src="docs/screenshots/admin-categories.png" width="240" alt="Categories in the admin"><br><sub><b>Categories</b>: order, home-page picks, product counts</sub></td>
  </tr>
  <tr>
    <td align="center" valign="top"><img src="docs/screenshots/admin-content.png" width="240" alt="Site content editor"><br><sub><b>Site content</b>: home page, story, FAQ and care texts</sub></td>
    <td align="center" valign="top"><img src="docs/screenshots/admin-settings.png" width="240" alt="Settings, notifications section"><br><sub><b>Settings</b>: push and e-mail alerts, quiet hours, reminders</sub></td>
    <td align="center" valign="top"><img src="docs/screenshots/admin-legal.png" width="240" alt="Settings, legal pages section"><br><sub><b>Legal pages</b>: details filled into the terms, lawyer sign-off switch</sub></td>
  </tr>
</table>

Screenshots show the built-in demo catalogue (sample products and placeholder images) and sample inquiries and
orders created against the Firebase emulators.

<div dir="rtl">

### בקצרה

אתר בעברית לסטודיו של תמרה: פריטי אפוקסי, גבס ויודאיקה בעבודת יד ובהתאמה אישית, ולצדם מוצרים מודפסים
דרך Printful. הלקוח בוחר מוצר, גוון והקדשה, ולחיצה אחת פותחת וואטסאפ עם הודעה מוכנה וקישור לפנייה. כל פנייה
נשמרת עם קוד קצר ומופיעה באזור הניהול, שתמרה מפעילה מהטלפון: קטלוג, פניות, הזמנות, לקוחות, תזכורות, הודעות
מוכנות ותוכן האתר. התשתית כולה על Google Cloud (Firebase App Hosting ו־Firestore), עם סביבת ייצור וסביבת תצוגה מקדימה.

</div>

## Architecture

One Next.js 16 application on Firebase App Hosting serves the storefront, the admin PWA and every API route.
Public pages never touch Firestore from the browser: they are server components reading through the Admin SDK.
Only the admin uses the client SDK, and the security rules require both a `role` claim and a `staff/{uid}` document.

```mermaid
flowchart LR
  subgraph USERS["People"]
    direction TB
    V(["Visitor<br/>mobile browser"])
    T(["Tamara<br/>admin PWA"])
  end
  subgraph AH["Firebase App Hosting · Cloud Run + CDN · europe-west4"]
    direction TB
    PAGES["Server components<br/>public pages, 60 s cache"]
    API["Route handlers<br/>/api/inquiries · /api/admin/* · /api/media"]
    JOBS["/api/tasks/*<br/>reminders · digest · nightly"]
  end
  subgraph GCP["Google Cloud · tamara-design"]
    direction TB
    FS[("Firestore<br/>(default) · preview")]
    GCS[("Cloud Storage<br/>uploads · media")]
    AUTH["Firebase Auth<br/>App Check"]
    SCH["Cloud Scheduler"]
    PLAT["Secret Manager<br/>Vertex AI"]
  end
  WA["WhatsApp"]
  PF["Printful"]
  OUT["FCM Web Push<br/>Gmail API"]
  V --> PAGES
  V -- "beacon" --> API
  V -- "wa.me deep link" --> WA
  T -- "Google sign-in" --> AUTH
  T -- "client SDK, live" --> FS
  T -- "photo upload" --> GCS
  T -- "__session cookie" --> API
  PAGES -- "Admin SDK" --> FS
  API --> FS
  API --> GCS
  API --> PLAT
  SCH -- "OIDC" --> JOBS
  JOBS --> FS
  API -- "notify" --> OUT
  JOBS -- "notify" --> OUT
  API -- "draft orders" --> PF
  PF -- "signed webhook" --> API
  classDef person fill:#571e32,stroke:#391012,color:#fef7f6
  classDef app fill:#c88e90,stroke:#571e32,color:#391012
  classDef svc fill:#ebd2d1,stroke:#9a4f48,color:#391012
  classDef store fill:#fef7f6,stroke:#571e32,color:#391012
  classDef ext fill:#fffcfb,stroke:#b1716b,color:#391012,stroke-dasharray: 4 3
  class V,T person
  class PAGES,API,JOBS app
  class AUTH,SCH,PLAT svc
  class FS,GCS store
  class WA,PF,OUT ext
  style USERS fill:#c88e9018,stroke:#b1716b
  style AH fill:#c88e9018,stroke:#b1716b
  style GCP fill:#c88e9018,stroke:#b1716b
```

### What runs where

```mermaid
flowchart LR
  subgraph BR["Browser"]
    direction TB
    B1["Storefront islands<br/>options, my list, WhatsApp hand-off,<br/>consent, App Check token"]
    B2["Admin PWA<br/>AdminShell and screens, Firestore client SDK,<br/>offline cache, service worker"]
  end
  subgraph SV["Server · Next.js on Cloud Run"]
    direction TB
    S1["Server components<br/>storefront, /i/token, legal pages"]
    S2["Public API<br/>/api/inquiries · /api/media · /api/health"]
    S3["Staff API<br/>/api/auth/session · /api/admin/*"]
    S4["Machine API<br/>/api/tasks/* · /api/webhooks/printful"]
  end
  subgraph GC["Google Cloud"]
    direction TB
    G1[("Firestore")]
    G2[("Cloud Storage")]
    G3["Auth · App Check · FCM"]
    G4["Scheduler · Vertex AI<br/>Secret Manager"]
  end
  B1 -- "HTML" --> S1
  B1 -- "beacon" --> S2
  B2 -- "fetch + cookie" --> S3
  B2 -- "rules-checked reads, writes" --> G1
  B2 -- "uploads" --> G2
  B2 -- "sign-in, push token" --> G3
  S1 -- "Admin SDK" --> G1
  S2 --> G1
  S2 -- "media proxy" --> G2
  S3 --> G2
  S3 --> G3
  G4 -- "OIDC" --> S4
  S4 --> G1
  classDef app fill:#c88e90,stroke:#571e32,color:#391012
  classDef web fill:#ebd2d1,stroke:#9a4f48,color:#391012
  classDef store fill:#fef7f6,stroke:#571e32,color:#391012
  classDef svc fill:#571e32,stroke:#391012,color:#fef7f6
  class B1,B2 web
  class S1,S2,S3,S4 app
  class G1,G2 store
  class G3,G4 svc
  style BR fill:#c88e9018,stroke:#b1716b
  style SV fill:#c88e9018,stroke:#b1716b
  style GC fill:#c88e9018,stroke:#b1716b
```

### Inquiry flow

```mermaid
sequenceDiagram
  autonumber
  actor Visitor
  box rgba(200,142,144,0.15) Firebase App Hosting
    participant API as /api/inquiries
  end
  participant DB as Firestore
  participant WA as WhatsApp
  participant Push as FCM and Gmail
  actor Tamara

  Visitor->>API: Tap "Ask on WhatsApp" (beacon: token, items, App Check)
  Note over Visitor: Browser drew token TM-XXXX-…
  rect rgba(154,79,72,0.15)
    Note over API: Origin, body cap, App Check,<br/>schema, rate limit
  end
  API->>DB: Names and prices from published products
  API->>DB: Create inquiries/{token}
  API->>Push: notifyAdmin (unless quiet hours or Shabbat)
  Push-->>Tamara: Web Push, e-mail if push reached no device
  Visitor->>WA: wa.me with prepared text and /i/{token}
  WA-->>Tamara: Chat with the link
  Tamara->>DB: Admin: in talk, quote, convert to order
```

### Infrastructure

```mermaid
flowchart LR
  GH["GitHub<br/>main · develop"] -- "push" --> AH
  subgraph AH["App Hosting · europe-west4"]
    direction TB
    PROD["production<br/>tamara-design.biz"]
    PREV["preview<br/>hosted.app"]
  end
  subgraph DATA["europe-west4"]
    direction TB
    FSD[("Firestore (default)<br/>PITR + daily backup")]
    FSP[("Firestore preview")]
    BKT[("Buckets<br/>firebasestorage.app · -media")]
  end
  SCH["Cloud Scheduler<br/>every 15 min · 07:00 · 03:00"] -- "OIDC as tamara-tasks" --> PROD
  CT["Cloud Tasks<br/>europe-west1"] -. "OIDC" .-> PROD
  PROD --> FSD
  PREV --> FSP
  PROD --> BKT
  PREV --> BKT
  SM["Secret Manager<br/>8 secrets"] -. "runtime" .-> AH
  MON["Uptime check · alert<br/>budget"] -. "/api/health" .-> PROD
  classDef run fill:#c88e90,stroke:#571e32,color:#391012
  classDef store fill:#fef7f6,stroke:#571e32,color:#391012
  classDef svc fill:#ebd2d1,stroke:#9a4f48,color:#391012
  classDef ext fill:#571e32,stroke:#391012,color:#fef7f6
  class PROD,PREV run
  class FSD,FSP,BKT store
  class SCH,CT,SM,MON svc
  class GH ext
  style AH fill:#c88e9018,stroke:#b1716b
  style DATA fill:#c88e9018,stroke:#b1716b
```

Both backends run as the `tamara-app` service account; `tamara-tasks` holds no roles and only signs the OIDC tokens
the task routes check. Details, service accounts and the security model:
[docs/system/infrastructure.md](docs/system/infrastructure.md).

<details>
<summary><b>Data model</b> (entity relationships)</summary>

```mermaid
erDiagram
  CATEGORY ||--o{ PRODUCT : groups
  MATERIAL ||--o{ PRODUCT : "available colours"
  PRODUCT ||--o{ INQUIRY_ITEM : "requested as"
  INQUIRY ||--|{ INQUIRY_ITEM : contains
  CUSTOMER |o--o{ INQUIRY : sends
  INQUIRY ||--o| ORDER : "converts to (same id)"
  CUSTOMER ||--o{ ORDER : places
  STAFF ||--o{ ADMIN_EVENT : records
  STAFF ||--o{ PUSH_TOKEN : "devices"
  CONTENT_PAGE ||--o{ ADMIN_EVENT : "logged edits"

  PRODUCT {
    string id PK
    string type "handmade, supplied, printful"
    string status "draft, published, hidden"
    string slug
    object price "fixed, from, quote"
    object availability
  }
  INQUIRY {
    string id PK "token TM-XXXX-..."
    string code "TM-XXXX"
    string status "opened_whatsapp, new, in_talk, quoted, won, lost"
    string source "product, list, custom, events, manual"
  }
  ORDER {
    string id PK "the inquiry id"
    string stage "awaiting_design_approval to completed"
    number agreedPrice
    string fulfiller "tamara or printful"
  }
  CUSTOMER {
    string id PK "tel-E164 digits"
    string phone "E.164"
  }
  CATEGORY {
    string id PK
    string slug
  }
  MATERIAL {
    string id PK
    string kind "pigment, metallic, glitter, leaf"
    boolean available
  }
  CONTENT_PAGE {
    string id PK "home, about, faq, care"
  }
  STAFF {
    string uid PK
    string role "owner or support"
  }
  PUSH_TOKEN {
    string token "FCM"
  }
  ADMIN_EVENT {
    string id PK
    string entity
    string action
  }
  INQUIRY_ITEM {
    string productId FK
    string productName
    map choices "colour, dedication"
    int qty
  }
```

Plus `settings/main`, `messageTemplates`, `rateLimits` (server only, TTL) and `printfulEvents`. Full model and access
matrix: [docs/system/data.md](docs/system/data.md) · fields: [docs/data-model.md](docs/data-model.md).

</details>

<details>
<summary><b>Inquiry and order life cycles</b> (state machines)</summary>

```mermaid
stateDiagram-v2
  direction LR
  state "Inquiry" as inquiry {
    direction LR
    [*] --> opened_whatsapp
    [*] --> new
    opened_whatsapp --> in_talk
    new --> in_talk
    in_talk --> quoted
    quoted --> in_talk
    in_talk --> won
    quoted --> won
    in_talk --> lost
    quoted --> lost
    lost --> in_talk
  }
  state "Order" as order {
    direction LR
    awaiting_design_approval --> awaiting_payment
    awaiting_payment --> in_production
    in_production --> ready
    ready --> delivered
    delivered --> completed
    in_production --> cancelled
  }
  won --> awaiting_design_approval : convert
  classDef closed fill:#571e32,stroke:#391012,color:#fef7f6
  classDef open fill:#c88e90,stroke:#571e32,color:#391012
  class won, lost, completed, cancelled closed
  class opened_whatsapp, new, in_talk, quoted, awaiting_design_approval, awaiting_payment, in_production, ready, delivered open
```

Simplified: waiting inquiries can also be quoted, won or lost directly, untouched WhatsApp inquiries close after 7
days, and any open order can be cancelled. Every transition: [docs/system/data.md](docs/system/data.md#life-cycles).

</details>

<details>
<summary><b>Security model</b> (trust boundaries)</summary>

```mermaid
flowchart LR
  VIS(["Visitor"]) --> G1{{"Origin · App Check<br/>schema · rate limit"}}
  ADM(["Staff browser"]) --> G2{{"Origin · session cookie<br/>role claim · allowlist"}}
  ADM -- "client SDK" --> RULES{{"Firestore rules<br/>role claim + staff/uid"}}
  SCH(["Scheduler, Tasks"]) --> G3{{"OIDC token<br/>tamara-tasks"}}
  PF(["Printful"]) --> G4{{"HMAC signature"}}
  G1 --> SRV["Server code<br/>Admin SDK as tamara-app"]
  G2 --> SRV
  G3 --> SRV
  G4 --> SRV
  SRV --> FS[("Firestore · Storage")]
  RULES --> FS
  classDef person fill:#571e32,stroke:#391012,color:#fef7f6
  classDef guard fill:#9a4f48,stroke:#391012,color:#fef7f6
  classDef app fill:#c88e90,stroke:#571e32,color:#391012
  classDef store fill:#fef7f6,stroke:#571e32,color:#391012
  class VIS,ADM,SCH,PF person
  class G1,G2,G3,G4,RULES guard
  class SRV app
  class FS store
```

Default-deny rules; `staff` and `rateLimits` are server-only; an order's `token` and `createdAt` are immutable; no
personal data in logs; secrets only in Secret Manager. More: [docs/system/infrastructure.md](docs/system/infrastructure.md#trust-boundaries).

</details>

<details>
<summary><b>CI and deployment</b></summary>

```mermaid
flowchart LR
  PR["Pull request"] --> CI
  subgraph CI["GitHub Actions"]
    direction TB
    I["pnpm install --frozen-lockfile"] --> L["lint"] --> TC["typecheck"] --> U["unit tests"] --> R["rules and media tests"] --> B["next build"]
  end
  CI -->|merge| DEV["develop"]
  CI -->|merge| MAIN["main"]
  DEV -->|"App Hosting rollout"| PREV["Preview backend<br/>Firestore: preview"]
  MAIN -->|"App Hosting rollout"| PROD["Production backend<br/>tamara-design.biz"]
  PROD --> H["/api/health"]
  classDef step fill:#c88e90,stroke:#571e32,color:#391012
  classDef env fill:#ebd2d1,stroke:#9a4f48,color:#391012
  class PR,I,L,TC,U,R,B step
  class DEV,MAIN,PREV,PROD,H env
  style CI fill:#c88e9018,stroke:#b1716b
```

App Hosting builds and rolls out on every push: `main` to production, `develop` to preview. `apphosting.yaml` holds
runtime settings and Secret Manager references; `apphosting.preview.yaml` overrides the database, URLs, auth domain
and OIDC audience for preview. Security rules and indexes are deployed separately. One-time project setup is scripted
in `infra/setup.sh`. Runbook: [docs/deployment.md](docs/deployment.md).

</details>

## System guide

The full visual tour, every diagram checked against the code:

| Guide | Diagrams |
|---|---|
| [Overview](docs/system/README.md) | System context, colour key, pieces built but not wired yet |
| [Frontend](docs/system/frontend.md) | Public and admin route maps, data access, component layers, visitor journey, admin navigation |
| [Backend](docs/system/backend.md) | All 20 route handlers and their guards; sequences for inquiries, sign-in, photos and publish, site copy, Web Push, scheduled jobs, Printful |
| [Infrastructure](docs/system/infrastructure.md) | Google Cloud topology, environments, delivery pipeline, service accounts, secrets, trust boundaries |
| [Data](docs/system/data.md) | Entity relationships, access matrix, inquiry, order, Printful and product state machines, storage layout |

## Tech stack

| Area | Choice |
|---|---|
| Framework | Next.js 16 (App Router, standalone output), React 19, TypeScript 6 |
| Styling | Tailwind CSS 4 with design tokens; Frank Ruhl Libre and IBM Plex Sans Hebrew |
| Validation | Zod 4 schemas shared by server, admin and tests (`src/core/schemas`) |
| Data | Cloud Firestore (two databases: production and preview), Cloud Storage |
| Auth | Firebase Authentication (Google), custom `role` claims, staff allowlist |
| Background work | Cloud Scheduler calling OIDC-protected `/api/tasks/*` routes; a Cloud Tasks queue for task targets |
| Integrations | WhatsApp deep links, Printful, Gmail API (keyless domain-wide delegation), Web Push (FCM), Vertex AI, reCAPTCHA Enterprise App Check |
| Hosting | Firebase App Hosting (Cloud Run + CDN), Secret Manager |
| Testing | Vitest, `@firebase/rules-unit-testing`, Playwright with axe-core |

## Getting started

Requirements: Node 22, pnpm 10 (`corepack enable`), Java 21 for the Firebase emulators.

```bash
pnpm install
cp .env.example .env.local     # emulator defaults; no real credentials needed
pnpm dev:all                   # emulators + sample data + dev server on http://localhost:3000
```

`pnpm dev:all` starts the Firestore, Auth and Storage emulators under project `demo-tamara`, seeds the sample
catalogue (`scripts/seed.ts`, which refuses to run against a real project) and starts `next dev`. Sign in to
`/admin` with an emulator Google account whose address is listed in `ADMIN_EMAILS`.

To see the public site without emulators, run it in demo mode: `DEMO_DATA=1 pnpm dev`. Inquiries are then kept in
memory and the admin is disabled.

| Script | What it does |
|---|---|
| `pnpm dev` | Next.js dev server only |
| `pnpm dev:all` | Emulators, seed and dev server |
| `pnpm emulators` | Firebase emulators on their own |
| `pnpm seed` | Load sample data into the running emulator |
| `pnpm build` / `pnpm start` | Production build and server |
| `pnpm lint` / `pnpm typecheck` | ESLint, `tsc --noEmit` |
| `pnpm test` | Unit tests (Vitest) |
| `pnpm test:rules` | Firestore and Storage security rules against the emulators |
| `pnpm test:media` | Image pipeline against the Storage emulator |
| `pnpm e2e` | Playwright at 360px and desktop against emulators and seeded data |
| `pnpm build:print` | Regenerate the print textures and ornaments in `public/print` |

## Project structure

```
src/
  app/(site)/          public pages: home, shop, category, product, list, custom, events, studio and legal pages
  app/admin/           admin PWA: today, inquiries, orders, catalogue, categories, materials, customers,
                       messages, settings, site content; service worker and session token
  app/api/             inquiries, auth session, media proxy, admin actions, tasks, webhooks, health
  components/ui/       design-system components
  components/site/     header, footer, home sections
  features/            catalog, inquiry, admin, media, notifications, printful, ai, tasks, consent, seo, content
  core/                schemas, data layer, auth, Firebase setup, task auth, WhatsApp and phone logic
  content/             long-form Hebrew copy: legal pages, default site copy (site-content.ts)
e2e/                   Playwright specs
infra/                 GCP setup script, Cloud Build checks, security rules tests, off-boarding
scripts/               seed, emulator wrapper, print-asset and icon generators
graphics/              generators for the editorial illustrations
docs/                  system guide, product plan, architecture, data model, deployment, legal drafts
```

## Testing

| Layer | Tooling | Tests |
|---|---|---|
| Unit | Vitest | 491 passing, 3 skipped |
| Security rules | Firestore and Storage emulators | 32 |
| Media pipeline | Storage emulator | 3 |
| End-to-end | Playwright at 360px and 1280px, axe-core on every screen | 92 |

Counts for the emulator and Playwright suites are from the last full run (5 December 2026). Style guards
(`src/components/ui/guard.test.ts`, `src/features/guard.test.ts`) fail the unit tests on physical CSS directions,
hex colours, shadows, gradients and other breaches of the design contract.

## Documentation

| Document | Contents |
|---|---|
| [System guide](docs/system/README.md) | Diagrams of the whole system: frontend, backend, infrastructure, data |
| [Architecture](docs/architecture.md) | Runtime components, request paths, security model |
| [Data model](docs/data-model.md) | Firestore collections, indexes, security rules, storage layout |
| [Deployment](docs/deployment.md) | Environments, secrets, rollout, scheduled jobs, rollback |
| [Requirements](docs/00-requirements.md) | Original client requirements (Hebrew) |
| [Product plan](docs/01-strategy-and-ux.md) | Strategy, UX and page-by-page spec (Hebrew), with docs 02 to 10 |
| [Design contract](docs/02-brand-design-system.md) | Palette, type, components and rules for every screen |
| [Legal drafts](docs/legal/README.md) | Terms, returns, privacy, accessibility and consent texts (Hebrew, pending legal review) |
| [Hand-over](docs/handover.md) | Everything left before handing the site to Tamara (Hebrew) |
| [Changelog](CHANGELOG.md) | Version history |

Original artwork, raw illustration sheets and the first prototype are attached to the
[v1.0.0 release](../../releases/tag/v1.0.0) rather than stored in the repository.

## License

Proprietary. Copyright (c) 2026. All rights reserved. See [LICENSE](LICENSE).
