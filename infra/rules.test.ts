/**
 * Security-rules tests. They need the Firestore and Storage emulators, so they are excluded from the plain
 * `pnpm test` run and executed by `pnpm test:rules` (RULES_TEST=1 inside `firebase emulators:exec`).
 */
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { deleteDoc, doc, getDoc, setDoc, updateDoc, writeBatch } from "firebase/firestore";
import { deleteObject, getBytes, ref, uploadBytes } from "firebase/storage";

const adminCollections = [
  "products",
  "categories",
  "materials",
  "inquiries",
  "orders",
  "customers",
  "messageTemplates",
  "settings",
  "events",
];

let env: RulesTestEnvironment;

function hostPort(value: string | undefined, fallback: string) {
  const [host, port] = (value ?? fallback).split(":");
  return { host, port: Number(port) };
}

beforeAll(async () => {
  env = await initializeTestEnvironment({
    // The project the emulators run as: the Storage emulator looks up `firestore.exists()` documents there.
    projectId: "demo-tamara",
    firestore: {
      rules: readFileSync("firestore.rules", "utf8"),
      ...hostPort(process.env.FIRESTORE_EMULATOR_HOST, "127.0.0.1:8080"),
    },
    storage: {
      rules: readFileSync("storage.rules", "utf8"),
      ...hostPort(process.env.FIREBASE_STORAGE_EMULATOR_HOST, "127.0.0.1:9199"),
    },
  });
});

afterAll(async () => {
  await env?.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const fs = ctx.firestore();
    for (const c of [...adminCollections, "rateLimits", "unlisted"]) await setDoc(doc(fs, c, "seed"), { a: 1 });
    // What the server writes when it grants a session (src/core/auth/staff.ts). "r1" has the claim but no
    // staff document any more: removed from the allowlist while the old token is still valid.
    await setDoc(doc(fs, "staff", "o1"), { email: "owner@example.test", role: "owner", updatedAt: "2026-01-01T00:00:00.000Z" });
    await setDoc(doc(fs, "staff", "s1"), { email: "support@example.test", role: "support", updatedAt: "2026-01-01T00:00:00.000Z" });
  });
});

const clients = {
  anonymous: () => env.unauthenticatedContext(),
  "signed in, no role": () => env.authenticatedContext("u1", { email: "x@example.test" }),
  "signed in, unknown role": () => env.authenticatedContext("u1", { role: "guest" }),
  "owner claim without a staff document": () => env.authenticatedContext("r1", { role: "owner" }),
  "staff document without the claim": () => env.authenticatedContext("o1", { email: "owner@example.test" }),
  owner: () => env.authenticatedContext("o1", { role: "owner" }),
  support: () => env.authenticatedContext("s1", { role: "support" }),
};

const denied = ["anonymous", "signed in, no role", "signed in, unknown role", "owner claim without a staff document", "staff document without the claim"] as const;

describe("firestore", () => {
  for (const name of denied) {
    it(`${name}: denied on every collection`, async () => {
      const fs = clients[name]().firestore();
      for (const c of [...adminCollections, "rateLimits", "unlisted"]) {
        await assertFails(getDoc(doc(fs, c, "seed")));
        await assertFails(setDoc(doc(fs, c, "new"), { a: 2 }));
      }
    });
  }

  for (const name of ["owner", "support"] as const) {
    it(`${name}: can read and write the admin collections`, async () => {
      const fs = clients[name]().firestore();
      for (const c of adminCollections) {
        await assertSucceeds(getDoc(doc(fs, c, "seed")));
        await assertSucceeds(setDoc(doc(fs, c, "new"), { a: 2 }));
      }
    });

    it(`${name}: rateLimits and staff are denied`, async () => {
      const fs = clients[name]().firestore();
      await assertFails(getDoc(doc(fs, "rateLimits", "seed")));
      await assertFails(setDoc(doc(fs, "rateLimits", "new"), { a: 2 }));
      // Not even their own staff document: the server alone keeps it.
      await assertFails(getDoc(doc(fs, "staff", name === "owner" ? "o1" : "s1")));
      await assertFails(setDoc(doc(fs, "staff", "someone"), { email: "x@example.test", role: "owner" }));
    });

    it(`${name}: collections not listed stay closed`, async () => {
      const fs = clients[name]().firestore();
      await assertFails(getDoc(doc(fs, "unlisted", "seed")));
      await assertFails(setDoc(doc(fs, "unlisted", "new"), { a: 2 }));
    });
  }
});

