/**
 * Split a car's texture into named parts for the studio's Car Parts panel.
 *
 * Every separate piece of bodywork is its own closed patch of wireframe, so the
 * pieces can be read straight off the template: start from the gaps in the guide,
 * flood inwards, and stop at the first mesh line. Pieces the car model joins but
 * people think of as separate (door / rear quarter) are cut along the mesh line
 * through the points given in the car's config.
 *
 * Usage:
 *   node --max-old-space-size=8192 scripts/car-parts.mjs <vehicleId> [--sheet dir]
 *
 * Reads  scripts/carparts/<vehicleId>.mjs   psd, guide, cuts and part names
 * Writes public/carparts/<vehicleId>.json   named outlines, grouped in folders
 * --sheet also writes a numbered picture of every piece (parts.png) and a numbered
 * customskin / customskin_region pair, to check the names on the car in LMU.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { createCanvas, ImageData } from '@napi-rs/canvas';
import { loadPsd, topLayer, WIRE_NOISE_FLOOR } from './psd-lib.mjs';

const W = 4096;
const N = W * W;
const GAP = 5; // the guide paints the space between pieces pure black (config.gap overrides)
const GAP_SHARE = 0.35; // how much of a wire-free area must be black in the guide to be a gap
const MIN_PIECE = 150; // px; anything smaller is wireframe dust
const BLEED = 4; // px grown past the mesh edge so no base colour shows at seams
const SIMPLIFY = 0.75; // px an outline may move when its points are thinned out

const TEMPLATE_DIR = process.env.LMU_TEMPLATES
  ?? 'C:\\Program Files (x86)\\Steam\\steamapps\\common\\Le Mans Ultimate\\Support\\LiveryTemplates';

const [id, ...rest] = process.argv.slice(2);
const sheetDir = rest.includes('--sheet') ? rest[rest.indexOf('--sheet') + 1] : null;
if (!id) throw new Error('usage: car-parts.mjs <vehicleId> [--sheet dir]');
const config = (await import(pathToFileURL(resolve(`scripts/carparts/${id}.mjs`)))).default;

// ── Load the wireframe and the guide ──────────────────────────────────────────
const wireLayer = topLayer(loadPsd(join(TEMPLATE_DIR, config.psd)));
const wc = createCanvas(W, W);
wc.getContext('2d').drawImage(wireLayer.canvas, wireLayer.left ?? 0, wireLayer.top ?? 0);
const wd = wc.getContext('2d').getImageData(0, 0, W, W).data;
const wire = new Uint8Array(N);
for (let i = 0, p = 0; i < N; i++, p += 4) wire[i] = wd[p + 3] ? Math.max(wd[p], wd[p + 1], wd[p + 2]) : 0;
const guide = await sharp(config.guide).removeAlpha().raw().toBuffer();
// The sticker sheet, because black decals on a panel would otherwise look like holes.
const stickers = `public${readFileSync('src/lib/vehicles.js', 'utf8').split(`id: '${id}'`)[1].match(/classStickers: '([^']+)'/)[1]}`;
const decal = await sharp(stickers).ensureAlpha().resize(W, W, { kernel: 'nearest' }).extractChannel(3).raw().toBuffer();

const queue = new Int32Array(N);
const around = (i, fn) => {
  const x = i % W;
  if (x > 0) fn(i - 1);
  if (x < W - 1) fn(i + 1);
  if (i >= W) fn(i - W);
  if (i < N - W) fn(i + W);
};

// ── Wire-free areas that are mostly black in the guide are outside the car ────
// Judged area by area, not pixel by pixel: some guides draw their mesh lines in
// black too, and not always exactly where the template has them.
const outside = new Uint8Array(N);
{
  const floor = config.wireFloor ?? WIRE_NOISE_FLOOR;
  const gap = config.gap ?? GAP;
  const seen = new Uint8Array(N);
  // config.gaps points at gaps the guide has painted right across.
  const known = new Set((config.gaps ?? []).map(([x, y]) => y * W + x));
  for (let s = 0; s < N; s++) {
    if (seen[s] || wire[s] > floor) continue;
    let head = 0;
    let tail = 0;
    let black = 0;
    let named = false;
    const push = (i) => { if (!seen[i] && wire[i] <= floor) { seen[i] = 1; queue[tail++] = i; } };
    push(s);
    while (head < tail) {
      const i = queue[head++];
      if (known.has(i)) named = true;
      if (decal[i] < 128 && Math.max(guide[i * 3], guide[i * 3 + 1], guide[i * 3 + 2]) < gap) black++;
      around(i, push);
    }
    if (named || (black >= tail * GAP_SHARE && tail >= (config.minGap ?? 0))) for (let k = 0; k < tail; k++) outside[queue[k]] = 1;
  }
}

// ── Cuts: the cheapest route from point to point that keeps to mesh lines ──────
const barrier = new Uint8Array(N);
function wall(a, b) {
  const [ax, ay, bx, by] = [a % W, (a / W) | 0, b % W, (b / W) | 0];
  const steps = Math.max(1, Math.hypot(bx - ax, by - ay) * 2);
  for (let k = 0; k <= steps; k++) {
    const i = Math.round(ay + ((by - ay) * k) / steps) * W + Math.round(ax + ((bx - ax) * k) / steps);
    barrier[i] = barrier[i + 1] = 1;
  }
}
function nearestGap(i) {
  let best = i;
  let d = Infinity;
  for (let dy = -40; dy <= 40; dy++) for (let dx = -40; dx <= 40; dx++) {
    const j = i + dy * W + dx;
    if (outside[j] && dx * dx + dy * dy < d) { d = dx * dx + dy * dy; best = j; }
  }
  return best;
}
// Straight walls, for separate pieces that touch or whose gap is painted over.
for (const line of config.walls ?? []) for (let i = 1; i < line.length; i++) wall(line[i - 1][1] * W + line[i - 1][0], line[i][1] * W + line[i][0]);
function snap([x, y]) {
  let best = null;
  for (let dy = -14; dy <= 14; dy++) for (let dx = -14; dx <= 14; dx++) {
    const i = (y + dy) * W + x + dx;
    const d = dx * dx + dy * dy;
    if (wire[i] > 60 && (!best || d < best.d)) best = { i, d };
  }
  if (!best) throw new Error(`no mesh line near ${x},${y}`);
  return best.i;
}
function cut(a, b, first, last) {
  const [s, e] = [snap(a), snap(b)];
  const M = 90;
  const x0 = Math.min(a[0], b[0]) - M, y0 = Math.min(a[1], b[1]) - M;
  const w = Math.abs(a[0] - b[0]) + 2 * M, h = Math.abs(a[1] - b[1]) + 2 * M;
  const at = (i) => ((i / W | 0) - y0) * w + (i % W) - x0;
  const dist = new Float64Array(w * h).fill(Infinity);
  const from = new Int32Array(w * h).fill(-1);
  const buckets = [[s]];
  dist[at(s)] = 0;
  for (let d = 0; d < buckets.length; d++) for (const i of buckets[d] ?? []) {
    if (dist[at(i)] !== d) continue;
    if (i === e) {
      for (let j = e; j !== -1; j = from[at(j)]) barrier[j] = 1;
      // Carry each end on through the last bit of edge to the nearest gap.
      for (const [end, open] of [[s, first], [e, last]]) if (open) wall(end, nearestGap(end));
      return;
    }
    // Diagonal steps too: a slanted mesh line only touches itself corner to corner,
    // and a corner-to-corner barrier still stops the sideways flood below.
    for (const j of [i - 1, i + 1, i - W, i + W, i - W - 1, i - W + 1, i + W - 1, i + W + 1]) {
      const x = (j % W) - x0, y = (j / W | 0) - y0;
      if (x < 0 || y < 0 || x >= w || y >= h || outside[j]) continue;
      const nd = d + (wire[j] > 60 ? 1 : 12);
      if (nd < dist[at(j)]) { dist[at(j)] = nd; from[at(j)] = i; (buckets[nd] ??= []).push(j); }
    }
  }
  throw new Error(`no route from ${a} to ${b}`);
}
for (const line of config.cuts ?? []) for (let i = 1; i < line.length; i++) cut(line[i - 1], line[i], i === 1, i === line.length - 1);

// ── Label the pieces, then grow each one a little past its edge ───────────────
const label = new Int32Array(N);
let pieces = [];
for (let i = 0; i < N; i++) {
  if (outside[i] || barrier[i] || label[i]) continue;
  const key = pieces.length + 1;
  let head = 0;
  let tail = 0;
  queue[tail++] = i;
  label[i] = key;
  const p = { key, n: 0, x0: W, y0: W, x1: 0, y1: 0 };
  while (head < tail) {
    const j = queue[head++], x = j % W, y = (j / W) | 0;
    p.x0 = Math.min(p.x0, x); p.x1 = Math.max(p.x1, x); p.y0 = Math.min(p.y0, y); p.y1 = Math.max(p.y1, y);
    around(j, (k) => { if (!outside[k] && !barrier[k] && !label[k]) { label[k] = key; queue[tail++] = k; } });
  }
  p.n = tail;
  pieces.push(p);
}
const big = new Set(pieces.filter((p) => p.n >= MIN_PIECE).map((p) => p.key));
for (let i = 0; i < N; i++) if (label[i] && !big.has(label[i])) label[i] = 0;
pieces = pieces.filter((p) => big.has(p.key)).sort((a, b) => b.n - a.n);
{
  let front = [];
  for (let i = 0; i < N; i++) if (label[i]) front.push(i);
  for (let step = 0; step < BLEED; step++) {
    const next = [];
    for (const i of front) around(i, (j) => { if (!label[j]) { label[j] = label[i]; next.push(j); } });
    front = next;
  }
}

// ── Names: each entry in the config points at one spot inside its piece ───────
const byKey = new Map(pieces.map((p, i) => [p.key, Object.assign(p, { no: i + 1 })]));
for (const [folder, parts] of Object.entries(config.folders ?? {})) {
  for (const [name, x, y] of parts) {
    const p = byKey.get(label[y * W + x]);
    if (!p) throw new Error(`"${name}" at ${x},${y} is not on a piece`);
    if (p.name) throw new Error(`"${name}" and "${p.name}" are the same piece`);
    Object.assign(p, { name, folder });
  }
}
const unnamed = pieces.filter((p) => !p.name);
unnamed.forEach((p) => Object.assign(p, { name: `Part ${p.no}`, folder: 'Other' }));

// ── Outlines: walk the pixel edges, then drop points that change nothing ──────
function simplify(pts) {
  const keep = new Uint8Array(pts.length);
  const stack = [[0, pts.length - 1]];
  keep[0] = keep[pts.length - 1] = 1;
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = pts[a], dx = pts[b][0] - ax, dy = pts[b][1] - ay, len = Math.hypot(dx, dy);
    let far = 0;
    let at = -1;
    for (let i = a + 1; i < b; i++) {
      const [px, py] = pts[i];
      const d = len ? Math.abs((px - ax) * dy - (py - ay) * dx) / len : Math.hypot(px - ax, py - ay);
      if (d > far) { far = d; at = i; }
    }
    if (far > SIMPLIFY) { keep[at] = 1; stack.push([a, at], [at, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
function outlines(p) {
  const on = (x, y) => x >= 0 && y >= 0 && x < W && y < W && label[y * W + x] === p.key;
  // Directed edges with the piece on the right, keyed by start corner.
  const next = new Map();
  const add = (x, y, u, v) => { const k = y * 5000 + x; const l = next.get(k); l ? l.push([u, v]) : next.set(k, [[u, v]]); };
  for (let y = Math.max(0, p.y0 - BLEED); y <= Math.min(W - 1, p.y1 + BLEED); y++) for (let x = Math.max(0, p.x0 - BLEED); x <= Math.min(W - 1, p.x1 + BLEED); x++) {
    if (!on(x, y)) continue;
    if (!on(x, y - 1)) add(x, y, x + 1, y);
    if (!on(x + 1, y)) add(x + 1, y, x + 1, y + 1);
    if (!on(x, y + 1)) add(x + 1, y + 1, x, y + 1);
    if (!on(x - 1, y)) add(x, y + 1, x, y);
  }
  const loops = [];
  for (const [k, l] of next) while (l.length) {
    const start = [k % 5000, Math.floor(k / 5000)];
    const pts = [start];
    let c = l.pop();
    while (c[0] !== start[0] || c[1] !== start[1]) { pts.push(c); c = next.get(c[1] * 5000 + c[0]).pop(); }
    if (pts.length < 24) continue;
    // Split at the farthest point so a closed loop has two fixed ends.
    let m = 0;
    pts.forEach((q, i) => { if (Math.hypot(q[0] - start[0], q[1] - start[1]) > Math.hypot(pts[m][0] - start[0], pts[m][1] - start[1])) m = i; });
    const s = [...simplify(pts.slice(0, m + 1)), ...simplify([...pts.slice(m), start]).slice(1, -1)];
    loops.push(s.flat());
  }
  return loops;
}
for (const p of pieces) p.contours = outlines(p);

const folders = [...Object.keys(config.folders ?? {}), 'Other'].filter((f, i, a) => a.indexOf(f) === i);
const out = {
  vehicle: id,
  folders: folders.map((name) => ({
    name,
    parts: pieces.filter((p) => p.folder === name).map((p) => ({ id: p.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), name: p.name, contours: p.contours })),
  })).filter((f) => f.parts.length),
};
const ids = out.folders.flatMap((f) => f.parts.map((p) => p.id));
const dup = ids.find((x, i) => ids.indexOf(x) !== i);
if (dup) throw new Error(`two parts share the id ${dup}`);
mkdirSync('public/carparts', { recursive: true });
const json = JSON.stringify(out);
writeFileSync(`public/carparts/${id}.json`, json);
console.log(`${id}: ${pieces.length} pieces, ${pieces.length - unnamed.length} named, ${(json.length / 1024).toFixed(0)} KB`);
for (const f of out.folders) console.log(`  ${f.name}: ${f.parts.length}`);

// ── Numbered check sheet and test skin ────────────────────────────────────────
if (sheetDir) {
  if (!existsSync(sheetDir)) mkdirSync(sheetDir, { recursive: true });
  const cv = createCanvas(W, W);
  const x = cv.getContext('2d');
  const im = new ImageData(W, W);
  const PAL = [[214, 58, 58], [38, 112, 214], [34, 148, 72], [222, 128, 20], [138, 62, 200], [20, 150, 160], [200, 50, 140], [120, 100, 30]];
  for (let i = 0; i < N; i++) {
    const p = byKey.get(label[i]);
    const c = p ? PAL[p.no % PAL.length] : [0, 0, 0];
    im.data.set([c[0], c[1], c[2], 255], i * 4);
  }
  x.putImageData(im, 0, 0);
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  const write = (n, px, py, size) => {
    x.font = `bold ${size}px Arial`;
    x.lineWidth = size / 7; x.lineJoin = 'round'; x.strokeStyle = '#000'; x.strokeText(n, px, py);
    x.fillStyle = '#fff'; x.fillText(n, px, py);
  };
  for (const p of pieces) {
    // Largest number that fits, then repeats across big panels.
    const fits = (cx, cy, s) => { for (let dy = -s * 0.4; dy <= s * 0.4; dy += s * 0.2) for (let dx = -s * 0.55; dx <= s * 0.55; dx += s * 0.18) if (label[Math.round(cy + dy) * W + Math.round(cx + dx)] !== p.key) return false; return true; };
    const step = Math.max(4, Math.round(Math.min(p.x1 - p.x0, p.y1 - p.y0) / 24));
    const done = [];
    for (let s = 170; s >= 26 && done.length < 6; s -= 12) {
      for (let cy = p.y0; cy <= p.y1; cy += step) for (let cx = p.x0; cx <= p.x1; cx += step) {
        if (done.length >= 6 || (done.length && s < done[0][2] * 0.8)) continue;
        if (fits(cx, cy, s) && done.every(([a, b, t]) => Math.hypot(a - cx, b - cy) > t * 3)) { done.push([cx, cy, s]); write(String(p.no), cx, cy, s); }
      }
    }
    if (!done.length) write(String(p.no), (p.x0 + p.x1) / 2, (p.y0 + p.y1) / 2, 26);
    p.spot = done[0] ?? [(p.x0 + p.x1) / 2, (p.y0 + p.y1) / 2];
  }
  const png = cv.toBuffer('image/png');
  await sharp(png).resize(2048).toFile(join(sheetDir, 'parts.png'));
  const tga = (rgba) => {
    const b = Buffer.alloc(18 + N * 4);
    b[2] = 2; b.writeUInt16LE(W, 12); b.writeUInt16LE(W, 14); b[16] = 32; b[17] = 0x28;
    for (let i = 0; i < N; i++) { const s = i * 4, d = 18 + s; b[d] = rgba[s + 2]; b[d + 1] = rgba[s + 1]; b[d + 2] = rgba[s]; b[d + 3] = 255; }
    return b;
  };
  writeFileSync(join(sheetDir, 'customskin.tga'), tga(x.getImageData(0, 0, W, W).data));
  // All "stickers", so carbon parts show the numbers too.
  writeFileSync(join(sheetDir, 'customskin_region.tga'), tga(Buffer.alloc(N * 4, 255)));
  writeFileSync(join(sheetDir, 'parts.txt'), pieces.map((p) => `${p.no}\t${p.folder}\t${p.name}\t${p.n}px\tat ${p.spot.slice(0, 2).map(Math.round)}`).join('\n'));
}
