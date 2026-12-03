/**
 * NOTIFICATIONS HOOK (automation A1, docs/05 section 5.4; task T209).
 *
 * Built now, in the app: a live badge on the "פניות" tab and the list of new inquiries on the Today screen,
 * both straight from the Firestore listener in data/live.tsx, plus the channel settings
 * (`settings.notifications`: push, email, quiet hours).
 *
 * Not built, on purpose: delivery to the phone (Firebase Cloud Messaging) and e-mail. Both need the cloud
 * project and a server-side trigger on new `inquiries` documents that reads `settings.notifications`,
 * respects quiet hours and Shabbat mode, and sends. Nothing here pretends to send. When that task lands:
 *   1. register the FCM token from the admin (service worker at /admin/sw.js gets a `push` handler);
 *   2. store it per staff user;
 *   3. flip `available` below to true (or derive it from the stored token), so the settings text changes.
 */
export const notificationDelivery = { available: false } as const;
