"""Turns the raw printed sheets into ink on transparency and exports the web sizes.

The sheet colour is estimated from the image border; each pixel is un-blended against it, so the ink sits on
the page's own paper with no rectangle. The deckled sheet edge and faint paper texture are removed.
Run: python3 process.py   (reads raw/*.png, writes ../../public/print/illustrations/<name>-<width>.webp)
"""
import glob, os
import numpy as np
from PIL import Image, ImageFilter

OUT = os.path.join(os.path.dirname(__file__), "..", "..", "public", "print", "illustrations")
WIDTHS = {"tall": (480, 800), "wide": (720, 1200), "square": (560, 900)}
os.makedirs(OUT, exist_ok=True)

for path in sorted(glob.glob(os.path.join(os.path.dirname(__file__), "raw", "*.png"))):
    name = os.path.splitext(os.path.basename(path))[0]
    rgb = np.asarray(Image.open(path).convert("RGB")).astype(np.float32) / 255.0
    h, w, _ = rgb.shape
    # Paper colour: the median of a ring just inside the sheet edge.
    m = int(min(h, w) * 0.06)
    ring = np.concatenate([rgb[m:2 * m].reshape(-1, 3), rgb[-2 * m:-m].reshape(-1, 3), rgb[:, m:2 * m].reshape(-1, 3), rgb[:, -2 * m:-m].reshape(-1, 3)])
    paper = np.median(ring, axis=0)
    # Un-blend: the smallest alpha that explains the pixel as ink over paper.
    alpha = np.clip(((paper - rgb) / np.maximum(paper, 1e-3)).max(axis=2), 0, 1)
    alpha = np.clip((alpha - 0.09) / (1 - 0.09), 0, 1)  # drop the paper's own texture
    # Remove the deckled sheet edge: nothing is kept in the outer margin, with a short fade.
    edge = int(min(h, w) * 0.035)
    yy, xx = np.mgrid[0:h, 0:w]
    dist = np.minimum.reduce([yy, xx, h - 1 - yy, w - 1 - xx]).astype(np.float32)
    alpha *= np.clip((dist - edge) / (edge * 0.6), 0, 1)
    a3 = np.maximum(alpha[..., None], 1e-3)
    ink = np.clip((rgb - (1 - a3) * paper) / a3, 0, 1)
    out = Image.fromarray((np.dstack([ink, alpha]) * 255).astype(np.uint8), "RGBA")
    # Trim to the ink, keeping a small even margin.
    box = out.getchannel("A").point(lambda v: 255 if v > 24 else 0).filter(ImageFilter.MaxFilter(5)).getbbox()
    pad = int(min(h, w) * 0.02)
    box = (max(box[0] - pad, 0), max(box[1] - pad, 0), min(box[2] + pad, w), min(box[3] + pad, h))
    out = out.crop(box)
    kind = "wide" if out.width > out.height * 1.15 else "tall" if out.height > out.width * 1.15 else "square"
    for width in WIDTHS[kind]:
        im = out.resize((width, round(out.height * width / out.width)), Image.LANCZOS)
        target = os.path.join(OUT, f"{name}-{width}.webp")
        im.save(target, "WEBP", quality=60, alpha_quality=80, method=6)
        print(f"{name}-{width}.webp {im.width}x{im.height} {os.path.getsize(target)//1024} KB")
