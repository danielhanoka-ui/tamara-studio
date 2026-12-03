"use client";

import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { connectAuthEmulator, getAuth, type Auth } from "firebase/auth";
import {
  connectFirestoreEmulator,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from "firebase/firestore";
import { connectStorageEmulator, getStorage, type FirebaseStorage } from "firebase/storage";
import { firestoreDatabaseId } from "@/core/firebase/config";

/**
 * Browser-side Firebase, for the admin area only (public pages never touch Firestore from the browser).
 * Emulator-aware: set NEXT_PUBLIC_FIREBASE_*_EMULATOR_HOST ("host:port") to talk to the local emulators.
 * Initialised lazily so importing this module never throws when the config is absent.
 */
function config() {
  return {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
    storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  };
}

export function getClientApp(): FirebaseApp {
  return getApps().length ? getApp() : initializeApp(config());
}

function split(hostPort: string): [string, number] {
  const [host = "127.0.0.1", port] = hostPort.split(":");
  return [host, Number(port)];
}

let auth: Auth | undefined;
export function getClientAuth(): Auth {
  if (auth) return auth;
  auth = getAuth(getClientApp());
  const emu = process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST;
  if (emu) connectAuthEmulator(auth, `http://${emu}`, { disableWarnings: true });
  return auth;
}

let firestore: Firestore | undefined;
/**
 * Firestore with an offline cache on the device (IndexedDB, shared between tabs), so the admin keeps
 * working on a weak connection: reads come from the cache and writes queue until the network returns.
 * Falls back to the default memory cache where IndexedDB is unavailable (private mode, tests in Node).
 */
export function getClientFirestore(): Firestore {
  if (firestore) return firestore;
  const app = getClientApp();
  // The same database as the server (src/core/firebase/config.ts): the preview backend has its own.
  const databaseId = firestoreDatabaseId();
  try {
    firestore =
      typeof indexedDB === "undefined"
        ? initializeFirestore(app, { ignoreUndefinedProperties: true }, databaseId)
        : initializeFirestore(
            app,
            {
              ignoreUndefinedProperties: true,
              localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
            },
            databaseId,
          );
  } catch {
    // Already initialised (hot reload): reuse the existing instance.
    firestore = getFirestore(app, databaseId);
  }
  const emu = process.env.NEXT_PUBLIC_FIREBASE_FIRESTORE_EMULATOR_HOST;
  if (emu) {
    try {
      connectFirestoreEmulator(firestore, ...split(emu));
    } catch {
      // already connected (hot reload)
    }
  }
  return firestore;
}

let storage: FirebaseStorage | undefined;
export function getClientStorage(): FirebaseStorage {
  if (storage) return storage;
  storage = getStorage(getClientApp());
  const emu = process.env.NEXT_PUBLIC_FIREBASE_STORAGE_EMULATOR_HOST;
  if (emu) connectStorageEmulator(storage, ...split(emu));
  return storage;
}
