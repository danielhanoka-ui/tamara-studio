#!/usr/bin/env bash
#
# One-time Google Cloud setup for the Tamara site (docs/07-setup-checklist.md section 7.3).
#
#   GCP_PROJECT=tamara-design infra/setup.sh --dry-run     # print every command, run nothing
#   GCP_PROJECT=tamara-design infra/setup.sh               # do it
#
# Idempotent: every step checks whether the resource exists first, so it is safe to run again.
# Needs an authenticated gcloud (`gcloud auth login`, or a temporary service-account key, docs/10) and curl.
# Optional: the firebase CLI (`pnpm exec firebase`) for the web app and the rules/indexes deploy.
#
# NOTE: this script has never been executed against a real project. Re-check flags marked "CHECK" against
# current gcloud documentation before the first real run (see infra/README.md).

set -euo pipefail

# ---------- settings (override through the environment) ----------
: "${GCP_PROJECT:?Set GCP_PROJECT, for example GCP_PROJECT=tamara-design}"
REGION="${REGION:-europe-west4}"
# Cloud Tasks is not available in europe-west4; europe-west1 (Belgium) is the closest EU region.
TASKS_REGION="${TASKS_REGION:-europe-west1}"
SITE_URL="${SITE_URL:-https://tamara-design.biz}"      # public origin; also the OIDC audience
ALERT_EMAIL="${ALERT_EMAIL:-admin@tamara-design.biz}"
BUDGET_AMOUNT="${BUDGET_AMOUNT:-20}"                    # in the billing account's currency
PREVIEW_DB="${PREVIEW_DB:-preview}"
MEDIA_BUCKET="${MEDIA_BUCKET:-${GCP_PROJECT}-media}"
# Private uploads live in the Firebase default bucket (under uploads/), so the admin's client SDK, storage.rules
# and a plain `firebase deploy --only storage` all target it without extra configuration. Its name is the
# web app's storageBucket (NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET in apphosting.yaml).
UPLOADS_BUCKET="${UPLOADS_BUCKET:-${GCP_PROJECT}.firebasestorage.app}"
APP_SA_NAME="${APP_SA_NAME:-tamara-app}"
TASKS_SA_NAME="${TASKS_SA_NAME:-tamara-tasks}"
QUEUE_NAME="${QUEUE_NAME:-tamara-tasks}"
SCHEDULER_TZ="${SCHEDULER_TZ:-Asia/Jerusalem}"

APP_SA="${APP_SA_NAME}@${GCP_PROJECT}.iam.gserviceaccount.com"
TASKS_SA="${TASKS_SA_NAME}@${GCP_PROJECT}.iam.gserviceaccount.com"
SITE_HOST="${SITE_URL#*://}"; SITE_HOST="${SITE_HOST%%/*}"

DRY_RUN=0
for arg in "$@"; do
  case "$arg" in
    --dry-run) DRY_RUN=1 ;;
    -h|--help) sed -n '2,15p' "$0"; exit 0 ;;
    *) echo "Unknown argument: $arg" >&2; exit 2 ;;
  esac
done

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

# ---------- helpers ----------
step() { printf '\n== %s\n' "$*"; }
note() { printf '   %s\n' "$*"; }

# run: execute a command, or only print it with --dry-run.
run() {
  if [ "$DRY_RUN" = 1 ]; then printf '+ %s\n' "$*"; else "$@"; fi
}

# exists: true if the given read-only command succeeds. With --dry-run nothing is queried, so every
# resource reads as "missing" and the full list of create commands is printed.
exists() {
  [ "$DRY_RUN" = 1 ] && return 1
  "$@" >/dev/null 2>&1
}

# nonempty: true if the command prints something. Same dry-run behaviour as exists.
nonempty() {
  [ "$DRY_RUN" = 1 ] && return 1
  [ -n "$("$@" 2>/dev/null)" ]
}

G=(gcloud "--project=$GCP_PROJECT")

access_token() {
  if [ "$DRY_RUN" = 1 ]; then echo "DRY_RUN_TOKEN"; else gcloud auth print-access-token; fi
}

