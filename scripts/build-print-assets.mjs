// Builds the code-made surface and ornament assets of the "block and print" restyle.
//
//   node scripts/build-print-assets.mjs      (or: pnpm build:print)
//
// Writes, from fixed random seeds (the output is byte-stable between runs):
//   public/print/paper-grain.webp   256x256 seamless paper fibres, transparent ground
//   public/print/ink-mottle.webp    384x384 seamless paper-coloured specks, transparent ground
//   public/print/edge-top.svg       1600x16 ragged mask strip, solid below the line (band side)
//   public/print/edge-bottom.svg    1600x16 ragged mask strip, solid above the line (band side)
//   public/print/{drop,pour,flake,pomegranate,divider-motif,marks-strip,seal,corner}.svg
//                                   single-path ornaments, fill="currentColor"
//   public/graphics/sample/product-1..8.svg   schematic sample-product placeholders (800x1000)
// See public/print/README.md for how each file is meant to be used.
// Hand-cut edges: outlines are subdivided, nudged sideways by seeded noise and smoothed (Catmull-Rom).
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const printDir = join(root, "public", "print");
const sampleDir = join(root, "public", "graphics", "sample");
mkdirSync(printDir, { recursive: true });
mkdirSync(sampleDir, { recursive: true });

const INK = "#391012";
const PAPER = "#FEF7F6";
const BLUSH = "#EBD2D1";
const BURGUNDY = "#571E32";
const ROSE = "#C88E90";

// ---------- seeded random ----------
function rng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.range = (lo, hi) => lo + (hi - lo) * next();
  next.gauss = () => (next() + next() + next() + next() - 2) * 1.2;
  return next;
}

const f = (n) => {
  const s = (Math.round(n * 10) / 10).toString();
  return s === "-0" ? "0" : s;
};

// ---------- hand-cut outlines ----------
// A point is [x, y] or [x, y, true] for a sharp corner (no smoothing, no nudging).
function nudge(points, r, amp, sub = 2) {
  const out = [];
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const p = points[i];
    const q = points[(i + 1) % n];
    out.push(p[2] ? p : [p[0] + r.gauss() * amp * 0.5, p[1] + r.gauss() * amp * 0.5]);
    const dx = q[0] - p[0];
    const dy = q[1] - p[1];
    const len = Math.hypot(dx, dy) || 1;
    for (let s = 1; s < sub; s++) {
      const t = s / sub;
      const d = r.gauss() * amp;
      out.push([p[0] + dx * t - (dy / len) * d, p[1] + dy * t + (dx / len) * d]);
    }
  }
  return out;
}

// Closed Catmull-Rom spline as cubic segments; corner points get zero-length handles.
function smooth(points, k = 1 / 6) {
  const n = points.length;
  let d = `M${f(points[0][0])} ${f(points[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    const c1 = p1[2] ? p1 : [p1[0] + (p2[0] - p0[0]) * k, p1[1] + (p2[1] - p0[1]) * k];
    const c2 = p2[2] ? p2 : [p2[0] - (p3[0] - p1[0]) * k, p2[1] - (p3[1] - p1[1]) * k];
    d += `C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d + "Z";
}

// Straight-edged closed polygon with nudged edges (knife cuts).
function facets(points, r, amp, sub = 2) {
  const pts = nudge(points, r, amp, sub);
  return "M" + pts.map((p) => `${f(p[0])} ${f(p[1])}`).join("L") + "Z";
}

const cut = (points, seed, amp = 0.7, sub = 2) => smooth(nudge(points, rng(seed), amp, sub));
const at = (pts, ox, oy, s = 1) => pts.map((p) => [ox + p[0] * s, oy + p[1] * s, p[2]]);

function ring(cx, cy, rad, n, seed, amp) {
  const r = rng(seed);
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rr = rad + r.gauss() * amp;
    pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
  }
  return smooth(pts);
}

