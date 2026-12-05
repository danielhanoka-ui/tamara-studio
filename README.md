# Tamara Studio

Hebrew, right-to-left storefront and mobile admin for **Tamara**, a one-person studio that casts epoxy, plaster
and Judaica pieces by hand. Visitors browse the catalogue, choose a colour and a dedication, and send the request
to Tamara on WhatsApp in one tap. Every request is saved with a short code (`TM-4K7Q`) and lands in an admin
area Tamara runs from her phone. Printed products are fulfilled through Printful.

**Live:** [tamara-design.biz](https://tamara-design.biz) &nbsp;·&nbsp; **Stack:** Next.js 16, React 19,
Firebase App Hosting, Firestore, Cloud Storage, Cloud Tasks, Vertex AI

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

## בקצרה

אתר בעברית לסטודיו של תמרה: פריטי אפוקסי, גבס ויודאיקה בעבודת יד ובהתאמה אישית, ולצדם מוצרים מודפסים
דרך Printful. הלקוח בוחר מוצר, גוון והקדשה, ולחיצה אחת פותחת וואטסאפ עם הודעה מוכנה וקישור לפנייה. כל פנייה
נשמרת עם קוד קצר ומופיעה באזור הניהול, שתמרה מפעילה מהטלפון: קטלוג, פניות, הזמנות, לקוחות, תזכורות והודעות
מוכנות. התשתית כולה על Google Cloud (Firebase App Hosting ו־Firestore), עם סביבת ייצור וסביבת תצוגה מקדימה.

</div>

## What it does

**Public site**
- Catalogue organised by category, with handmade, supplied and Printful products told apart on every page.
- Product pages with the colours Tamara marks as available on her materials board, an optional dedication and
  a live price.
- "Ask on WhatsApp" hand-off: the request is stored server-side, WhatsApp opens with a prepared message, and the
  link in that message (`/i/<token>`) shows Tamara exactly what was asked for. Handles desktop (QR code),
  phones and in-app browsers (Instagram, Facebook).
- A saved list ("my list") that can be sent as one inquiry, plus custom-order and events request flows.
- Legal pages, cookie consent with GA4 loaded only after consent, structured data, sitemap and Open Graph images.

**Admin (installable PWA, Google sign-in)**
- Today view: unanswered inquiries, pending design approvals, deliveries this week, monthly capacity.
- Catalogue editor with image upload, a resize pipeline and an AI listing assistant (Vertex AI) that drafts the
  name, description, tags and alt text.
- Inquiries and orders with a status timeline, payments, delivery, fulfiller (Tamara or Printful) and an audit log.
- Push and e-mail notifications, scheduled reminders and a morning digest.

## Architecture

```mermaid
flowchart LR
  subgraph Client
    V["Visitor (mobile browser)"]
    T["Tamara (admin PWA)"]
  end

  subgraph AH["Firebase App Hosting (Cloud Run, europe-west4)"]
    N["Next.js 16 server<br/>pages, route handlers"]
  end

  subgraph GCP["Google Cloud project"]
    FS[("Firestore<br/>(default) and preview")]
    GCS[("Cloud Storage<br/>uploads and media")]
    CT["Cloud Tasks"]
    SCH["Cloud Scheduler"]
    SM["Secret Manager"]
    VX["Vertex AI"]
    AUTH["Firebase Auth"]
  end

  WA["WhatsApp"]
  PF["Printful API"]
  GM["Gmail API"]
  FCM["Web Push (FCM)"]

  V -->|HTTPS| N
  V -->|"wa.me deep link"| WA
  T -->|"client SDK (staff only)"| FS
  T -->|"Google sign-in"| AUTH
  T -->|HTTPS| N
  N -->|"Admin SDK"| FS
  N --> GCS
  N --> VX
  N --> CT
  SCH -->|"OIDC"| N
  CT -->|"OIDC"| N
  N --> PF
  PF -->|webhook| N
  N --> GM
  N --> FCM
  SM -.->|"runtime secrets"| N
```

Public pages never touch Firestore from the browser: reads and writes go through server components and `/api`
routes using the Admin SDK. Only the admin area uses the client SDK, and security rules require both a `role`
claim and a `staff/{uid}` document. Details: [docs/architecture.md](docs/architecture.md).

### Inquiry flow

```mermaid
sequenceDiagram
  autonumber
  actor Visitor
  participant Site as Next.js (App Hosting)
  participant DB as Firestore
  participant Q as Cloud Tasks
  participant WA as WhatsApp
  actor Tamara

  Visitor->>Site: Tap "Ask on WhatsApp" (product, colour, dedication)
  Note over Visitor: Browser draws token TM-XXXX-…
  Visitor->>Site: POST /api/inquiries (beacon + App Check token)
  Site->>Site: Schema, origin, body cap, rate limit, App Check
  Site->>DB: Create inquiries/{token} (status opened_whatsapp)
  Site->>Q: Enqueue /api/tasks/notify
  Visitor->>WA: Open wa.me with prepared text and /i/{token}
  Q->>Site: /api/tasks/notify (OIDC)
  Site-->>Tamara: Web Push and e-mail
  Tamara->>Site: Open /i/{token} from the chat
  Tamara->>DB: Mark in talk, quote, convert to order
```

### Data model

```mermaid
erDiagram
  CATEGORY ||--o{ PRODUCT : groups
  MATERIAL ||--o{ PRODUCT : "available colours"
  PRODUCT ||--o{ INQUIRY_ITEM : "requested as"
  INQUIRY ||--|{ INQUIRY_ITEM : contains
  CUSTOMER ||--o{ INQUIRY : sends
  INQUIRY ||--o| ORDER : "converts to"
  CUSTOMER ||--o{ ORDER : places
  STAFF ||--o{ ADMIN_EVENT : records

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
    string status "opened_whatsapp to won or lost"
    string source
  }
  ORDER {
    string id PK "same id as the inquiry"
    string stage
    number agreedPrice
    string fulfiller "tamara or printful"
  }
  CUSTOMER {
    string id PK
    string name
    string phone "E.164"
  }
  CATEGORY {
    string id PK
    string slug
  }
  MATERIAL {
    string id PK
    string kind
    boolean available
  }
  STAFF {
    string uid PK
    string role "owner or support"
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

Collections, fields, indexes and security rules: [docs/data-model.md](docs/data-model.md).

## Tech stack

| Area | Choice |
|---|---|
| Framework | Next.js 16 (App Router, standalone output), React 19, TypeScript 6 |
| Styling | Tailwind CSS 4 with design tokens; Frank Ruhl Libre and IBM Plex Sans Hebrew |
| Validation | Zod 4 schemas shared by server, admin and tests (`src/core/schemas`) |
| Data | Cloud Firestore (two databases: production and preview), Cloud Storage |
| Auth | Firebase Authentication (Google), custom `role` claims, staff allowlist |
| Background work | Cloud Tasks and Cloud Scheduler calling OIDC-protected `/api/tasks/*` routes |
| Integrations | WhatsApp deep links, Printful, Gmail API, Web Push (FCM), Vertex AI, reCAPTCHA Enterprise App Check |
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

To see the public site without emulators, run it in demo mode: `DEMO_DATA=1 pnpm dev`. Inquiries are then
kept in memory and the admin is disabled.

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
  app/(site)/          public pages: home, shop, product, custom, events, list, legal
  app/admin/           admin area (PWA): today, catalogue, inquiries, orders, customers, settings
  app/api/             inquiries, auth session, media proxy, admin actions, tasks, webhooks, health
  components/ui/       design-system components
  components/site/     header, footer, home sections
  features/            catalog, inquiry, admin, media, notifications, printful, ai, tasks, consent, seo
  core/                schemas, data layer, auth, Firebase setup, WhatsApp and phone logic
  content/             long-form Hebrew copy (legal pages, FAQ, care)
e2e/                   Playwright specs
infra/                 GCP setup script, Cloud Build checks, security rules tests
scripts/               seed, emulator wrapper, print-asset and icon generators
graphics/              generators for the editorial illustrations
docs/                  product plan, architecture, data model, deployment, legal drafts
```

## Testing

| Layer | Tooling | Tests |
|---|---|---|
| Unit | Vitest | 491 passing, 3 skipped |
| Security rules | Firestore and Storage emulators | 32 |
| Media pipeline | Storage emulator | 3 |
| End-to-end | Playwright at 360px and 1280px, axe-core on every screen | 92 |

Counts for the emulator and Playwright suites are from the last full run (5 December 2026). Style guards
(`src/components/ui/guard.test.ts`, `src/features/guard.test.ts`) fail the unit tests on physical CSS
directions, hex colours, shadows, gradients and other breaches of the design contract.

## CI and deployment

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
```

Firebase App Hosting builds and rolls out on every push: `main` to production, `develop` to the preview backend.
`apphosting.yaml` holds runtime settings and Secret Manager references; `apphosting.preview.yaml` overrides
the database, URLs and OIDC audience for preview. One-time project setup is scripted in `infra/setup.sh`.
Runbook: [docs/deployment.md](docs/deployment.md).

## Documentation

| Document | Contents |
|---|---|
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