# api METHOD URL [JSON_BODY]: authenticated REST call for the few things gcloud has no stable command for.
api() {
  local method="$1" url="$2" body="${3:-}"
  if [ "$DRY_RUN" = 1 ]; then
    printf '+ curl -X %s %s%s\n' "$method" "$url" "${body:+ -d '$body'}"
    return 0
  fi
  curl -fsS -X "$method" "$url" \
    -H "Authorization: Bearer $(access_token)" \
    -H "X-Goog-User-Project: $GCP_PROJECT" \
    -H "Content-Type: application/json" \
    ${body:+-d "$body"}
}

# api_get: same, but returns non-zero instead of aborting the script, for existence checks.
api_get() {
  [ "$DRY_RUN" = 1 ] && return 1
  curl -fsS "$1" -H "Authorization: Bearer $(access_token)" -H "X-Goog-User-Project: $GCP_PROJECT" 2>/dev/null
}

firebase_cli() {
  if command -v pnpm >/dev/null 2>&1 && [ -d "$REPO_ROOT/node_modules/firebase-tools" ]; then
    (cd "$REPO_ROOT" && pnpm exec firebase "$@")
  elif command -v firebase >/dev/null 2>&1; then
    firebase "$@"
  else
    return 127
  fi
}
have_firebase_cli() {
  [ "$DRY_RUN" = 1 ] && return 0
  { command -v firebase >/dev/null 2>&1 || [ -d "$REPO_ROOT/node_modules/firebase-tools" ]; }
}

# ---------- preflight ----------
step "Preflight"
if [ "$DRY_RUN" = 1 ]; then
  note "DRY RUN: commands are printed, not executed. Existence checks are skipped."
else
  command -v gcloud >/dev/null || { echo "gcloud is not installed" >&2; exit 1; }
  command -v curl >/dev/null || { echo "curl is not installed" >&2; exit 1; }
  [ -n "$(gcloud auth list --filter=status:ACTIVE --format='value(account)')" ] \
    || { echo "No active gcloud account. Run: gcloud auth login" >&2; exit 1; }
  gcloud projects describe "$GCP_PROJECT" >/dev/null \
    || { echo "Project $GCP_PROJECT not found or not accessible" >&2; exit 1; }
fi
note "project=$GCP_PROJECT region=$REGION site=$SITE_URL"

# ---------- 1. APIs ----------
step "1. Enable APIs (idempotent)"
# Service Usage API limits each batch to 20 services.
run gcloud services enable --project="$GCP_PROJECT" \
  cloudresourcemanager.googleapis.com serviceusage.googleapis.com cloudbilling.googleapis.com \
  firebase.googleapis.com firebaseapphosting.googleapis.com run.googleapis.com \
  cloudbuild.googleapis.com artifactregistry.googleapis.com developerconnect.googleapis.com \
  firestore.googleapis.com storage.googleapis.com firebasestorage.googleapis.com firebaserules.googleapis.com \
  identitytoolkit.googleapis.com secretmanager.googleapis.com
run gcloud services enable --project="$GCP_PROJECT" \
  cloudtasks.googleapis.com cloudscheduler.googleapis.com \
  aiplatform.googleapis.com recaptchaenterprise.googleapis.com firebaseappcheck.googleapis.com \
  fcm.googleapis.com gmail.googleapis.com \
  logging.googleapis.com monitoring.googleapis.com clouderrorreporting.googleapis.com \
  billingbudgets.googleapis.com iam.googleapis.com iamcredentials.googleapis.com

# ---------- 2. Firebase on the project ----------
step "2. Add Firebase to the project (CHECK: REST endpoint)"
FB_URL="https://firebase.googleapis.com/v1beta1/projects/${GCP_PROJECT}"
if api_get "$FB_URL" >/dev/null; then
  note "Firebase already enabled"
else
  # Long-running operation; addFirebase is a no-op if Firebase is already there.
  run curl -fsS -X POST "${FB_URL}:addFirebase" \
    -H "Authorization: Bearer $(access_token)" -H "X-Goog-User-Project: $GCP_PROJECT" \
    -H "Content-Type: application/json" -d '{}'
  [ "$DRY_RUN" = 1 ] || { echo; note "waiting for Firebase to finish provisioning"; sleep 20; }
fi
note "The Blaze plan comes from the billing account linked to the project (docs/10.2)."

# Web app: its public config goes into the NEXT_PUBLIC_FIREBASE_* values.
WEB_APP_NAME="tamara-web"
if have_firebase_cli; then
  apps_out=""
  [ "$DRY_RUN" = 1 ] || apps_out="$(firebase_cli apps:list WEB --project "$GCP_PROJECT" 2>/dev/null || true)"
  if grep -q "$WEB_APP_NAME" <<<"$apps_out"; then
    note "Firebase web app exists"
  else
    run firebase_cli apps:create WEB "$WEB_APP_NAME" --project "$GCP_PROJECT"
  fi
