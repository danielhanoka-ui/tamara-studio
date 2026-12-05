# System guide

A visual tour of Tamara Studio: who uses it, what runs where, and how a WhatsApp request travels from a visitor's
phone to Tamara's. The system is one Next.js 16 application on Firebase App Hosting that serves the Hebrew
storefront, Tamara's admin PWA and every API route, backed by Firestore, Cloud Storage, Cloud Scheduler and a handful
of Google and third-party services in the Google Cloud project `tamara-design`. Each page below opens with a short
summary and then explains itself in diagrams; every name, route, region and schedule in them is taken from the code
and the infrastructure files in this repository.

[**System guide**](README.md) · [Frontend](frontend.md) · [Backend](backend.md) · [Infrastructure](infrastructure.md) · [Data](data.md)

## Context

```mermaid
flowchart LR
  V(["Visitor<br/>phone or desktop browser"])
  T(["Tamara<br/>owner, admin PWA on her phone"])
  subgraph GCP["Google Cloud project tamara-design"]
    direction TB
    SITE["Tamara Studio<br/>Next.js 16 on Firebase App Hosting<br/>storefront · /admin · /api"]
    DATA[("Firestore and Cloud Storage<br/>europe-west4")]
    PLAT["Cloud Scheduler · Cloud Tasks<br/>Secret Manager · Vertex AI"]
    AUTH["Firebase Auth · App Check"]
  end
  WA["WhatsApp"]
  PF["Printful<br/>print on demand"]
  GM["Gmail API<br/>Google Workspace"]
  FCM["Firebase Cloud Messaging<br/>Web Push"]
  V -- "browse, choose colour<br/>and dedication" --> SITE
  V -- "wa.me hand-off with<br/>prepared message" --> WA
  WA -- "chat + /i/token link" --> T
  T -- "catalogue, inquiries,<br/>orders, settings" --> SITE
  T -- "Google sign-in" --> AUTH
  T -- "live listeners,<br/>staff-only rules" --> DATA
  SITE --> DATA
  SITE --> PLAT
  SITE -- "draft orders" --> PF
  PF -- "signed webhook" --> SITE
  SITE -- "notification e-mail" --> GM
  SITE -- "push" --> FCM
  FCM -. "new inquiry,<br/>reminders" .-> T
  GM -. "digest, fallback" .-> T
  classDef person fill:#571e32,stroke:#391012,color:#fef7f6
  classDef app fill:#c88e90,stroke:#571e32,color:#391012
  classDef svc fill:#ebd2d1,stroke:#9a4f48,color:#391012
  classDef store fill:#fef7f6,stroke:#571e32,color:#391012
  classDef ext fill:#fffcfb,stroke:#b1716b,color:#391012,stroke-dasharray: 4 3
  class V,T person
  class SITE app
  class PLAT,AUTH svc
  class DATA store
  class WA,PF,GM,FCM ext
  style GCP fill:#c88e9018,stroke:#b1716b
```

There is no checkout and no payment on the site. The product is the conversation: every request is stored with a
short code (`TM-4K7Q`) before WhatsApp opens, and Tamara takes it from there in her admin.

## Pages

| Page | What you will find |
|---|---|
| [Frontend](frontend.md) | Public and admin route maps, how pages get data (server components vs live listeners), component layers, the visitor journey, the admin navigation |
| [Backend](backend.md) | All 20 route handlers with their guards; sequences for inquiries and notification fan-out, admin sign-in, photo upload and publish, site copy, Web Push activation, scheduled jobs, Printful; keyless Gmail |
| [Infrastructure](infrastructure.md) | Google Cloud topology, environments, delivery pipeline, service accounts and roles, secrets, trust boundaries, monitoring |
| [Data](data.md) | Entity relationships, who can touch which collection, state machines for inquiries, orders, Printful fulfilment and products, storage layout |

## Reading the diagrams

All diagrams are Mermaid, rendered by GitHub, in the site's own palette:

| Colour | Meaning |
|---|---|
| Burgundy `#571e32` | People and outside callers |
| Dusty rose `#c88e90` | Code in this repository: pages, routes, steps |
| Blush `#ebd2d1` | Managed Google Cloud services, screens |
| Ivory `#fef7f6` | Data stores and decisions |
| Terracotta `#9a4f48` | Security checks and failure states |
| Dashed outline | Third-party services |

Hexagons are guards; cylinders are data stores; dotted arrows are optional or not yet active paths.

## Built, but not wired yet

These pieces exist in the code and are drawn where they belong, but nothing calls them in production yet:

- **Cloud Tasks targets.** `/api/tasks/notify`, `/api/tasks/image` and `/api/tasks/printful-submit` are OIDC-protected
  and the `tamara-tasks` queue exists, but no code enqueues a task. Notifications are sent inline, photos are
  processed synchronously through `/api/admin/images`.
- **Printful queue button.** `POST /api/admin/orders/[id]/printful` (none to queued) has no admin control; the
  Printful order id and tracking link are typed into the order screen.
- **AI listing assistant.** `POST /api/admin/ai-listing` (Vertex AI Gemini) is guarded and tested but no editor screen
  calls it.
- **Seasonal collections.** The nightly job toggles `collections/{id}.active` by date; no screen creates them.
- **Customer order page.** Orders carry an unguessable `token` for a future customer-facing page; no route serves it.
- **Web Push key.** Device registration works once `NEXT_PUBLIC_FIREBASE_VAPID_KEY` is set in `apphosting.yaml`.

## Related documents

- [docs/architecture.md](../architecture.md): runtime components and security model in prose
- [docs/data-model.md](../data-model.md): every collection and field
- [docs/deployment.md](../deployment.md): runbook, secrets, rollout, rollback
- [docs/06-architecture-gcp.md](../06-architecture-gcp.md): the original plan with costs (Hebrew)
