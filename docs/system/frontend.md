# Frontend

One Next.js 16 App Router application serves two very different frontends. The **public site**
(`src/app/(site)`) is a Hebrew, right-to-left storefront made of server components: pages read the catalogue, the
settings and the editable copy on the server through the Admin SDK, behind a 60-second cache that the admin clears
on every change, and the browser never talks to Firestore. The **admin** (`src/app/admin`) is an installable PWA
that Tamara runs from her phone: after a server-side session check it becomes a client application that reads and
writes Firestore directly through the client SDK, with live listeners, an offline cache and the security rules as
the gate. Both share one design system (`src/components/ui`) and one set of Zod schemas (`src/core/schemas`).

[System guide](README.md) · **Frontend** · [Backend](backend.md) · [Infrastructure](infrastructure.md) · [Data](data.md)

## Public site route map

Every page sits under `src/app/(site)/layout.tsx` (header, footer, cookie consent, analytics only after consent).
Colours mark where each page's words come from.

```mermaid
flowchart TB
  L["(site)/layout.tsx<br/>SiteHeader · SiteFooter · ConsentMount"]
  L --> HOME["/<br/>home"]
  L --> CAT
  L --> REQ
  L --> STU
  L --> LEG
  L --> SH["/i/[token]<br/>shared inquiry"]
  subgraph CAT["Catalogue"]
    direction TB
    SHOP["/shop<br/>כל העבודות"]
    C["/c/[slug]<br/>category"]
    P["/p/[slug]<br/>product"]
  end
  subgraph REQ["Requests"]
    direction TB
    LIST["/list<br/>הרשימה שלי"]
    CUS["/custom<br/>הזמנה אישית"]
    EV["/events<br/>הזמנות לאירועים"]
  end
  subgraph STU["Studio"]
    direction TB
    AB["/about"]
    FAQ["/faq"]
    CARE["/care"]
    DEL["/delivery"]
  end
  subgraph LEG["Legal"]
    direction TB
    T["/terms"]
    R["/returns"]
    PR["/privacy"]
    ACC["/accessibility"]
  end
  classDef catalog fill:#c88e90,stroke:#571e32,color:#391012
  classDef content fill:#ebd2d1,stroke:#9a4f48,color:#391012
  classDef legal fill:#fef7f6,stroke:#9a4f48,color:#391012
  classDef plain fill:#571e32,stroke:#391012,color:#fef7f6
  class SHOP,C,P,LIST,SH catalog
  class HOME,AB,FAQ,CARE content
  class T,R,PR,ACC legal
  class L,CUS,EV,DEL plain
  style CAT fill:#c88e9018,stroke:#b1716b
  style REQ fill:#c88e9018,stroke:#b1716b
  style STU fill:#c88e9018,stroke:#b1716b
  style LEG fill:#c88e9018,stroke:#b1716b
```

| Colour | Data source |
|---|---|
| Rose | Catalogue cache (`src/features/catalog/data.ts`: published products, categories, available colours, settings) or, for `/i/[token]`, the inquiry by token (never cached) |
| Blush | Editable copy, `content/{home,about,faq,care}` merged over [`src/content/site-content.ts`](../../src/content/site-content.ts); home also shows catalogue bands and the first three FAQ answers |
| Ivory | Legal texts in `src/content/*.ts`, placeholders filled from `settings.legal` and `settings.business`; the draft notice disappears once `legal.approved` is on |
| Burgundy | Layout, static copy and request forms |

Outside the `(site)` group: `/og/default.png` (share image, rendered once at build), `robots.txt` and `sitemap.xml`
(both obey the `SITE_INDEXING` launch switch: `off` disallows everything and sends `noindex, nofollow` on every
response), and `/dev/*` component and inquiry demos for development.

## Admin route map

`/admin/login` stands alone; everything else is inside the `(panel)` group, whose server layout calls
`requireRole()` and then hands over to the client-side `AdminShell`.

```mermaid
flowchart TB
  LOGIN["/admin/login<br/>Google sign-in"]
  PANEL["(panel)/layout.tsx<br/>requireRole() then AdminShell"]
  LOGIN -- "session cookie" --> PANEL
  PANEL --> TODAY["/admin<br/>היום"]
  PANEL --> INQ["/admin/inquiries<br/>פניות"]
  PANEL --> ORD["/admin/orders<br/>הזמנות"]
  PANEL --> CATL["/admin/catalog<br/>קטלוג"]
  PANEL --> MORE["/admin/more<br/>עוד"]
  INQ --> INQN["/inquiries/new<br/>manual inquiry"]
  INQ --> INQD["/inquiries/[id]<br/>status, convert to order"]
  ORD --> ORDD["/orders/[id]<br/>stage, payment, delivery"]
  CATL --> CATN["/catalog/new"]
  CATL --> CATD["/catalog/[id]<br/>editor, photos"]
  MORE --> MAT["/admin/materials<br/>לוח הגוונים"]
  MORE --> CATG["/admin/categories<br/>קטגוריות"]
  MORE --> CUST["/admin/customers<br/>לקוחות"]
  MORE --> MSG["/admin/messages<br/>הודעות מוכנות"]
  MORE --> SET["/admin/settings<br/>הגדרות"]
  MORE --> CONT["/admin/more/content<br/>תוכן האתר"]
  CUST --> CUSTD["/customers/[id]"]
  classDef entry fill:#571e32,stroke:#391012,color:#fef7f6
  classDef tab fill:#c88e90,stroke:#571e32,color:#391012
  classDef screen fill:#ebd2d1,stroke:#9a4f48,color:#391012
  class LOGIN,PANEL entry
  class TODAY,INQ,ORD,CATL,MORE tab
  class INQN,INQD,ORDD,CATN,CATD,MAT,CATG,CUST,MSG,SET,CONT,CUSTD screen
```