function svgPath(viewBox, d, evenodd = false) {
  const [w, h] = viewBox;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><path fill="currentColor"${evenodd ? ' fill-rule="evenodd"' : ""} d="${d}"/></svg>\n`;
}

// ---------- ornaments ----------
// Resin drop: tip at the top, round belly. Points are on a 100 x 100 grid.
const DROP = (() => {
  const belly = [];
  for (let a = -36; a <= 216; a += 36) {
    const t = (a * Math.PI) / 180;
    belly.push([50 + Math.cos(t) * 29.5, 65 + Math.sin(t) * 28]);
  }
  return [[50, 5, true], [56, 20], [64.5, 35], ...belly, [35.5, 35], [44, 20]];
})();
const dropPath = (ox = 0, oy = 0, s = 1, seed = 11, amp = 0.4) => cut(at(DROP, ox, oy, s), seed, amp * s);

function pourPath() {
  // A winding ribbon of resin, thick at the pour end, thinning, ending in a bulb with a loose drop.
  const r = rng(21);
  const top = [];
  const bot = [];
  const steps = 22;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = 12 + t * 196;
    const cy = 22 + 10 * Math.sin(t * Math.PI * 2.6 + 0.5) * (1 - t * 0.25);
    const th = 5.6 + 3.6 * (1 - t) + 1.4 * Math.sin(t * Math.PI * 5) ** 2;
    top.push([x, cy - th / 2 + r.gauss() * 0.35]);
    bot.push([x, cy + th / 2 + r.gauss() * 0.35]);
  }
  const end = top[steps];
  const endB = bot[steps];
  const cyEnd = (end[1] + endB[1]) / 2;
  const startC = (top[0][1] + bot[0][1]) / 2;
  const pts = [
    [top[0][0] - 5, startC - 3.4],
    ...top,
    [end[0] + 7, cyEnd - 6.5],
    [end[0] + 13, cyEnd - 1],
    [end[0] + 11, cyEnd + 5.5],
    [endB[0] + 3, cyEnd + 4],
    ...bot.reverse(),
    [top[0][0] - 6, startC + 3.4],
  ];
  // A loose drop below the end, drawn as its own subpath.
  const drop = cut(
    [[0, -6, true], [3.2, -0.5], [4.2, 3.5], [0, 7], [-4.2, 3.5], [-3.2, -0.5]].map((p) => [p[0] + 228, p[1] + 38, p[2]]),
    22,
    0.3,
  );
  return smooth(pts) + drop;
}

function flakePath() {
  // Crinkled gold leaf: a torn polygon with straight cut edges and two crease slits.
  const r = rng(31);
  const n = 15;
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + r.range(-0.12, 0.12);
    const rad = r.range(33, 47) * (i % 5 === 2 ? 0.8 : 1);
    pts.push([50 + Math.cos(a) * rad * 1.08, 50 + Math.sin(a) * rad * 0.88, true]);
  }
  const outer = facets(pts, r, 1.3, 2);
  const slit1 = facets([[34, 40, true], [52, 49, true], [66, 47, true], [53, 52, true], [36, 43, true]], r, 0.3, 1);
  const slit2 = facets([[42, 66, true], [56, 60, true], [70, 66, true], [57, 64, true]], r, 0.3, 1);
  return outer + slit1 + slit2;
}

function pomegranatePath() {
  // Round fruit with a crown of five sepals; three curved slits suggest the ribs.
  const r = rng(41);
  const pts = [];
  const a0 = -1.0;
  const a1 = Math.PI * 2 - 2.14; // ends at the left shoulder
  const steps = 18;
  for (let i = 0; i <= steps; i++) {
    const a = a0 + ((a1 - a0) * i) / steps;
    pts.push([50 + Math.cos(a) * 36 + r.gauss() * 0.5, 60 + Math.sin(a) * 33 + r.gauss() * 0.5]);
  }
  const crown = [
    [35, 31, true],
    [32, 16, true],
    [41, 24, true],
    [44, 8, true],
    [50, 22, true],
    [56, 8, true],
    [59, 24, true],
    [68, 16, true],
    [65, 31, true],
  ];
  const outline = smooth([...pts, ...crown.map((p) => [p[0] + r.gauss() * 0.4, p[1] + r.gauss() * 0.4, true])]);
  const rib = (cx, bend, seed) => {
    const w = 2.6;
    return cut(
      [
        [cx, 42, true],
        [cx + bend, 58],
        [cx + bend * 0.7, 76],
        [cx, 88, true],
        [cx + bend * 0.7 + w, 75],
        [cx + bend + w, 58],
      ],
      seed,
      0.3,
      1,
    );
  };
  return outline + rib(33, -7, 42) + rib(49, 0, 43) + rib(65, 7, 44);
}

function marksStrip() {
  // Period 48: a drop (point up) and a four-point flake mark alternately; 10 periods = 480.
  const r = rng(61);
  let d = "";
  for (let i = 0; i < 10; i++) {
    const cx = 24 + i * 48;
    if (i % 2 === 0) {
      const pts = [[0, -9, true], [2.4, -3], [5.2, 2], [5.6, 6], [0, 10], [-5.6, 6], [-5.2, 2], [-2.4, -3]];
      d += cut(pts.map((p) => [cx + p[0], 12 + p[1], p[2]]), 100 + i, 0.4);
    } else {
      const pts = [[0, -8, true], [1.9, -1.9, true], [8, 0, true], [1.9, 1.9, true], [0, 8, true], [-1.9, 1.9, true], [-8, 0, true], [-1.9, -1.9, true]];
      d += facets(pts.map((p) => [cx + p[0] * 0.85, 12 + p[1] * 0.85, p[2]]), r, 0.3, 1);
    }
  }
  return d;
}

function sealPath() {
  const disc = ring(50, 50, 48, 30, 71, 0.55);
  const ringOuter = ring(50, 50, 41.5, 26, 72, 0.4);
  const ringInner = ring(50, 50, 38.5, 26, 73, 0.4);
  const drop = dropPath(50 - 50 * 0.46, 50 - 49 * 0.46 + 1, 0.46, 74, 0.9);
  return disc + ringOuter + ringInner + drop;
}

function dividerMotif() {
  const mid = dropPath(23, 20, 0.54, 81, 1.2);
  const side = (cx) => cut([[cx, 46, true], [cx + 4.2, 50], [cx, 54.4, true], [cx - 4.2, 50]], 82 + cx, 0.4, 1);
  return mid + side(7) + side(93);
}

function cornerPath() {
  // Right angle at the top left; the long edge runs from the top right to the bottom left.
  return facets([[0, 0, true], [100, 0, true], [0, 100, true]], rng(91), 0.9, 5);
}

// ---------- edge strips ----------
// Periodic ragged line: circularly smoothed noise plus a finer tear. Periodic because the noise is
// circular and the line returns to its first height at x=1600.
function edgeSvg(seed, side) {
  const r = rng(seed);
  const N = 200; // 8px steps
  const base = Array.from({ length: N }, () => r.gauss());
  const fine = Array.from({ length: N }, () => r.gauss());
  const blur = (arr, rad) =>
    arr.map((_, i) => {
      let s = 0;
      for (let k = -rad; k <= rad; k++) s += arr[(i + k + N) % N];
      return s / (2 * rad + 1);
    });
  const slow = blur(base, 5);
  const mid = blur(base, 1);
  const ys = [];
  for (let i = 0; i < N; i++) {
    let y = 8 + slow[i] * 12 + mid[i] * 2.2 + fine[i] * 0.6 + 1.4 * Math.sin((i / N) * Math.PI * 2 * 7);
    if (r() < 0.04) y += r.range(-2.5, 2.5);
    ys.push(Math.min(13.5, Math.max(2.5, y)));
  }
  const line = ys.map((y, i) => `${f(i * 8)} ${f(y)}`).join("L") + `L1600 ${f(ys[0])}`;
  // top: band is below the line; bottom: band is above the line.
  const d = side === "top" ? `M${line}L1600 16L0 16Z` : `M${line}L1600 0L0 0Z`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 16" width="1600" height="16" preserveAspectRatio="none"><path d="${d}"/></svg>\n`;
}