else
  note "firebase CLI not found: create the web app '$WEB_APP_NAME' in the Firebase console (see checklist)"
fi

# ---------- 3. Firestore ----------
step "3. Firestore in $REGION: (default) and $PREVIEW_DB, PITR and daily backup"
ensure_database() {
  local db="$1" retention="$2"
  if exists "${G[@]}" firestore databases describe --database="$db"; then
    note "database $db exists"
  else
    # CHECK: --enable-pitr on `databases create`; some gcloud versions need `--delete-protection` flags too.
    run "${G[@]}" firestore databases create --database="$db" --location="$REGION" \
      --type=firestore-native --enable-pitr --delete-protection
  fi
  if nonempty "${G[@]}" firestore backups schedules list --database="$db" --format='value(name)'; then
    note "backup schedule for $db exists"
  else
    # CHECK: `backups schedules create` flags (--recurrence=daily --retention=7d).
    run "${G[@]}" firestore backups schedules create --database="$db" --recurrence=daily --retention="$retention"
  fi
  # TTL for rate-limit counters. CHECK: the field name must match the code that writes rateLimits.
  run "${G[@]}" firestore fields ttls update expiresAt --collection-group=rateLimits --enable-ttl --database="$db" --async
}
ensure_database "(default)" 7d
ensure_database "$PREVIEW_DB" 7d

# ---------- 4. Cloud Storage ----------
step "4. Cloud Storage buckets: $MEDIA_BUCKET (public), $UPLOADS_BUCKET (Firebase default bucket, private uploads)"
cat >"$TMP/lifecycle-media.json" <<'JSON'
{ "rule": [
  { "action": { "type": "Delete" }, "condition": { "daysSinceNoncurrentTime": 30, "isLive": false } }
] }
JSON
cat >"$TMP/lifecycle-uploads.json" <<'JSON'
{ "rule": [
  { "action": { "type": "Delete" }, "condition": { "age": 30, "isLive": true, "matchesPrefix": ["uploads/"] } },
  { "action": { "type": "Delete" }, "condition": { "daysSinceNoncurrentTime": 7, "isLive": false } }
] }
JSON
cat >"$TMP/cors-uploads.json" <<JSON
[ { "origin": ["${SITE_URL}", "http://localhost:3000"],
    "method": ["GET", "PUT", "POST", "HEAD"],
    "responseHeader": ["Content-Type", "x-goog-resumable"],
    "maxAgeSeconds": 3600 } ]
JSON

ensure_bucket() {
  local bucket="$1" lifecycle="$2"
  if exists "${G[@]}" storage buckets describe "gs://$bucket"; then
    note "bucket $bucket exists"
  else
    run "${G[@]}" storage buckets create "gs://$bucket" --location="$REGION" \
      --uniform-bucket-level-access --default-storage-class=STANDARD
  fi
  # Declarative, so safe to repeat. CHECK: --soft-delete-duration needs a recent gcloud (7d is the default).
  run "${G[@]}" storage buckets update "gs://$bucket" --versioning --lifecycle-file="$lifecycle"
}
ensure_bucket "$MEDIA_BUCKET" "$TMP/lifecycle-media.json"

# The default bucket is created through Firebase (it is then linked to Firebase Storage and its rules), not with
# `gcloud storage buckets create`. CHECK: the v1alpha defaultBucket endpoint and body.
if exists "${G[@]}" storage buckets describe "gs://$UPLOADS_BUCKET"; then
  note "bucket $UPLOADS_BUCKET exists"
else
  api POST "https://firebasestorage.googleapis.com/v1alpha/projects/${GCP_PROJECT}/defaultBucket" \
    "{\"location\": \"$REGION\", \"storageClass\": \"STANDARD\"}"
fi
run "${G[@]}" storage buckets update "gs://$UPLOADS_BUCKET" --uniform-bucket-level-access --versioning --lifecycle-file="$TMP/lifecycle-uploads.json"

