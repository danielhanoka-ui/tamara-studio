# Data

All state lives in Cloud Firestore (database `(default)` for production, `preview` for the preview backend, both in
`europe-west4`) plus two Cloud Storage buckets for photos. Every document shape is a Zod schema in
[`src/core/schemas`](../../src/core/schemas/index.ts), shared by the server, the admin and the tests. The public site
reads and writes only through the server (Admin SDK, [`src/core/data`](../../src/core/data/index.ts)); the admin
reads and writes directly with the client SDK under [`firestore.rules`](../../firestore.rules). The field-by-field
reference is [docs/data-model.md](../data-model.md); this page draws the relationships and the life cycles.

[System guide](README.md) · [Frontend](frontend.md) · [Backend](backend.md) · [Infrastructure](infrastructure.md) · **Data**

## Entity relationships

The model is split into three diagrams so each stays readable. Arrows read left to right ("a category groups
products").

### Catalogue and site copy

What the public site shows. `content/{page}` holds only the fields Tamara changed; anything missing falls back to
the text shipped in [`src/content/site-content.ts`](../../src/content/site-content.ts).

```mermaid
erDiagram
  CATEGORY ||--o{ PRODUCT : "groups (categoryIds)"
  MATERIAL ||--o{ PRODUCT : "colours it can be made in (materialIds)"
  PRODUCT ||--o{ PRODUCT_IMAGE : "images[]"
  PRODUCT ||--o{ CUSTOMIZATION : "customizations[]"
  SETTINGS ||--|| LEGAL : "legal"
  CONTENT_PAGE ||--o{ CONTENT_ITEM : "faq items, about materials, care rows"

  PRODUCT {
    string id PK "generated"
    string type "handmade, supplied, printful"
    string status "draft, published, hidden"
    string slug "URL /p/slug"
    object price "fixed, from or quote"
    object availability "in_stock, made_to_order, one_of_a_kind"
    object printful "syncProductId (Printful only)"
    boolean sample "seeded demo content"
  }
  PRODUCT_IMAGE {
    string path "products/id/unique, no size suffix"
    int width
    int height
    string alt
    string dominantColor
  }
  CUSTOMIZATION {
    string key
    string type "color, text, choice, image, number"
    boolean required
    number priceDelta
  }
  CATEGORY {
    string id PK "slug at creation, never changes"
    string slug "current URL /c/slug"
    string name
    number sort
  }
  MATERIAL {
    string id PK
    string kind "pigment, metallic, glitter, leaf"
    string color "hex"
    boolean available "off hides it on every product"
  }
  SETTINGS {
    string id PK "main"
    object notifications "push, email, quietFrom, quietTo"
    object reminders "unansweredHours, approvalDays, deliveryDays"
    boolean shabbatMode
    object business "legalName, taxId, postalAddress"
  }
  LEGAL {
    boolean approved "removes the draft notice"
    number depositPercent
    string auditDate
    string auditorName
  }
  CONTENT_PAGE {
    string id PK "home, about, faq, care"
    string updatedAt
  }
  CONTENT_ITEM {
    string id
    string text "plain text, blank line = paragraph"
  }
```

### Inquiries, orders and customers

The sales side. An inquiry is keyed by the token the browser drew (`TM-4K7Q-` + 18 characters); converting it creates
the order under the same id and a customer keyed by phone number (`tel-<E.164 digits>`), all in one batch.

```mermaid
erDiagram
  INQUIRY ||--|{ INQUIRY_ITEM : "items[] (up to 30)"
  INQUIRY_ITEM }o--o| PRODUCT : "productId (name snapshot kept)"
  CUSTOMER |o--o{ INQUIRY : "customerId"
  INQUIRY ||--o| ORDER : "converts to (same id)"
  CUSTOMER ||--o{ ORDER : "places"
  ORDER ||--|{ INQUIRY_ITEM : "items[]"
  ORDER ||--o{ PRINTFUL_EVENT : "webhook events (dedup)"

  INQUIRY {
    string id PK "token TM-XXXX-18 chars"
    string code "TM-XXXX, quoted in WhatsApp"
    string status "opened_whatsapp to won or lost"
    string source "product, sim, list, custom, events, manual"
    string note "custom and events only"
    string targetDate "custom and events only"
    object contact "only when typed into a form"
    string lostReason "price, timing, no_reply, other"
    string firstReplyAt
  }
  INQUIRY_ITEM {
    string productId FK
    string productName "resolved on the server"
    map choices "colour, dedication"
    int qty
  }
  ORDER {
    string id PK "the inquiry id"
    string token "immutable in the rules"
    string stage "awaiting_design_approval to completed"
    number agreedPrice
    object payment "unpaid, deposit, paid, refunded"
    string fulfiller "tamara or printful"
    object delivery "pickup or shipping"
    object printful "state, orderId, trackingUrl"
    string dueDate
  }
  CUSTOMER {
    string id PK "tel-E164 digits"
    string name
    string phone "E.164"
    object marketingConsent
  }
  PRODUCT {
    string id PK
    string status "only published is linked"
  }
  PRINTFUL_EVENT {
    string id PK "Printful event id"
    string type
    string status "processed, ignored, order_not_found"
  }
```

### Operations and access

Server-only bookkeeping and the admin's audit trail. `staff` and `rateLimits` have no client access at all; the
admin's browser never reads `staff`, the rules look it up.

```mermaid
erDiagram
  STAFF ||--o{ PUSH_TOKEN : "pushTokens[]"
  STAFF ||--o{ ADMIN_EVENT : "by.uid"
  ADMIN_EVENT }o--|| ENTITY : "entity + entityId"
  MESSAGE_TEMPLATE }o--o{ ORDER : "prepared WhatsApp messages"

  STAFF {
    string uid PK "Firebase Auth UID"
    string email
    string role "owner or support"
    string updatedAt
  }
  PUSH_TOKEN {
    string token "FCM registration token, pruned when invalid"
  }
  ADMIN_EVENT {
    string id PK
    string entity "order, inquiry, customer, product, category, material, settings, template, content"
    string entityId
    string action
    array changes "field, from, to (never message text)"
  }
  ENTITY {
    string id "any admin-edited document"
  }
  MESSAGE_TEMPLATE {
    string key PK "order_confirmed, design_approval, ready_for_pickup, shipped, review_request"
    string body
  }
  RATE_LIMIT {
    string id PK "scope + salted hash of the client address"
    int count
    number windowStart
    timestamp expiresAt "Firestore TTL"
  }
  SEASONAL_COLLECTION {
    string id PK "collections/{id}"
    boolean active "set nightly from its date window"
  }
```

`collections/{id}` (seasonal collections) is read and toggled by the nightly job
([`src/features/tasks/calendar.ts`](../../src/features/tasks/calendar.ts)); no admin screen writes it yet, and it is
not in `src/core/schemas`. `printfulEvents` is likewise server-only and covered by the rules' default deny.

## Who can touch what

| Collection | Public site (server, Admin SDK) | Admin (client SDK, rules) | Background jobs |
|---|---|---|---|
| `products`, `categories`, `materials` | read published products, categories, available colours | read, write (`isStaff()`) | |
| `settings/main` | read (reply time, legal values) | read, write | read (quiet hours, thresholds) |
| `content/{home,about,faq,care}` | read | read, write the four known pages | |
| `inquiries` | create from the beacon, read one by token | read, write | reminders, digest, nightly retention |
| `orders` | | read, create, delete; update keeps `token` and `createdAt` | reminders, digest, Printful submit and webhook |
| `customers`, `messageTemplates`, `events` | | read, write | |
| `staff` | written on sign-in, push tokens | none | read push tokens |
| `rateLimits` | read, write | none | nightly cleanup, TTL |
| `printfulEvents`, `collections` | | none | webhook / nightly |

`isStaff()` = signed in, `role` claim is `owner` or `support`, and `staff/{uid}` exists.

## Life cycles

### Inquiry status

Derived from `InquiryStatus` in [`src/core/schemas`](../../src/core/schemas/index.ts) and the allowed moves in
[`src/features/admin/logic/status.ts`](../../src/features/admin/logic/status.ts). Hebrew labels are the admin's
([`labels.ts`](../../src/features/admin/logic/labels.ts)).

```mermaid
stateDiagram-v2
  direction LR
  state "Open" as open {
    direction LR
    opened_whatsapp : opened_whatsapp<br/>פתחו וואטסאפ
    new : new<br/>חדשה
    in_talk : in_talk<br/>בשיחה
    quoted : quoted<br/>נשלחה הצעה
    opened_whatsapp --> in_talk
    opened_whatsapp --> quoted
    new --> in_talk
    new --> quoted
    in_talk --> quoted
    quoted --> in_talk
  }
  won : won<br/>נסגרה כהזמנה
  lost : lost<br/>לא רלוונטית
  [*] --> opened_whatsapp : beacon (product, list, sim)
  [*] --> new : custom or events form, or typed in
  open --> won : convert to order
  open --> lost : close with a reason, or nightly after 7 untouched days
  lost --> in_talk : customer came back
  won --> [*] : continues as an order
  lost --> [*] : deleted after 90 days if never answered
  classDef waiting fill:#ebd2d1,stroke:#9a4f48,color:#391012
  classDef active fill:#c88e90,stroke:#571e32,color:#391012
  classDef closed fill:#571e32,stroke:#391012,color:#fef7f6
  class opened_whatsapp, new waiting
  class in_talk, quoted active
  class won, lost closed
```

The first move out of a waiting state stamps `firstReplyAt` (once), which feeds the reply-time insight. Retention
deletes only inquiries that never became a conversation: no `firstReplyAt`, no customer, still `opened_whatsapp` or
`lost`.

### Order stage

`OrderStage` and `orderStageOrder`. The admin offers the next stage as one big button; moving back, cancelling, or
reopening a finished order is allowed after a confirmation (`orderStageNeedsConfirm`).

```mermaid
stateDiagram-v2
  direction LR
  [*] --> awaiting_design_approval : inquiry converted
  awaiting_design_approval : awaiting_design_approval<br/>מחכה לאישור עיצוב
  awaiting_payment : awaiting_payment<br/>מחכה לתשלום
  in_production : in_production<br/>בהכנה
  ready : ready<br/>מוכנה
  delivered : delivered<br/>נמסרה
  completed : completed<br/>הושלמה
  cancelled : cancelled<br/>בוטלה
  awaiting_design_approval --> awaiting_payment
  awaiting_payment --> in_production
  in_production --> ready
  ready --> delivered
  delivered --> completed
  in_production --> delivered : Printful package_shipped webhook
  ready --> delivered : Printful package_shipped webhook
  awaiting_design_approval --> cancelled : confirm
  awaiting_payment --> cancelled : confirm
  in_production --> cancelled : confirm
  ready --> cancelled : confirm
  completed --> [*]
  cancelled --> [*]
  classDef open fill:#c88e90,stroke:#571e32,color:#391012
  classDef done fill:#571e32,stroke:#391012,color:#fef7f6
  class awaiting_design_approval, awaiting_payment, in_production, ready open
  class delivered, completed, cancelled done
```

"Open" stages (rose) count towards capacity and reminders: design approval older than `reminders.approvalDays`
and deliveries within `reminders.deliveryDays` trigger the 15-minute reminder job. The Printful webhook moves any
stage except `delivered`, `completed` and `cancelled` to `delivered`.

### Printful fulfilment state

`orders/{id}.printful.state`, changed only by the server
([`src/features/printful`](../../src/features/printful)).

```mermaid
stateDiagram-v2
  direction LR
  [*] --> none
  none --> queued : POST /api/admin/orders/id/printful (transaction)
  queued --> submitted : /api/tasks/printful-submit, draft order created
  queued --> failed : no shipping address, or Printful error
  submitted --> submitted : package_shipped webhook (tracking)
  submitted --> failed : order_failed or order_put_hold webhook
  classDef ok fill:#c88e90,stroke:#571e32,color:#391012
  classDef bad fill:#9a4f48,stroke:#391012,color:#fef7f6
  class none, queued, submitted ok
  class failed bad
```

The `none` to `queued` step runs in a Firestore transaction, so double taps and two phones cannot queue an order
twice; Printful also receives the order id as `external_id`. Orders are created as drafts (`confirm=false`), never
charged automatically.

### Product status

```mermaid
stateDiagram-v2
  direction LR
  [*] --> draft : new or duplicated
  draft --> published : every photo processed
  published --> hidden
  hidden --> published
  draft --> hidden
  hidden --> draft
  published --> draft
  draft --> [*] : delete
  hidden --> [*] : delete
  classDef live fill:#c88e90,stroke:#571e32,color:#391012
  classDef off fill:#ebd2d1,stroke:#9a4f48,color:#391012
  class published live
  class draft, hidden off
```

Only `published` reaches the public site. A product with a photo the pipeline could not prepare can be saved as a
draft but not published. A published product is hidden before it can be deleted; inquiry and order items keep their
`productName` snapshot.

## Storage layout

```mermaid
flowchart LR
  subgraph up["tamara-design.firebasestorage.app (private)"]
    U["uploads/products/productId/uuid.jpg<br/>staff only, images 15 MB, MP4 60 MB<br/>deleted after 30 days"]
  end
  subgraph media["tamara-design-media"]
    V["products/productId/uuid-WIDTH.FORMAT<br/>320, 640, 960, 1440, 2048 px<br/>AVIF and WebP, EXIF stripped"]
  end
  A["Admin browser<br/>client SDK"] -- "uploadBytesResumable" --> U
  U -- "sharp re-encode<br/>/api/admin/images" --> V
  V -- "GET /api/media/...<br/>cached a year, immutable" --> P["Public pages<br/>picture with srcset"]
  classDef app fill:#c88e90,stroke:#571e32,color:#391012
  classDef store fill:#fef7f6,stroke:#571e32,color:#391012
  class A,P app
  class U,V store
  style up fill:#ebd2d122,stroke:#9a4f48
  style media fill:#ebd2d122,stroke:#9a4f48
```

The product stores the variant base path (`products/<id>/<uuid>`); all ten variants always exist, so a `srcset` is
built from the path alone ([`src/features/media/README.md`](../../src/features/media/README.md)).