describe("content: site copy is staff-only, for the four known pages", () => {
  beforeEach(async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "content", "about"), { story: "סיפור" });
    });
  });

  for (const name of denied) {
    it(`${name}: cannot read or write it`, async () => {
      const fs = clients[name]().firestore();
      await assertFails(getDoc(doc(fs, "content", "about")));
      await assertFails(setDoc(doc(fs, "content", "about"), { story: "אחר" }));
      await assertFails(setDoc(doc(fs, "content", "faq"), { items: [] }));
    });
  }

  for (const name of ["owner", "support"] as const) {
    it(`${name}: reads and writes the page documents, and nothing else under content`, async () => {
      const fs = clients[name]().firestore();
      await assertSucceeds(getDoc(doc(fs, "content", "about")));
      for (const page of ["home", "about", "faq", "care"]) await assertSucceeds(setDoc(doc(fs, "content", page), { updatedAt: "2026-12-01T00:00:00.000Z" }));
      await assertFails(setDoc(doc(fs, "content", "terms"), { text: "x" }));
      await assertFails(setDoc(doc(fs, "content", "about", "nested", "x"), { a: 1 }));
    });
  }
});

describe("orders: a conversion cannot replace an existing order", () => {
  const order = { token: "t".repeat(32), createdAt: "2026-01-01T00:00:00.000Z", stage: "awaiting_design_approval", agreedPrice: 300 };

  it("creates an order once, then allows edits that keep its token and creation time", async () => {
    const fs = clients.owner().firestore();
    await assertSucceeds(setDoc(doc(fs, "orders", "TM-AAAA-X"), order));
    await assertSucceeds(updateDoc(doc(fs, "orders", "TM-AAAA-X"), { agreedPrice: 320, stage: "awaiting_payment" }));
    await assertSucceeds(setDoc(doc(fs, "orders", "TM-AAAA-X"), { ...order, agreedPrice: 330 }));
  });

  it("refuses a second conversion: a whole new order under the same id", async () => {
    const owner = clients.owner().firestore();
    await assertSucceeds(setDoc(doc(owner, "orders", "TM-BBBB-X"), order));
    const again = { ...order, token: "u".repeat(32), createdAt: "2026-01-02T00:00:00.000Z" };
    await assertFails(setDoc(doc(clients.support().firestore(), "orders", "TM-BBBB-X"), again));
    await assertFails(updateDoc(doc(owner, "orders", "TM-BBBB-X"), { token: "v".repeat(32) }));
    // As a batch with the inquiry update, the whole batch is refused: the inquiry is not touched either.
    const b = writeBatch(owner);
    b.set(doc(owner, "inquiries", "seed"), { status: "won" });
    b.set(doc(owner, "orders", "TM-BBBB-X"), again);
    await assertFails(b.commit());
    await env.withSecurityRulesDisabled(async (ctx) => {
      expect((await getDoc(doc(ctx.firestore(), "inquiries", "seed"))).data()).toEqual({ a: 1 });
      expect((await getDoc(doc(ctx.firestore(), "orders", "TM-BBBB-X"))).data()?.token).toBe(order.token);
    });
  });
});