# media: public read. Long cache is set per object (Cache-Control) by the image pipeline.
# Note: Workspace orgs with Domain Restricted Sharing (iam.allowedPolicyMemberDomains) block allUsers until
# an org admin overrides it for this project; warn and continue so the remaining resources are still created.
run "${G[@]}" storage buckets add-iam-policy-binding "gs://$MEDIA_BUCKET" \
  --member=allUsers --role=roles/storage.objectViewer \
  || note "WARNING: Could not grant allUsers on gs://$MEDIA_BUCKET (likely org policy iam.allowedPolicyMemberDomains). Resolve in IAM > Organization Policies and re-run."
# uploads: never public. The browser reaches it only through the Firebase Storage API and storage.rules.
run "${G[@]}" storage buckets update "gs://$UPLOADS_BUCKET" --public-access-prevention --cors-file="$TMP/cors-uploads.json"

# ---------- 5. Service accounts ----------
step "5. Service accounts with minimal roles"
ensure_sa() {
  local name="$1" display="$2" email="${1}@${GCP_PROJECT}.iam.gserviceaccount.com"
  if exists "${G[@]}" iam service-accounts describe "$email"; then
    note "service account $email exists"
  else
    run "${G[@]}" iam service-accounts create "$name" --display-name="$display"
  fi
}
ensure_sa "$APP_SA_NAME" "Tamara app (App Hosting runtime)"
ensure_sa "$TASKS_SA_NAME" "Tamara tasks (OIDC caller for /api/tasks/*)"

bind_project() { # member role   (add-iam-policy-binding is idempotent)
  run "${G[@]}" projects add-iam-policy-binding "$GCP_PROJECT" --member="serviceAccount:$1" --role="$2" \
    --condition=None --quiet
}
# App runtime: Firestore, Auth admin (custom claims, session cookies), enqueue tasks, Vertex AI, FCM, logs.
for role in roles/datastore.user roles/firebaseauth.admin roles/cloudtasks.enqueuer roles/aiplatform.user \
            roles/firebasecloudmessaging.admin roles/logging.logWriter roles/errorreporting.writer \
            roles/monitoring.metricWriter; do
  bind_project "$APP_SA" "$role"
done
# Tasks identity: no project roles. It only signs OIDC tokens; the route checks audience and e-mail.
# The app may attach it to Cloud Tasks (OIDC) and may sign URLs as itself (signBlob).
run "${G[@]}" iam service-accounts add-iam-policy-binding "$TASKS_SA" \
  --member="serviceAccount:$APP_SA" --role=roles/iam.serviceAccountUser
# Token Creator on itself also lets the app sign its keyless Gmail delegation JWT (IAM Credentials signJwt,
# GMAIL_DWD_SERVICE_ACCOUNT in apphosting.yaml); no service-account key is needed. Idempotent.
run "${G[@]}" iam service-accounts add-iam-policy-binding "$APP_SA" \
  --member="serviceAccount:$APP_SA" --role=roles/iam.serviceAccountTokenCreator
# Bucket access for the app, scoped to the two buckets.
for b in "$MEDIA_BUCKET" "$UPLOADS_BUCKET"; do
  run "${G[@]}" storage buckets add-iam-policy-binding "gs://$b" --member="serviceAccount:$APP_SA" --role=roles/storage.objectAdmin
done

# ---------- 6. Cloud Tasks queue ----------
step "6. Cloud Tasks queue (in $TASKS_REGION)"
if exists "${G[@]}" tasks queues describe "$QUEUE_NAME" --location="$TASKS_REGION"; then
  note "queue $QUEUE_NAME exists"
else
  run "${G[@]}" tasks queues create "$QUEUE_NAME" --location="$TASKS_REGION" \
    --max-dispatches-per-second=5 --max-concurrent-dispatches=5 \
    --max-attempts=5 --min-backoff=10s --max-backoff=600s
fi

# ---------- 7. Secret Manager placeholders ----------
step "7. Secret Manager placeholders (no real values here; see the checklist)"
SECRETS=(printful-api-key printful-webhook-secret recaptcha-secret-key admin-emails support-emails \
         firebase-web-api-key firebase-web-app-id rate-limit-salt)