The five rose nodes are the fixed bottom tab bar (the "פניות" tab carries a live badge of inquiries waiting for a
reply). Two routes support the PWA itself: `/admin/sw.js` (the service worker, served with
`Service-Worker-Allowed: /admin`) and `POST /admin/session-token` (signs the browser's Firebase SDK back in when only
the cookie survived, for example in an app installed to the home screen).

## How pages get their data

```mermaid
flowchart LR
  subgraph pub["Public site: server components"]
    direction TB
    PG["Page (server component)"] --> CACHE["unstable_cache<br/>60 s, tags catalog and content:page"]
    CACHE --> DATA["src/core/data<br/>Admin SDK"]
  end
  subgraph adm["Admin: client application"]
    direction TB
    SHELL["AdminShell<br/>live listeners"] --> SDK["Firestore client SDK<br/>offline cache"]
    SCR["Screens"] -- "batch write + events entry" --> SDK
    SCR -- "fetch" --> API["/api/admin/*"]
  end
  DATA -- "bypasses rules" --> FS[("Firestore")]
  SDK -- "firestore.rules<br/>role claim + staff doc" --> FS
  API -- "revalidateTag / revalidatePath" --> CACHE
  V(["Visitor"]) --> PG
  T(["Tamara"]) --> SHELL
  classDef person fill:#571e32,stroke:#391012,color:#fef7f6
  classDef app fill:#c88e90,stroke:#571e32,color:#391012
  classDef store fill:#fef7f6,stroke:#571e32,color:#391012
  class V,T person
  class PG,CACHE,DATA,SHELL,SDK,SCR,API app
  class FS store
  style pub fill:#c88e9018,stroke:#b1716b
  style adm fill:#c88e9018,stroke:#b1716b
```

- **Public:** `/shop` and `/c/[slug]` are also sent with `Cache-Control: public, s-maxage=60,
  stale-while-revalidate=300` so the App Hosting CDN can keep them. `/i/[token]` opts out of caching
  (`connection()`) because a signed-in owner sees an extra "open in admin" button.
- **Admin:** `AdminShell` keeps one listener each on `products`, `categories`, `materials`, `inquiries` and `orders`
  (newest 500), `customers`, `messageTemplates` and `settings`; screens read from that shared state. Writes go through
  `src/features/admin/data/*`, are validated with the Zod schemas first, and are committed in a batch together with
  an `events` audit entry. Offline, a write is kept on the phone and the screen says it will sync.
- After a write that the public site shows reaches the server, the admin calls `POST /api/admin/revalidate`, so the
  change is live at once instead of within the minute.

## Component layers

```mermaid
flowchart TB
  APP["src/app<br/>routes, layouts, route handlers"]
  subgraph FEAT["src/features"]
    direction LR
    F1["catalog · inquiry · consent · seo · content"]
    F2["admin · media · notifications"]
    F3["printful · ai · tasks"]
  end
  SITE["src/components/site<br/>header, footer, home sections, links"]
  UI["src/components/ui<br/>design system: Button, Band, Plate, ProductCard,<br/>FilterChips, StatusTimeline, QrDialog, ..."]
  CONTENT["src/content<br/>legal texts, default site copy, LegalPage"]
  CORE["src/core<br/>schemas · data · auth · firebase · tasks auth<br/>whatsapp · phone · format · demo"]
  APP --> FEAT
  APP --> SITE
  FEAT --> UI
  SITE --> UI
  APP --> CONTENT
  FEAT --> CORE
  CONTENT --> CORE
  classDef layer fill:#c88e90,stroke:#571e32,color:#391012
  classDef base fill:#571e32,stroke:#391012,color:#fef7f6
  classDef soft fill:#ebd2d1,stroke:#9a4f48,color:#391012
  class APP,SITE,CONTENT layer
  class F1,F2,F3 soft
  class UI,CORE base
  style FEAT fill:#c88e9018,stroke:#b1716b
```

