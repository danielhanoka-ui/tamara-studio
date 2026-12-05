# Changelog

All dates are 2026. The project was kept in several working copies before this repository. Their folder
numbers do not follow the order of the work:

| Copy | Contents | Version |
|---|---|---|
| `tamara` | First prototype (Postgres, Vercel), 28 to 29 November | 0.1.0 |
| `TAMARA 2` | Documentation only (plan, design and legal docs) as of 1 December, 10:13 | 0.3.0 docs |
| `TAMARA 4` | Full source as of 1 December, 10:13 | 0.3.0 |
| `TAMARA 3` | Full source as of 1 December, 18:07 | 1.0.0 |

## [Unreleased]

### Added
- Admin Web Push activated from the browser: "enable notifications on this phone" in Settings, a test
  notification (`POST /api/admin/push-test`), token refresh on load and removal on sign-out, and an iPhone hint
  for the installed app. Needs `NEXT_PUBLIC_FIREBASE_VAPID_KEY`.
- Keyless Gmail delegation: the runtime service account signs the delegation JWT through the IAM Credentials
  API (`GMAIL_DWD_SERVICE_ACCOUNT`), so no service-account key is needed. Off on preview.
- `SITE_INDEXING` launch switch: off blocks crawlers in `robots.txt` and adds `noindex` to every page and
  response. Off in production until launch, always off on preview.
- Categories screen in the admin: add, edit, reorder, delete (removing the category from its products), and a
  one-tap action that creates the two categories the home page and menu link to (`home-decor`, `judaica`).
- Deleting a draft or hidden product. `/i/[token]` and "my list" show a removed product without a dead link.
- "תוכן האתר" screen: home headline and intro, the story and materials, FAQ answers, the care table, stored in
  `content/{home,about,faq,care}` with the previous texts as defaults. Unanswered FAQ questions are hidden.
- Legal pages fill their placeholders from settings (business details, shipping, deposit, dates); a
  lawyer-approval switch in Settings removes the draft banner.
- `docs/handover.md`: everything left before handing the site over.

### Fixed
- Web Push sent a relative `fcmOptions.link`, which FCM rejects; it now sends an absolute HTTPS link.
- 1.0.0 listed Web Push and Gmail as wired, but the admin never registered a push token and no Gmail
  credentials were configured in `apphosting.yaml`.

## [1.0.0] - 2026-12-01

Production backend on Google Cloud.

### Added
- `GET /api/health` for uptime checks.
- OIDC-protected task routes: `/api/tasks/reminders`, `/api/tasks/digest`, `/api/tasks/nightly` (data
  retention and calendar collections), `/api/tasks/notify`.
- Web Push for the admin PWA (FCM, service-worker push and click handlers, `/api/admin/push-subscription`) and
  Gmail API notifications, wired into new inquiries, reminders and the digest.
- Cached media proxy `/api/media/[...path]`, so the media bucket stays private under domain-restricted sharing.
- Printful integration: signed webhook, queued submission task and an admin action per order.
- Vertex AI listing assistant in the admin, with token and timeout limits.
- Firebase App Check (reCAPTCHA Enterprise) on `POST /api/inquiries`, enforced with `APP_CHECK_ENFORCE=1`.
- GitHub Actions CI: lint, typecheck, unit, rules and media tests, production build; manual dispatch.

### Changed
- Project ID set to `tamara-design` across App Hosting config, setup script and docs.
- `infra/setup.sh` made runnable against a real project (batched API enablement, Cloud Tasks in
  `europe-west1`, billing project, organisation-policy warnings).
- Preview backend URL set in `apphosting.preview.yaml`.
- Retention job queries by `createdAt` only, avoiding an extra composite index.
- Build copies `public/` into the standalone output.

### Fixed
- Server selected the `demo-tamara` project on App Hosting, so `/` and `/shop` returned 500.
- Playwright no longer reuses an unrelated server already listening on the test port.
- Printful webhook rejects the placeholder secret instead of accepting signatures made with it.
- Case-only filename collisions on macOS.

## [0.3.0] - 2026-11-30

"The block and the print" restyle, plus the deployment notes of 1 December, before the production backend.

### Changed
- New visual language: paper and ink, framed photographic plates, ink bands, large display type, in a burgundy,
  ivory and blush palette. New tokens, band grounds and fonts.
- Every public page, the custom-order flow, inquiry screens, legal pages and the admin restyled.
- Component showcase rebuilt (`/dev/components`) with every component on every ground.

### Added
- Relief-print editorial illustrations and code-generated print assets (paper grain, ink mottle, torn edges,
  ornaments).
- Design-system guard tests: no shadows, gradients, blur, large radii, uppercase or physical directions.

### Removed
- The previous "terrazzo" visual language and its 33 collage illustrations (archived in the release assets).

## [0.2.0] - 2026-11-29

Rebuild on Firebase from a written plan.

### Added
- Product plan: requirements, strategy and UX, brand system, simulator, admin and automations, GCP
  architecture, setup checklist, roadmap, content shot list, legal drafts.
- Next.js app on Firestore with Zod schemas and a single data layer; Firebase emulators for development.
- Public site: home, catalogue, product, custom orders, events, about, care, delivery, FAQ and legal pages.
- WhatsApp hand-off with stored inquiries, short codes and token links; "my list"; shared inquiry page.
- Admin PWA: today view, catalogue, materials board, inquiries, orders, customers, settings and message
  templates; Google sign-in with staff allowlist.
- Security rules with a staff registry; idempotent inquiry-to-order conversion; rate limiting with a salted
  client hash.
- Image pipeline, SEO helpers, consent-gated analytics.
- App Hosting configuration and the cloud setup script.
- Database-free demo mode for showing the site before the cloud project existed.
- Studio graphics (terrazzo collage set).

## [0.1.0] - 2026-11-28

First prototype.

### Added
- Next.js 16 storefront on Postgres (PGlite locally, Drizzle ORM), deployed as a Vercel preview.
- Five product "worlds" (personal orders, Judaica, home, candles, heat press) with an opening of five strips.
- Cart, checkout with a mock payment provider, quotes, and a Hebrew admin at `/nihul`.
- Local "how it will look" visualisation engine, colour variants and sample videos.
- 69 passing end-to-end tests, screenshots, contrast and rate-limit fixes, security review fixes.

### Superseded
- Replaced by the Firebase rebuild in 0.2.0: WhatsApp-first ordering instead of on-site checkout, and Google
  Cloud instead of Vercel and Postgres.