ensure_secret() {
  local name="$1" initial="${2:-}"
  if exists "${G[@]}" secrets describe "$name"; then
    note "secret $name exists"
  else
    run "${G[@]}" secrets create "$name" --replication-policy=user-managed --locations="$REGION"
  fi
  if nonempty "${G[@]}" secrets versions list "$name" --limit=1 --format='value(name)'; then
    note "secret $name already has a version"
  elif [ "$DRY_RUN" = 1 ]; then
    printf '+ printf %%s <initial value> | gcloud secrets versions add %s --data-file=-\n' "$name"
  else
    printf '%s' "${initial:-REPLACE_ME}" | "${G[@]}" secrets versions add "$name" --data-file=-
  fi
  run "${G[@]}" secrets add-iam-policy-binding "$name" --member="serviceAccount:$APP_SA" --role=roles/secretmanager.secretAccessor
}
for s in "${SECRETS[@]}"; do
  case "$s" in
    admin-emails)   ensure_secret "$s" "${ADMIN_EMAILS:-}" ;;     # ADMIN_EMAILS=a@x.com ./setup.sh seeds it
    support-emails) ensure_secret "$s" "${SUPPORT_EMAILS:-}" ;;
    # A random value straight away: the inquiry endpoint refuses requests in production without one.
    rate-limit-salt) ensure_secret "$s" "$(head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n')" ;;
    *)              ensure_secret "$s" ;;
  esac
done
note "Placeholders contain the text REPLACE_ME (empty list for e-mails). Replace with: gcloud secrets versions add NAME --data-file=-"

# ---------- 8. Cloud Scheduler ----------
step "8. Cloud Scheduler jobs (OIDC as $TASKS_SA, audience $SITE_URL)"
ensure_job() {
  local name="$1" schedule="$2" path="$3" desc="$4"
  local common=(--location="$REGION" --schedule="$schedule" --time-zone="$SCHEDULER_TZ"
    --uri="${SITE_URL}${path}" --http-method=POST --attempt-deadline=180s
    --oidc-service-account-email="$TASKS_SA" --oidc-token-audience="$SITE_URL" --description="$desc")
  if exists "${G[@]}" scheduler jobs describe "$name" --location="$REGION"; then
    run "${G[@]}" scheduler jobs update http "$name" "${common[@]}"
  else
    run "${G[@]}" scheduler jobs create http "$name" "${common[@]}"
    # Paused until the domain and App Hosting backend are live; resumed in the checklist.
    run "${G[@]}" scheduler jobs pause "$name" --location="$REGION"
  fi
}
ensure_job tamara-reminders "*/15 * * * *" /api/tasks/reminders "Inquiry and order reminders"
ensure_job tamara-digest    "0 7 * * *"    /api/tasks/digest    "Morning digest for Tamara"
ensure_job tamara-nightly   "0 3 * * *"    /api/tasks/nightly   "Calendar collections and data retention"

# ---------- 9. reCAPTCHA Enterprise key ----------
step "9. reCAPTCHA Enterprise site key (CHECK: flags)"
if nonempty "${G[@]}" recaptcha keys list --filter="displayName=tamara-web" --format='value(name)'; then
  note "reCAPTCHA key exists"
else
  run "${G[@]}" recaptcha keys create --display-name=tamara-web --web --integration-type=score \
    --domains="$SITE_HOST,localhost"
fi

# ---------- 10. Monitoring ----------
step "10. Monitoring: uptime check, e-mail channel, alert policy (REST, CHECK: request bodies)"
MON="https://monitoring.googleapis.com/v3/projects/${GCP_PROJECT}"
UPTIME_NAME="tamara-health"
uptime_out="$(api_get "$MON/uptimeCheckConfigs" || true)"
if grep -q "\"displayName\": \"$UPTIME_NAME\"" <<<"$uptime_out"; then
  note "uptime check exists"
else
  api POST "$MON/uptimeCheckConfigs" "$(cat <<JSON
{ "displayName": "$UPTIME_NAME",
  "monitoredResource": { "type": "uptime_url", "labels": { "project_id": "$GCP_PROJECT", "host": "$SITE_HOST" } },
  "httpCheck": { "path": "/api/health", "port": 443, "useSsl": true, "validateSsl": true, "requestMethod": "GET" },
  "period": "300s", "timeout": "10s" }
JSON
)"
fi

CHANNEL_NAME=""
if [ "$DRY_RUN" != 1 ]; then
  channels_out="$(api_get "$MON/notificationChannels" || true)"
  CHANNEL_NAME="$(printf '%s' "$channels_out" | tr -d '\n' | grep -o "\"name\": \"[^\"]*\",[^}]*\"email_address\": \"$ALERT_EMAIL\"" | head -n1 | sed 's/"name": "\([^"]*\)".*/\1/' || true)"
