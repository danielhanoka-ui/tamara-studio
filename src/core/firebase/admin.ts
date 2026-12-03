import "server-only";
import { getApps, initializeApp, applicationDefault, type App } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { DEFAULT_DATABASE_ID, firestoreDatabaseId } from "@/core/firebase/config";

/**
 * Server-side Firebase. Against the emulators (FIRESTORE_EMULATOR_HOST set) no credentials are needed;
 * on App Hosting the runtime service account is picked up automatically.
 */
function app(): App {
  const existing = getApps()[0];
  if (existing) return existing;
  const emulated = Boolean(process.env.FIRESTORE_EMULATOR_HOST);
  const projectId = process.env.GCLOUD_PROJECT ?? process.env.GOOGLE_CLOUD_PROJECT
    ?? process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? (emulated ? "demo-tamara" : undefined);
  return initializeApp(emulated ? { projectId } : { projectId, credential: applicationDefault() });
}

const cached = new Map<string, Firestore>();

/** A Firestore database of this project by id. Most code wants `db()`. */
export function dbById(databaseId: string): Firestore {
  const hit = cached.get(databaseId);
  if (hit) return hit;
  const fs = getFirestore(app(), databaseId);
  try {
    fs.settings({ ignoreUndefinedProperties: true });
  } catch {
    // settings() throws if Firestore was already used in this process; the default is then in effect.
  }
  cached.set(databaseId, fs);
  return fs;
}

/** The database this deployment uses (src/core/firebase/config.ts, same id as the admin's browser SDK). */
export function db(): Firestore {
  return dbById(firestoreDatabaseId());
}

/**
 * Every database a staff record must exist in: this deployment's own (read by its Firestore rules) and
 * `(default)`, because Storage rules can only look up documents in the default database.
 */
export function staffDatabaseIds(): string[] {
  return [...new Set([firestoreDatabaseId(), DEFAULT_DATABASE_ID])];
}

export { app as adminApp };
