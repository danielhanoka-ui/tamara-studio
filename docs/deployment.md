# Deployment

Production runs on Firebase App Hosting in project `tamara-design`. App Hosting builds from GitHub and rolls out
on every push; there is no separate deploy step in CI.

| Environment | Branch | Backend | Firestore database | URL |
|---|---|---|---|---|
| Production | `main` | `europe-west4` | `(default)` | https://tamara-design.biz |
| Preview | `develop` | `europe-west4`, environment name `preview` | `preview` | `https://tamara-preview--tamara-design.europe-west4.hosted.app` |
| Local | any | `next dev` | emulator, project `demo-tamara` | http://localhost:3000 |

## Configuration

- [`apphosting.yaml`](../apphosting.yaml): runtime size (1 vCPU, 512 MiB, 0 to 4 instances, concurrency 80),
  public build-time values and Secret Manager references.
- [`apphosting.preview.yaml`](../apphosting.preview.yaml): merged over the base file on the preview backend.
  Overrides the database ID, site URL, media URL, auth domain and OIDC audience.
- [`.env.example`](../.env.example): every variable the app reads, with emulator defaults.

Secrets are referenced by name and never stored in the repository:

| Variable | Secret |
|---|---|
| `ADMIN_EMAILS`, `SUPPORT_EMAILS` | `admin-emails`, `support-emails` |
| `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_APP_ID` | `firebase-web-api-key`, `firebase-web-app-id` (public values, kept in Secret Manager for convenience) |
| `RATE_LIMIT_SALT` | `rate-limit-salt` |
| `PRINTFUL_API_KEY`, `PRINTFUL_WEBHOOK_SECRET` | `printful-api-key`, `printful-webhook-secret` |
| `RECAPTCHA_SECRET_KEY` | `recaptcha-secret-key` |

Each backend needs read access to every secret it uses:

```bash
firebase apphosting:secrets:grantaccess rate-limit-salt --backend <backend-id>
```

E-mail notifications use Gmail domain-wide delegation without a service-account key.
`GMAIL_DWD_SERVICE_ACCOUNT` (plain value, `tamara-app@tamara-design.iam.gserviceaccount.com`) makes the runtime
service account sign the delegation JWT through the IAM Credentials API (`signJwt`) and exchange it for a
`gmail.send` token for `GMAIL_SENDER`. It needs `roles/iam.serviceAccountTokenCreator` of `tamara-app` on itself
(granted by `infra/setup.sh`) and the account's client ID authorised in the Workspace Admin console (checklist
item 8). The key-based variables (`GMAIL_DWD_CREDENTIALS_JSON`, or `GMAIL_SERVICE_ACCOUNT_EMAIL` with
`GMAIL_SERVICE_ACCOUNT_PRIVATE_KEY`) still work and take precedence when set. The preview backend sets
`GMAIL_DWD_SERVICE_ACCOUNT=off`, so it sends no e-mail.

## First-time project setup

[`infra/setup.sh`](../infra/setup.sh) creates every cloud resource idempotently: APIs, Firestore databases with
point-in-time recovery and daily backups, the two buckets, the `tamara-app` and `tamara-tasks` service
accounts, the Cloud Tasks queue, three Scheduler jobs (created paused), empty secrets, the reCAPTCHA key, an
uptime check, a budget alert, and the security rules and indexes from this repository.

```bash
gcloud auth login
GCP_PROJECT=tamara-design infra/setup.sh --dry-run    # print every command
GCP_PROJECT=tamara-design ADMIN_EMAILS=owner@example.com infra/setup.sh
```

It finishes with a list of console-only steps: connecting the GitHub repository to App Hosting, creating the
two backends, the custom domain, the Google sign-in provider and OAuth redirect URIs
(`https://<domain>/__/auth/handler`), App Check registration, a Vertex AI quota, and Gmail domain-wide
delegation for `gmail.send`. The Hebrew runbook with the full checklist is
[10-gcp-access.md](10-gcp-access.md) and [infra/README.md](../infra/README.md).

When the repository moves, reconnect App Hosting to the new GitHub repository for both backends.

### Admin Web Push key