fi
if [ -n "$CHANNEL_NAME" ]; then
  note "notification channel exists: $CHANNEL_NAME"
else
  channel_body="{\"type\":\"email\",\"displayName\":\"Tamara alerts\",\"labels\":{\"email_address\":\"$ALERT_EMAIL\"}}"
  if [ "$DRY_RUN" = 1 ]; then
    api POST "$MON/notificationChannels" "$channel_body"
  else
    CHANNEL_RESPONSE="$(api POST "$MON/notificationChannels" "$channel_body")"
    CHANNEL_NAME="$(printf '%s' "$CHANNEL_RESPONSE" | tr -d '\n' | sed -n 's/.*"name": *"\(projects\/[^"]*\)".*/\1/p' | head -n1)"
  fi
fi

policies_out="$(api_get "$MON/alertPolicies" || true)"
if grep -q '"displayName": "tamara site down"' <<<"$policies_out"; then
  note "alert policy exists"
else
  api POST "$MON/alertPolicies" "$(cat <<JSON
{ "displayName": "tamara site down",
  "combiner": "OR",
  "conditions": [ { "displayName": "Uptime check failing",
    "conditionThreshold": {
      "filter": "metric.type=\"monitoring.googleapis.com/uptime_check/check_passed\" AND resource.type=\"uptime_url\"",
      "aggregations": [ { "alignmentPeriod": "1200s", "perSeriesAligner": "ALIGN_NEXT_OLDER",
                          "crossSeriesReducer": "REDUCE_COUNT_FALSE", "groupByFields": ["resource.label.*"] } ],
      "comparison": "COMPARISON_GT", "thresholdValue": 1, "duration": "600s" } } ],
  "notificationChannels": [ "${CHANNEL_NAME:-CHANNEL_NAME_FROM_PREVIOUS_STEP}" ] }
JSON
)"
fi

# ---------- 11. Budget alert ----------
step "11. Budget alert at $BUDGET_AMOUNT (CHECK: flags)"
BILLING_ACCOUNT=""
if [ "$DRY_RUN" = 1 ]; then
  BILLING_ACCOUNT="BILLING_ACCOUNT_ID"
else
  BILLING_ACCOUNT="$(gcloud billing projects describe "$GCP_PROJECT" --format='value(billingAccountName)' | sed 's|billingAccounts/||')"
fi
if [ -z "$BILLING_ACCOUNT" ]; then
  note "SKIPPED: the project has no linked billing account (docs/10.2 step 2)."
elif nonempty gcloud billing budgets list --billing-project="$GCP_PROJECT" --billing-account="$BILLING_ACCOUNT" --filter="displayName=${GCP_PROJECT}-monthly" --format='value(name)'; then
  note "budget exists"
else
  budget_args=(--billing-project="$GCP_PROJECT" --billing-account="$BILLING_ACCOUNT" --display-name="${GCP_PROJECT}-monthly"
    --budget-amount="$BUDGET_AMOUNT" --filter-projects="projects/${GCP_PROJECT}"
    --threshold-rule=percent=0.5 --threshold-rule=percent=0.9 --threshold-rule=percent=1.0)
  [ -n "$CHANNEL_NAME" ] && budget_args+=(--notifications-rule-monitoring-notification-channels="$CHANNEL_NAME")
  run gcloud billing budgets create "${budget_args[@]}"
fi

# ---------- 12. Security rules and indexes from the repo ----------
step "12. Deploy Firestore rules and indexes, Storage rules (CHECK: multi-database firebase config)"
if have_firebase_cli; then
  # firebase.json in the repo targets one database; deploy to both through a throw-away config.
  DEPLOY_CFG="$REPO_ROOT/.firebase-deploy.tmp.json"
  cat >"$DEPLOY_CFG" <<JSON
{ "firestore": [
    { "database": "(default)", "rules": "firestore.rules", "indexes": "firestore.indexes.json" },
    { "database": "$PREVIEW_DB", "rules": "firestore.rules", "indexes": "firestore.indexes.json" } ],
  "storage": [ { "bucket": "$UPLOADS_BUCKET", "rules": "storage.rules" } ] }
JSON
  if [ "$DRY_RUN" = 1 ]; then
    echo "+ firebase deploy --project $GCP_PROJECT --config .firebase-deploy.tmp.json --only firestore,storage"
    rm -f "$DEPLOY_CFG"
  else
    (cd "$REPO_ROOT" && firebase_cli deploy --project "$GCP_PROJECT" --config .firebase-deploy.tmp.json --only firestore,storage) \
      || note "Rules deploy failed: run it by hand (checklist item)."
    rm -f "$DEPLOY_CFG"
  fi
else
  note "firebase CLI not found: run 'pnpm exec firebase deploy --only firestore,storage' later (checklist)"
fi

# ---------- manual checklist ----------
cat <<EOF

================================================================================
 Done. These steps need a person in a browser, so the script does not attempt them:
================================================================================
 1. Connect GitHub to App Hosting (Firebase console > App Hosting > Get started, or
    'firebase apphosting:backends:create'). Region $REGION. Create two backends:
      - production: repo danielhanoka-ui/tamara-studio, live branch main, service account $APP_SA
      - preview:    same repo, live branch develop, service account $APP_SA
    The preview backend needs NEXT_PUBLIC_FIRESTORE_DATABASE_ID=$PREVIEW_DB (apphosting.preview.yaml override).
 2. Let App Hosting read the secrets at build time:
      for s in ${SECRETS[*]}; do firebase apphosting:secrets:grantaccess \$s --backend BACKEND_ID; done
 3. Connect the custom domain $SITE_HOST in App Hosting and add the DNS records it shows at the registrar.
    Keep the Workspace MX records unchanged.
 4. Firebase console > Authentication > Sign-in method: enable Google. Settings > Authorized domains: add
    $SITE_HOST and the hosted.app address of both backends.
    Then Google Cloud console > APIs & Services > Credentials > the OAuth client "Web client (auto created by
    Google Service)" > Authorised redirect URIs: add https://$SITE_HOST/__/auth/handler and
    https://<preview hosted.app address>/__/auth/handler. The admin's authDomain is the site's own domain
    (apphosting.yaml) and the site forwards /__/auth/* to ${GCP_PROJECT}.firebaseapp.com; without these URIs
    Google refuses the sign-in.
    The first 'firebase deploy --only storage' asks to let Storage rules read Firestore (they check staff/{uid}
    in the (default) database): accept it.
 5. Put the real values into Secret Manager (printful-*, recaptcha-secret-key; admin-emails and
    support-emails if not seeded; firebase-web-api-key and firebase-web-app-id from
    'firebase apps:sdkconfig WEB' or Project settings > Your apps).
 6. App Check: register the web app with reCAPTCHA Enterprise (site key: gcloud recaptcha keys list).
 7. Vertex AI daily cap: Console > IAM & Admin > Quotas, lower the Vertex AI request quota.
 8. Gmail sending: Workspace Admin Console > Security > API controls > Domain-wide delegation, add the
    client ID of $APP_SA with the scope https://www.googleapis.com/auth/gmail.send only.
    The client ID is the account's unique ID:
      gcloud iam service-accounts describe $APP_SA --project=$GCP_PROJECT --format='value(oauth2ClientId)'
    Keyless: the app signs the delegation JWT as itself (Token Creator binding, step 5), selected by
    GMAIL_DWD_SERVICE_ACCOUNT=$APP_SA in apphosting.yaml. No key to create or store.
 9. When the site answers at $SITE_URL: resume the three Scheduler jobs
      for j in tamara-reminders tamara-digest tamara-nightly; do gcloud scheduler jobs resume \$j --location=$REGION --project=$GCP_PROJECT; done
10. Create the Cloud Build trigger for pull requests (infra/README.md), then delete the setup key (docs/10.4).
 *  Admin Web Push: Firebase console > Project settings > Cloud Messaging > Web Push certificates > Generate key
    pair. Put the public key in apphosting.yaml as NEXT_PUBLIC_FIREBASE_VAPID_KEY (BUILD and RUNTIME), roll out,
    then on the owner's phone: Admin > עוד > הגדרות > "הפעלת התראות בטלפון הזה" and "שליחת התראת בדיקה"
    (iPhone: add the site to the home screen first, iOS 16.4+). The browser registers tokens through the FCM
    Registration API: gcloud services enable fcmregistrations.googleapis.com --project=$GCP_PROJECT, and allow it
    (with Firebase Installations) on the browser API key if that key has API restrictions.
EOF
