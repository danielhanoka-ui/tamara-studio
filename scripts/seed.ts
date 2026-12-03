/**
 * Loads sample data into the Firestore emulator. Refuses to run against a real project.
 * Every product is marked `sample: true` and uses placeholder images; none of it is real catalog content.
 */
import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { Category, Material, Product, Settings, collections } from "../src/core/schemas";
import { defaultMessageTemplates, defaultSettings } from "../src/core/defaults";
import { sampleCategories, sampleMaterials, sampleProducts } from "../src/core/sample-data";

if (!process.env.FIRESTORE_EMULATOR_HOST) {
  console.error("seed: FIRESTORE_EMULATOR_HOST is not set. This script only writes to the emulator.");
  process.exit(1);
}

initializeApp({ projectId: process.env.GCLOUD_PROJECT ?? "demo-tamara" });
const db = getFirestore();
const categories = sampleCategories;
const materials = sampleMaterials;
const products = sampleProducts;

async function main() {
  const batch = db.batch();
  for (const c of categories) batch.set(db.collection(collections.categories).doc(c.id), Category.parse(c));
  for (const m of materials) batch.set(db.collection(collections.materials).doc(m.id), Material.parse(m));
  for (const p of products) batch.set(db.collection(collections.products).doc(p.id), Product.parse(p));
  for (const t of defaultMessageTemplates) batch.set(db.collection(collections.messageTemplates).doc(t.key), t);
  batch.set(db.collection(collections.settings).doc("main"), Settings.parse(defaultSettings));
  await batch.commit();
  console.log(`seed: ${categories.length} categories, ${materials.length} materials, ${products.length} products`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
