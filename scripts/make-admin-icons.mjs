// Renders the placeholder admin app icons (public/admin/icons/*.png) from icon.svg. Run: node scripts/make-admin-icons.mjs
import sharp from "sharp";

const dir = new URL("../public/admin/icons/", import.meta.url).pathname;
const sizes = [
  ["icon-192.png", 192, 0],
  ["icon-512.png", 512, 0],
  ["maskable-512.png", 512, 72], // safe zone for Android's round and squircle masks
  ["apple-touch-icon.png", 180, 0],
];
for (const [name, size, pad] of sizes) {
  const inner = size - pad * 2;
  const art = await sharp(`${dir}icon.svg`).resize(inner, inner).png().toBuffer();
  await sharp({ create: { width: size, height: size, channels: 4, background: "#fbf7f1" } })
    .composite([{ input: art, top: pad, left: pad }])
    .png()
    .toFile(`${dir}${name}`);
}
