# Data model

Every document shape is a Zod schema in [`src/core/schemas/index.ts`](../src/core/schemas/index.ts); collection
names are the `collections` constant in the same file. Server code reads and writes only through
`src/core/data`. Timestamps are ISO 8601 strings unless noted. Prices are in shekels, VAT included.

There are two Firestore databases in the same project: `(default)` for production and `preview` for the
preview backend, selected by `NEXT_PUBLIC_FIRESTORE_DATABASE_ID`.

## Collections

| Collection | Document ID | Written by | Read by |
|---|---|---|---|
| `products` | generated | admin | server (public pages), admin |
| `categories` | slug-like ID | admin | server, admin |
| `materials` | slug-like ID | admin | server, admin |
| `inquiries` | the inquiry token (`TM-XXXX-` + 18 characters) | server (`/api/inquiries`), admin | server (`/i/{token}`), admin |
| `orders` | the source inquiry's ID | admin | admin |
| `customers` | `tel-<E.164 digits>` | admin | admin |
| `messageTemplates` | template key | admin, seed | admin |
| `settings` | `main` | admin, seed | server, admin |
| `content` | page: `home`, `about`, `faq`, `care` | admin | server (public pages), admin |
| `events` | generated | admin (audit log) | admin |
| `rateLimits` | salted hash of the client address | server only | server only |
| `staff` | Firebase Auth UID | server only | security rules only |

### products

| Field | Type | Notes |
|---|---|---|
| `type` | `handmade` \| `supplied` \| `printful` | Shown on every product page |
| `status` | `draft` \| `published` \| `hidden` | Only `published` reaches public pages |
| `slug`, `name`, `description` | string | |
| `categoryIds` | string[] | |
| `images[]` | `{ path, width, height, alt, dominantColor? }` | `path` is in the media bucket, without size suffix |
| `video` | `{ path, poster }` | optional |
| `price` | `{ mode: "fixed" \| "from", amount }` or `{ mode: "quote" }` | |
| `includes`, `material`, `dimensions`, `care` | string | optional |
| `materialIds` | string[] | Colours from the materials board this product can be made in |
| `customizations[]` | `{ key, label, type, required, options?, maxLength?, priceDelta? }` | `type`: color, text, choice, image, number |
| `availability` | `in_stock {qty}` \| `made_to_order {leadDays}` \| `one_of_a_kind {sold}` | |
| `printful` | `{ syncProductId, baseCost?, leadDays? }` | Printful products only |
| `featured`, `sort` | boolean, number | |
| `sample` | boolean | True for seeded demo content |

### categories, materials

`categories`: `slug`, `name`, `blurb`, `sort`. Managed on the admin's "קטגוריות" screen (`/admin/categories`). The
document id is the slug at creation and never changes, so a new slug leaves product references intact; the old
`/c/<slug>` then answers 404. Deleting a category removes its id from every product's `categoryIds` in the same
batch. The home page bands look categories up by the ids `home-decor` and `judaica`, whose slug the screen keeps
fixed.

Products: only a `draft` or `hidden` product can be deleted (a published one is hidden first). Inquiry and order
items keep their `productName` snapshot; the shared inquiry page and "my list" link a product only while it is
published. Its photos stay in storage (no server route deletes media variants, and duplicates share photos);
the private originals expire with the uploads bucket's 30-day lifecycle.
`materials`: `name`, `kind` (`pigment`, `metallic`, `glitter`, `leaf`), `color` (hex), `available`, `sort`. A
colour marked unavailable disappears from every product page at once.

### inquiries

| Field | Type | Notes |
|---|---|---|
| `code` | `TM-XXXX` | The short code quoted in WhatsApp; the token's first seven characters |
| `status` | `opened_whatsapp` → `new` → `in_talk` → `quoted` → `won` \| `lost` | |
| `source` | `product`, `sim`, `list`, `custom`, `events`, `manual` | |
| `items[]` | `{ productId?, productName, productSlug?, choices, simulationId?, qty }` | Up to 30; names resolved on the server |
| `note`, `targetDate` | string | optional |
| `contact` | `{ name, phone }` | Only when typed into a form or entered by Tamara |
| `customerId` | string | Set when linked to a customer |
| `lostReason` | `price`, `timing`, `no_reply`, `other` | |
| `utm`, `device` | | Campaign parameters and device class |
| `createdAt`, `updatedAt`, `firstReplyAt` | ISO string | |

Retention (`/api/tasks/nightly`): untouched `opened_whatsapp` inquiries are closed after 7 days; untouched
anonymous inquiries are deleted after 90 days.

### orders