// ---------- textures ----------
function wrapped(size, draw) {
  // Draw each element at all nine offsets so strokes crossing an edge reappear on the opposite one.
  let out = "";
  for (const ox of [-1, 0, 1]) for (const oy of [-1, 0, 1]) out += `<g transform="translate(${ox * size} ${oy * size})">${draw}</g>`;
  return out;
}

async function paperGrain() {
  const S = 256;
  const r = rng(101);
  let strokes = "";
  for (let i = 0; i < 420; i++) {
    const x = r.range(0, S);
    const y = r.range(0, S);
    const long = r() < 0.18;
    const len = long ? r.range(12, 24) : r.range(3, 11);
    const a = r.range(0, Math.PI * 2);
    const bend = r.gauss() * len * 0.22;
    const ex = Math.cos(a) * len;
    const ey = Math.sin(a) * len;
    const cx = ex / 2 - Math.sin(a) * bend;
    const cy = ey / 2 + Math.cos(a) * bend;
    const op = r.range(0.05, 0.15).toFixed(3);
    const w = (long ? r.range(0.35, 0.6) : r.range(0.4, 0.85)).toFixed(2);
    strokes += `<path d="M${f(x)} ${f(y)}q${f(cx)} ${f(cy)} ${f(ex)} ${f(ey)}" stroke-width="${w}" opacity="${op}"/>`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" viewBox="0 0 ${S} ${S}"><g fill="none" stroke="${INK}" stroke-linecap="round">${wrapped(S, strokes)}</g></svg>`;
  return sharp(Buffer.from(svg)).webp({ quality: 60, alphaQuality: 60, effort: 6 }).toBuffer();
}

async function inkMottle() {
  const S = 384;
  const r = rng(202);
  let shapes = "";
  const blob = (cx, cy, rad, vertices, squash, rot) => {
    const pts = [];
    for (let i = 0; i < vertices; i++) {
      const a = (i / vertices) * Math.PI * 2 + r.range(-0.3, 0.3);
      const rr = rad * r.range(0.55, 1.15);
      const x = Math.cos(a) * rr;
      const y = Math.sin(a) * rr * squash;
      pts.push(`${f(cx + x * Math.cos(rot) - y * Math.sin(rot))} ${f(cy + x * Math.sin(rot) + y * Math.cos(rot))}`);
    }
    return "M" + pts.join("L") + "Z";
  };
  for (let i = 0; i < 520; i++) {
    const op = r.range(0.45, 1).toFixed(2);
    shapes += `<path d="${blob(r.range(0, S), r.range(0, S), r.range(0.6, 1.9), 5, r.range(0.5, 1), r.range(0, 6.3))}" opacity="${op}"/>`;
  }
  for (let i = 0; i < 46; i++) {
    const op = r.range(0.28, 0.6).toFixed(2);
    shapes += `<path d="${blob(r.range(0, S), r.range(0, S), r.range(3, 8), 8, r.range(0.5, 0.9), r.range(0, 6.3))}" opacity="${op}"/>`;
  }
  for (let i = 0; i < 16; i++) {
    const op = r.range(0.2, 0.4).toFixed(2);
    shapes += `<path d="${blob(r.range(0, S), r.range(0, S), r.range(12, 26), 9, r.range(0.08, 0.16), r.range(0, 6.3))}" opacity="${op}"/>`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" viewBox="0 0 ${S} ${S}"><g fill="${PAPER}">${wrapped(S, shapes)}</g></svg>`;
  return sharp(Buffer.from(svg)).webp({ quality: 55, alphaQuality: 55, effort: 6 }).toBuffer();
}

// ---------- sample product placeholders ----------
// Each part: [element, attributes, fill]. The fill pass draws the parts in their colour; the outline pass draws
// the same shapes as 4px ink lines shifted by 3px, so the ink sits slightly off the colour (misregistration).
const SAMPLE_PARTS = [
  // 1. round tray from above
  [
    ["circle", { cx: 400, cy: 520, r: 285 }, ROSE],
    ["circle", { cx: 400, cy: 520, r: 215 }, BURGUNDY],
  ],
  // 2. four coasters
  [
    ["circle", { cx: 270, cy: 400, r: 122 }, ROSE],
    ["circle", { cx: 530, cy: 400, r: 122 }, BURGUNDY],
    ["circle", { cx: 270, cy: 660, r: 122 }, BURGUNDY],
    ["circle", { cx: 530, cy: 660, r: 122 }, ROSE],
  ],
  // 3. small vase
  [
    ["path", { d: "M345 250 L455 250 L452 330 C560 380 600 470 585 590 C570 720 500 790 400 790 C300 790 230 720 215 590 C200 470 240 380 348 330 Z" }, BURGUNDY],
    ["ellipse", { cx: 400, cy: 250, rx: 55, ry: 14 }, ROSE],
  ],
  // 4. pair of candlesticks
  [
    ["path", { d: "M150 810 L350 810 L330 750 L262 750 L262 470 L238 470 L238 750 L170 750 Z" }, ROSE],
    ["rect", { x: 218, y: 400, width: 64, height: 70 }, ROSE],
    ["rect", { x: 230, y: 250, width: 40, height: 150 }, BURGUNDY],
    ["path", { d: "M250 190 C272 218 270 238 250 250 C230 238 228 218 250 190 Z" }, ROSE],
    ["path", { d: "M450 810 L650 810 L630 750 L582 750 L582 560 L518 560 L518 750 L470 750 Z" }, BURGUNDY],
    ["rect", { x: 528, y: 500, width: 44, height: 60 }, BURGUNDY],
    ["rect", { x: 535, y: 380, width: 30, height: 120 }, ROSE],
    ["path", { d: "M550 325 C567 347 565 366 550 376 C535 366 533 347 550 325 Z" }, BURGUNDY],
  ],
  // 5. plaque
  [
    ["rect", { x: 180, y: 250, width: 440, height: 560, rx: 6 }, ROSE],
    ["rect", { x: 230, y: 300, width: 340, height: 460 }, BURGUNDY],
    ["circle", { cx: 400, cy: 275, r: 12 }, BLUSH],
    ["path", { d: "M300 480 H500 M300 540 H500 M340 600 H460" }, "none"],
  ],
  // 6. rectangular tray from above
  [
    ["rect", { x: 100, y: 330, width: 600, height: 400, rx: 18 }, ROSE],
    ["rect", { x: 160, y: 390, width: 480, height: 280, rx: 8 }, BURGUNDY],
  ],
  // 7. round wall piece
  [
    ["path", { d: "M355 250 C355 190 445 190 445 250" }, "none"],
    ["circle", { cx: 400, cy: 560, r: 285 }, BURGUNDY],
    ["circle", { cx: 400, cy: 560, r: 215 }, ROSE],
    ["circle", { cx: 400, cy: 560, r: 140 }, BURGUNDY],
    ["circle", { cx: 400, cy: 560, r: 62 }, ROSE],
  ],
  // 8. bowl
  [
    ["path", { d: "M330 770 L320 820 H480 L470 770 Z" }, BURGUNDY],
    ["path", { d: "M130 440 H670 C670 640 560 770 400 770 C240 770 130 640 130 440 Z" }, ROSE],
    ["ellipse", { cx: 400, cy: 440, rx: 270, ry: 52 }, BURGUNDY],
  ],
];

const attrStr = (a) =>
  Object.entries(a)
    .map(([k, v]) => `${k}="${v}"`)
    .join(" ");

function sampleSvg(parts) {
  let fills = "";
  let lines = "";
  for (const [kind, attrs, fill] of parts) {
    if (fill !== "none") fills += `<${kind} ${attrStr(attrs)} fill="${fill}"/>`;
    lines += `<${kind} ${attrStr(attrs)}/>`;
  }
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1000" width="800" height="1000">` +
    `<rect width="800" height="1000" fill="${BLUSH}"/>` +
    `<g>${fills}</g>` +
    `<g transform="translate(3 3)" fill="none" stroke="${INK}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">${lines}</g>` +
    `<text x="764" y="76" text-anchor="end" font-family="system-ui, 'Segoe UI', Arial, 'Noto Sans Hebrew', sans-serif" font-size="44" font-weight="600" fill="${INK}">תמונה לדוגמה</text>` +
    `</svg>\n`
  );
}

// ---------- write everything ----------
const write = (dir, name, data) => writeFileSync(join(dir, name), data);

write(printDir, "paper-grain.webp", await paperGrain());
write(printDir, "ink-mottle.webp", await inkMottle());
write(printDir, "edge-top.svg", edgeSvg(301, "top"));
write(printDir, "edge-bottom.svg", edgeSvg(302, "bottom"));
write(printDir, "drop.svg", svgPath([100, 100], dropPath()));
write(printDir, "pour.svg", svgPath([240, 48], pourPath()));
write(printDir, "flake.svg", svgPath([100, 100], flakePath(), true));
write(printDir, "pomegranate.svg", svgPath([100, 100], pomegranatePath(), true));
write(printDir, "divider-motif.svg", svgPath([100, 100], dividerMotif()));
write(printDir, "marks-strip.svg", svgPath([480, 24], marksStrip()));
write(printDir, "seal.svg", svgPath([100, 100], sealPath(), true));
write(printDir, "corner.svg", svgPath([100, 100], cornerPath()));
SAMPLE_PARTS.forEach((parts, i) => write(sampleDir, `product-${i + 1}.svg`, sampleSvg(parts)));
console.log("print assets written");