describe("deleting categories and products (the admin's catalog housekeeping)", () => {
  it("staff delete a category and strip it from its products in one batch, and delete a product with its log entry", async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "categories", "gifts"), { slug: "gifts", name: "מתנות", sort: 1 });
      await setDoc(doc(ctx.firestore(), "products", "p1"), { status: "hidden", categoryIds: ["gifts", "judaica"] });
    });
    for (const name of ["owner", "support"] as const) {
      const fs = clients[name]().firestore();
      const b = writeBatch(fs);
      b.delete(doc(fs, "categories", "gifts"));
      b.update(doc(fs, "products", "p1"), { categoryIds: ["judaica"] });
      b.set(doc(fs, "events", `e-${name}`), { entity: "category", action: "deleted" });
      await assertSucceeds(b.commit());
    }
    const owner = clients.owner().firestore();
    const b = writeBatch(owner);
    b.delete(doc(owner, "products", "p1"));
    b.set(doc(owner, "events", "e-product"), { entity: "product", action: "deleted" });
    await assertSucceeds(b.commit());
  });

  it("nobody else can delete either", async () => {
    for (const name of denied) {
      const fs = clients[name]().firestore();
      await assertFails(deleteDoc(doc(fs, "categories", "seed")));
      await assertFails(deleteDoc(doc(fs, "products", "seed")));
    }
  });
});

describe("storage", () => {
  const image = new Uint8Array(1024);
  const png = { contentType: "image/png" };

  // Storage checks the role claim only (see the note in storage.rules), so the claim without a staff
  // document is allowed here; that case is covered separately below.
  for (const name of denied.filter((n) => n !== "owner claim without a staff document")) {
    it(`${name}: denied`, async () => {
      const st = clients[name]().storage();
      await assertFails(uploadBytes(ref(st, "uploads/a.png"), image, png));
      await assertFails(uploadBytes(ref(st, "media/a.png"), image, png));
    });
  }

  it("the role claim alone is enough for uploads; removal relies on the cleared claim and revoked tokens", async () => {
    const st = clients["owner claim without a staff document"]().storage();
    await assertSucceeds(uploadBytes(ref(st, "uploads/claim-only.png"), image, png));
  });

  it("the public media bucket can be read by anyone and written by no client; uploads cannot be read anonymously", async () => {
    const MEDIA = "gs://demo-tamara-media";
    await env.withSecurityRulesDisabled(async (ctx) => {
      await uploadBytes(ref(ctx.storage(MEDIA), "products/p/x-320.webp"), image, { contentType: "image/webp" });
      await uploadBytes(ref(ctx.storage(), "uploads/products/p/x.png"), image, png);
    });
    const anon = clients.anonymous();
    await assertSucceeds(getBytes(ref(anon.storage(MEDIA), "products/p/x-320.webp")));
    await assertFails(uploadBytes(ref(anon.storage(MEDIA), "products/p/y-320.webp"), image, { contentType: "image/webp" }));
    await assertFails(uploadBytes(ref(clients.owner().storage(MEDIA), "products/p/y-320.webp"), image, { contentType: "image/webp" }));
    await assertFails(getBytes(ref(anon.storage(), "uploads/products/p/x.png")));
    await assertSucceeds(getBytes(ref(clients.owner().storage(), "uploads/products/p/x.png")));
  });

  for (const name of ["owner", "support"] as const) {
    it(`${name}: may upload images and mp4 under uploads/ only`, async () => {
      const st = clients[name]().storage();
      await assertSucceeds(uploadBytes(ref(st, `uploads/${name}.png`), image, png));
      await assertSucceeds(uploadBytes(ref(st, `uploads/${name}.mp4`), image, { contentType: "video/mp4" }));
      await assertFails(uploadBytes(ref(st, `elsewhere/${name}.png`), image, png));
      await assertFails(uploadBytes(ref(st, `media/${name}.png`), image, png));
      await assertSucceeds(deleteObject(ref(st, `uploads/${name}.png`)));
    });

    it(`${name}: wrong type or too large is refused`, async () => {
      const st = clients[name]().storage();
      await assertFails(uploadBytes(ref(st, "uploads/a.pdf"), image, { contentType: "application/pdf" }));
      await assertFails(uploadBytes(ref(st, "uploads/a.mov"), image, { contentType: "video/quicktime" }));
      await assertFails(uploadBytes(ref(st, "uploads/big.png"), new Uint8Array(15 * 1024 * 1024 + 1), png));
      await assertFails(
        uploadBytes(ref(st, "uploads/big.mp4"), new Uint8Array(60 * 1024 * 1024 + 1), { contentType: "video/mp4" }),
      );
      await assertSucceeds(uploadBytes(ref(st, "uploads/ok.png"), new Uint8Array(15 * 1024 * 1024), png));
    });
  }
});
