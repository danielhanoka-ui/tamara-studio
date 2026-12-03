import { describe, expect, it } from "vitest";
import { isUnsupportedPhotoFile, processingFailureMessage, UNREADABLE_PHOTO_MESSAGE } from "./photoErrors";

describe("photo errors", () => {
  it("recognises HEIC and HEIF by type or by name", () => {
    expect(isUnsupportedPhotoFile({ type: "image/heic", name: "IMG_1.HEIC" })).toBe(true);
    expect(isUnsupportedPhotoFile({ type: "image/heif", name: "x" })).toBe(true);
    expect(isUnsupportedPhotoFile({ type: "", name: "IMG_2.heic" })).toBe(true);
    expect(isUnsupportedPhotoFile({ type: "image/jpeg", name: "IMG_3.jpg" })).toBe(false);
    expect(isUnsupportedPhotoFile({ type: "image/avif", name: "a.avif" })).toBe(false);
  });

  it("tells her to choose a JPEG or PNG when the pipeline cannot read the file, and offers a retry otherwise", () => {
    expect(UNREADABLE_PHOTO_MESSAGE).toMatch(/JPEG או PNG/);
    expect(processingFailureMessage(422, "unsupported_format")).toBe(UNREADABLE_PHOTO_MESSAGE);
    expect(processingFailureMessage(422, "not_an_image")).toBe(UNREADABLE_PHOTO_MESSAGE);
    expect(processingFailureMessage(422, "too_small")).toMatch(/קטנה מדי/);
    expect(processingFailureMessage(500)).toMatch(/אפשר לנסות שוב/);
    expect(processingFailureMessage(0)).toMatch(/אפשר לנסות שוב/);
    for (const m of [UNREADABLE_PHOTO_MESSAGE, processingFailureMessage(500)]) expect(m).not.toContain("!");
  });
});
