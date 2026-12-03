/** What the admin says when a photo cannot be used (docs/05: plain, actionable Hebrew). Pure; unit-tested. */

/** The fix in every unreadable-format case: choose a photo the pipeline can read. */
export const UNREADABLE_PHOTO_MESSAGE = "את סוג הקובץ הזה (למשל HEIC מהאייפון) אי אפשר להכין לאתר. כדאי לבחור את התמונה כ־JPEG או PNG.";

/**
 * Formats the browser may show but the server's image pipeline cannot decode. HEIC/HEIF is what iPhones save
 * by default; the pipeline's decoder reads AVIF but not HEVC-coded HEIC.
 */
export function isUnsupportedPhotoFile(file: { type: string; name: string }): boolean {
  return /^image\/hei[cf](-sequence)?$/i.test(file.type) || /\.hei[cf]$/i.test(file.name);
}

/** Pipeline codes (src/features/media/process.ts) that mean "this file is not a format I can use". */
const FORMAT_CODES = new Set(["not_an_image", "unsupported_format"]);

/** The toast for a failed processing step: the format message for a 422 about the file itself, else a retry. */
export function processingFailureMessage(status: number, code?: string): string {
  if (status === 422 && code && FORMAT_CODES.has(code)) return UNREADABLE_PHOTO_MESSAGE;
  if (status === 422 && code === "too_small") return "התמונה קטנה מדי לאתר. כדאי לבחור תמונה ברזולוציה גבוהה יותר.";
  if (status === 422 && (code === "too_large" || code === "too_many_pixels")) return "התמונה גדולה מדי. כדאי לבחור תמונה קטנה יותר (עד 15MB).";
  return "התמונה עלתה, אבל לא הצלחתי להכין אותה לאתר. אפשר לנסות שוב.";
}