Push notifications to the admin need the project's Web Push (VAPID) key pair. In the Firebase console open
Project settings > Cloud Messaging > Web Push certificates and choose "Generate key pair". Copy the public key
into `apphosting.yaml` as `NEXT_PUBLIC_FIREBASE_VAPID_KEY` (availability `BUILD` and `RUNTIME`; it is public and
inlined in the bundle, the private half stays with Firebase) and roll out. Both backends share the project, so
the preview inherits it. Until it is set, Settings in the admin says push is not set up on the server. Each
phone then opts in from Settings > "הפעלת התראות בטלפון הזה" and can send itself a test notification; on an
iPhone this works only from the site added to the home screen (iOS 16.4 or later).

## Rolling out

1. Open a pull request against `develop`. GitHub Actions runs lint, typecheck, unit tests, rules and media
   tests and a production build. A manual run can add the Playwright suite.
2. Merge to `develop`. App Hosting rolls out the preview backend.
3. Check the preview: `/api/health` returns 200, the home page and `/shop` render, an inquiry can be sent.
4. Merge `develop` into `main` for production.

Security rules and indexes are not deployed by App Hosting:

```bash
firebase deploy --only firestore:rules,firestore:indexes,storage --project tamara-design
```

## Launch: allow search engines

The site is kept out of search results until launch by `SITE_INDEXING=off` in `apphosting.yaml` (robots.txt
disallows everything; every page and response says `noindex, nofollow`). Once the real products and the
lawyer-approved legal texts are in, set it to `"on"` in `apphosting.yaml`, merge to `main`, and check
`https://tamara-design.biz/robots.txt` lists the sitemap. Leave `apphosting.preview.yaml` at `"off"`.

## Scheduled jobs

| Job | Schedule (Asia/Jerusalem) | Route |
|---|---|---|
| `tamara-reminders` | every 15 minutes | `/api/tasks/reminders` |
| `tamara-digest` | 07:00 daily | `/api/tasks/digest` |
| `tamara-nightly` | 03:00 daily | `/api/tasks/nightly` |

The jobs are created paused. Resume them only after confirming that the OIDC audience and service account match
the backend:

```bash
gcloud scheduler jobs resume tamara-reminders --location=europe-west4 --project=tamara-design
```

## Rollback

App Hosting keeps every rollout. In the Firebase console, open the backend, choose an earlier rollout and roll
back, or revert the commit on the branch and let a new rollout build. Firestore has point-in-time recovery
(7 days) and daily backups for data mistakes.

## Removing admin access

See [infra/offboard.md](../infra/offboard.md): remove the address from the allowlist secret, roll out, and sign
in once as the owner. The `staff` record is deleted and the removed user loses access on every device.

## Status at hand-over (1 December 2026)

- Production and preview backends are live; `/`, `/shop`, `/admin/login` and `/api/health` return 200 on the
  custom domain and both `hosted.app` addresses. The TLS certificate is valid until 1 March 2027; `www` does
  not resolve.
- Scheduler jobs are paused; the Cloud Tasks queue is active in `europe-west1`.
- App Check enforcement is wired for `POST /api/inquiries` (`APP_CHECK_ENFORCE=1`).
- Still to verify with live credentials before launch: Gmail delivery, Web Push, Printful, Vertex AI and real
  Google sign-in. Printful and reCAPTCHA secrets are placeholders, and the Printful webhook rejects the
  placeholder secret.
- Gmail: production is configured for keyless delegation (`GMAIL_DWD_SERVICE_ACCOUNT`). No e-mail is sent until
  `tamara-app` holds Token Creator on itself and the Workspace domain-wide delegation entry for its client ID
  with scope `gmail.send` exists. Until then sends fail with `auth_failed`; the log line names the stage
  (`sign_jwt 403`: IAM binding or API missing; `token_exchange 401 unauthorized_client`: Workspace entry missing).
- Preview and production share the `tamara-app` service account; splitting and narrowing its roles is open.
- Web Push: the admin registers devices from Settings, but only once `NEXT_PUBLIC_FIREBASE_VAPID_KEY` is set
  in `apphosting.yaml` (see "Admin Web Push key").
- `SITE_INDEXING` is off: search engines are blocked until launch.
- Legal texts need a lawyer's sign-off; real product photographs and device testing are pending.
- The remaining hand-over list, by owner: [handover.md](handover.md).
