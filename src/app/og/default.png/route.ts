import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";

export const runtime = "nodejs";
// Rendered once at build time and served as a static file. No text is drawn: it is the backdrop only.
export const dynamic = "force-static";

/** Default share image (1200 x 630): the pour illustration on paper, with no text. Replace the file, not this route. */
export async function GET() {
  const art = await readFile(join(process.cwd(), "public", "print", "share-default.png"));
  const png = await sharp(art).resize(1200, 630, { fit: "cover" }).png({ compressionLevel: 9 }).toBuffer();
  return new Response(new Uint8Array(png), {
    headers: { "content-type": "image/png", "cache-control": "public, max-age=86400, s-maxage=86400" },
  });
}