| Field | Type | Notes |
|---|---|---|
| `token` | string (22+) | Link token for the customer page; immutable |
| `inquiryId`, `customerId` | string | |
| `items[]` | as in inquiries | At least one |
| `agreedPrice` | number | |
| `stage` | `awaiting_design_approval`, `awaiting_payment`, `in_production`, `ready`, `delivered`, `completed`, `cancelled` | |
| `payment` | `{ status, method?, amountPaid, paidAt? }` | status: unpaid, deposit, paid, refunded; method: bit, transfer, cash, paypal |
| `fulfiller` | `tamara` \| `printful` | |
| `delivery` | `{ mode: "pickup", at? }` or `{ mode: "shipping", address?, cost?, tracking? }` | |
| `designApproval` | `{ approvedAt, simulationId? }` | optional |
| `printful` | `{ state: none \| queued \| submitted \| failed, orderId?, trackingUrl?, lastError? }` | |
| `notes`, `dueDate` | | Internal |

### customers

`name`, `phone` (E.164, normalised by `src/core/phone.ts`), `notes`, `marketingConsent { at, wording }`.

### settings/main

Reply-time text, weekly opening hours, Shabbat mode, vacation notice, monthly capacity, notification channels
and quiet hours, reminder thresholds, shipping cost, social links and business details for the legal pages.
`legal { approved, depositPercent, auditDate?, auditorName?, updatedDate? }` fills the remaining legal
placeholders (`src/content/placeholders.ts`) and, once `approved`, removes the draft notice from the legal pages.

### content (site copy)

The copy Tamara edits in the admin's "תוכן האתר" (T109), one document per public page, so each page reads only
its own document, is saved and logged on its own and is refreshed alone. Every field is optional: a missing field,
or one that does not validate, shows the text the site shipped with (`src/content/site-content.ts`), merged field
by field (`src/core/content.ts`). The admin stores only the fields that differ from that text, so "back to the
original" removes the field. Plain text only; a blank line starts a paragraph. Schemas:
`src/core/schemas/content.ts`.

| Document | Fields |
|---|---|
| `home` | `heroTitle` (one line per line, up to 3), `heroOffer`, `meetTitle`, `meetText`, `meetClosing` |
| `about` | `story`, `materials[] { id, name, text }` (up to 8) |
| `faq` | `items[] { id, question, answer }` (up to 40). Only questions with an answer are shown, and only they go into the FAQPage structured data; the first three also appear on the home page |
| `care` | `rows[] { id, material, yes, no }` (up to 8), `foodContact` |

Each document also carries `updatedAt`. Saving revalidates the page's cache tag `content:<page>` through
`/api/admin/revalidate` (`{ content: [...] }`). Legal pages are not here.

### events (audit log)

`entity` (`order`, `inquiry`, `customer`, `product`, `category`, `material`, `settings`, `template`), `entityId`, `action`, `by { uid, email? }`, `at`, `changes[] { field, from?, to? }`, `detail`.

### rateLimits, staff

`rateLimits`: `count`, `windowStart`, `expiresAt` (Firestore TTL). `staff`: `email`, `role` (`owner` or
`support`), `updatedAt`.

## Composite indexes

From [`firestore.indexes.json`](../firestore.indexes.json):

| Collection | Fields |
|---|---|
| `inquiries` | `status` ASC, `createdAt` DESC |
| `orders` | `stage` ASC, `updatedAt` DESC |
| `products` | `status` ASC, `sort` ASC |
| `products` | `slug` ASC, `status` ASC |

## Security rules

[`firestore.rules`](../firestore.rules) denies everything by default. The public site does not need client
access because it goes through the Admin SDK on the server.

```
isStaff() = signed in
            AND token.role in ["owner", "support"]
            AND exists(/staff/{uid})
```

| Path | Rule |
|---|---|
| `products`, `categories`, `materials`, `inquiries`, `customers`, `messageTemplates`, `settings`, `events` | read, write: `isStaff()` |
| `content/{page}` | read: `isStaff()`; write: `isStaff()` and `page` is `home`, `about`, `faq` or `care` |
| `orders/{id}` | read, create, delete: `isStaff()`; update: `isStaff()` and `token` and `createdAt` unchanged |
| `staff/{uid}`, `rateLimits/{id}` | no client access |

[`storage.rules`](../storage.rules):

| Path | Rule |
|---|---|
| `uploads/**` in the Firebase bucket | staff only; images up to 15 MB, MP4 up to 60 MB |
| media bucket (`*-media`) | read only; written by the server |
| everything else | denied |

The rules are tested against the emulators in [`infra/rules.test.ts`](../infra/rules.test.ts)
(`pnpm test:rules`).

## Sample data

`pnpm seed` loads `src/core/sample-data.ts` (three categories, eight colours, eight products, all marked
`sample: true` with placeholder images), default message templates and settings. The script exits unless
`FIRESTORE_EMULATOR_HOST` is set.