`src/components/ui` follows the design contract in
[docs/02-brand-design-system.md](../02-brand-design-system.md); style guards (`src/components/ui/guard.test.ts`,
`src/features/guard.test.ts`) fail the unit tests on physical CSS directions, raw hex colours, shadows and
gradients. Tokens live in `src/styles/tokens.css` (ivory paper `#fef7f6`, blush `#ebd2d1`, wine ink `#391012`,
burgundy `#571e32`, dusty rose `#c88e90`, terracotta seal `#9a4f48`), which are also the colours used in these
diagrams.

## Visitor journey

From first visit to a conversation with Tamara. There is no checkout: every path ends in a stored inquiry and a
WhatsApp chat.

```mermaid
flowchart TD
  IN(["Visitor arrives<br/>Instagram, search, a shared link"]) --> HOME["Home<br/>hero, catalogue bands, how it works"]
  HOME --> SHOP["/shop or /c/slug<br/>filter chips"]
  HOME --> CUS["/custom or /events<br/>describe the idea, target date"]
  SHOP --> PROD["/p/slug<br/>gallery, price, handmade / supplied / Printful tag"]
  PROD --> OPT["Choose colour from available materials,<br/>dedication, options: live price"]
  OPT --> ASK["Ask on WhatsApp"]
  OPT --> HEART["Add to my list"]
  HEART --> LIST["/list<br/>הרשימה שלי (saved on the device)"]
  LIST --> ASK
  CUS --> ASK
  ASK --> TOKEN["Browser draws token TM-XXXX-...<br/>sends beacon to /api/inquiries"]
  TOKEN --> MODE{"Which device?"}
  MODE -- "phone" --> WA["wa.me opens WhatsApp<br/>prepared message + /i/token link"]
  MODE -- "desktop" --> QR["QR code dialog<br/>or WhatsApp Web"]
  MODE -- "Instagram / Facebook in-app" --> APPL["try the WhatsApp app,<br/>fallback panel if it did not open"]
  QR --> WA
  APPL --> WA
  WA --> CHAT(["Chat with Tamara<br/>she opens /i/token"])
  classDef person fill:#571e32,stroke:#391012,color:#fef7f6
  classDef page fill:#ebd2d1,stroke:#9a4f48,color:#391012
  classDef action fill:#c88e90,stroke:#571e32,color:#391012
  classDef decision fill:#fef7f6,stroke:#571e32,color:#391012
  class IN,CHAT person
  class HOME,SHOP,PROD,LIST,CUS page
  class OPT,ASK,HEART,TOKEN,WA,QR,APPL action
  class MODE decision
```

The beacon goes out with `navigator.sendBeacon` (fetch with `keepalive` as fallback) so it survives the jump to
WhatsApp, and is safe to send twice: the token is the document id. Sources: `product`, `list`, `custom`, `events`
(and `sim`, reserved for the simulator). The App Check token travels in the body because a beacon cannot set
headers. With measurement consent, GA4 records `whatsapp_click` with the short code only.

## Admin navigation and daily loop

```mermaid
flowchart LR
  PUSH(["Web Push or e-mail<br/>new inquiry, reminder, digest"]) --> TODAY
  subgraph tabs["Bottom tabs"]
    TODAY["היום<br/>waiting inquiries, approvals,<br/>deliveries this week, capacity"]
    INQ["פניות<br/>list with live badge"]
    ORD["הזמנות<br/>board by stage"]
    CAT["קטלוג<br/>products, photos, publish"]
    MORE["עוד"]
  end
  TODAY --> INQ
  INQ --> CONV["Inquiry detail<br/>in talk, quoted, convert"]
  CONV --> ORD
  ORD --> MSGS["Prepared WhatsApp message<br/>from הודעות מוכנות"]
  MORE --> M1["לוח הגוונים · קטגוריות"]
  MORE --> M2["לקוחות · הודעות מוכנות"]
  MORE --> M3["הגדרות<br/>hours, vacation, notifications,<br/>legal details, push on this phone"]
  MORE --> M4["תוכן האתר<br/>home, about, FAQ, care"]
  classDef person fill:#571e32,stroke:#391012,color:#fef7f6
  classDef tab fill:#c88e90,stroke:#571e32,color:#391012
  classDef screen fill:#ebd2d1,stroke:#9a4f48,color:#391012
  class PUSH person
  class TODAY,INQ,ORD,CAT,MORE tab
  class CONV,MSGS,M1,M2,M3,M4 screen
  style tabs fill:#c88e9018,stroke:#b1716b
```

A notification tap opens the matching `/admin/...` screen through the service worker (`notificationclick` focuses an
open admin window or opens one). Settings is also where each phone turns Web Push on ("הפעלת התראות בטלפון הזה")
and sends itself a test; see [Backend: Web Push activation](backend.md#web-push-activation).

## Screens for reference

| Public | Admin |
|---|---|
| ![Home](../screenshots/home-desktop.png) | ![Today](../screenshots/admin-today.png) |
| ![Product](../screenshots/product-desktop.png) | ![Inquiry](../screenshots/admin-inquiry.png) |
