/** Pure path rules of the image pipeline. */

export const UPLOADS_PREFIX = "uploads/";

const SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const MAX_LENGTH = 200;

export class InvalidUploadPath extends Error {}

/**
 * Turns the object name of an upload (`uploads/products/abc/9f2c.jpg`) into the media `path` that is stored on
 * the product (`products/abc/9f2c`): the prefix and the file extension are dropped. Throws `InvalidUploadPath`
 * for anything outside `uploads/`, for traversal segments and for unusual characters.
 */
export function mediaPathFromUpload(uploadPath: string): string {
  if (typeof uploadPath !== "string" || uploadPath.length > MAX_LENGTH || !uploadPath.startsWith(UPLOADS_PREFIX)) {
    throw new InvalidUploadPath("path must be under uploads/");
  }
  const segments = uploadPath.slice(UPLOADS_PREFIX.length).split("/");
  if (segments.some((s) => !SEGMENT.test(s) || s.includes(".."))) {
    throw new InvalidUploadPath("invalid path segment");
  }
  const last = segments[segments.length - 1]!;
  const stem = last.replace(/\.[A-Za-z0-9]{1,5}$/, "");
  if (!stem) throw new InvalidUploadPath("empty file name");
  return [...segments.slice(0, -1), stem].join("/");
}
