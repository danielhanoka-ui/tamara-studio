import "server-only";
import { getStorage } from "firebase-admin/storage";
import { adminApp } from "@/core/firebase/admin";
import type { MediaStorage } from "./task";

/**
 * Bucket names come from the environment; the emulator accepts any name. Uploads go to the project's Firebase
 * default bucket, the one the admin's client SDK writes to and `storage.rules` protects, so its name is the
 * client's NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET (README.md, "Buckets"). Media is a separate public bucket.
 */
export function bucketNames() {
  const project = process.env.GCLOUD_PROJECT ?? process.env.GOOGLE_CLOUD_PROJECT ?? "demo-tamara";
  return {
    uploads: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || `${project}.firebasestorage.app`,
    media: process.env.MEDIA_BUCKET || `${project}-media`,
  };
}

/** Firebase Admin Storage. Against the emulator (FIREBASE_STORAGE_EMULATOR_HOST) no credentials are needed. */
export function firebaseMediaStorage(): MediaStorage {
  const names = bucketNames();
  const storage = getStorage(adminApp());
  const uploads = storage.bucket(names.uploads);
  const media = storage.bucket(names.media);
  return {
    async uploadSize(name) {
      const file = uploads.file(name);
      const [exists] = await file.exists();
      if (!exists) return null;
      const [meta] = await file.getMetadata();
      return Number(meta.size ?? 0);
    },
    async readUpload(name) {
      const [data] = await uploads.file(name).download();
      return data;
    },
    async writeMedia(name, data, contentType, cacheControl) {
      await media.file(name).save(data, { resumable: false, metadata: { contentType, cacheControl } });
    },
  };
}
