/** Unguessable tokens for customer-facing links (docs/06 section 6.7: at least 128 random bits). */

const BYTES = 24; // 192 bits

function base64url(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** 32 URL-safe characters from 24 random bytes. */
export function newOrderToken(random: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))): string {
  return base64url(random(BYTES));
}

/** A random document id for admin-created documents (Firestore's own alphabet and length). */
export function newId(random: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let out = "";
  while (out.length < 20) {
    for (const b of random(24)) {
      if (b < 248 && out.length < 20) out += alphabet[b % 62];
    }
  }
  return out;
}
