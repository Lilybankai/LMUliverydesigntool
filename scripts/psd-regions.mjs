/**
 * Build each car's DEFAULT material region map: REGION_<vehicleId>.png
 *
 * LMU reads `customskin_region.tga` next to `customskin.tga` and picks a material per
 * pixel from five exact colours:
 *   #000000 base paint   #FF0000 carbon   #00FF00 option 1 (matte)
 *   #0000FF option 2 (satin / chrome)     #FFFFFF stickers / plates
 *
 * Every official template carries that map as a hidden top-level group "Region" (four
 * files spell it "Regions"). Its
 * children are solid-colour fill layers, each confined by a layer mask - "Region 0".."4"
 * in most files, named ones ("Chrome", "Car Wrap", "Carbon Fibre", ...) in others.
 *
 * Mapping rule (verified on Oreca 07 2025, Mustang EVO and Camaro ZL1): a child's colour
 * is its OWN fill, which ag-psd rasterises into the layer canvas (and also exposes as
 * `vectorFill`). Neither the index nor the name decides it - "Region 2" is green in the
 * Oreca but blue in the Camaro, and the Mustang's "Chrome" fill is green. So the group is
 * simply composited as Photoshop would (bottom -> top, layer alpha x mask x opacity) onto
 * a black plate, then every pixel is snapped to the nearest palette colour.
 *
 * Usage:
 *   node --max-old-space-size=12288 scripts/psd-regions.mjs [outDir] [filter]
 *   node --max-old-space-size=12288 scripts/psd-regions.mjs [outDir] --psd <path> --id <vehicleId>
 * `filter` matches vehicle id substring or class, as psd-masks.mjs does. LMU_TEMPLATES
 * overrides the PSD folder. Batch mode runs each car in its own child process (same
 * heap cap) so only one PSD is ever decoded at a time.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { join, isAbsolute } from 'node:path';
import { TEMPLATES } from './templates.manifest.mjs';

const DIR = process.env.LMU_TEMPLATES ||
  'C:\\Program Files (x86)\\Steam\\steamapps\\common\\Le Mans Ultimate\\Support\\LiveryTemplates';
const HEAP = '--max-old-space-size=12288';

/** The five colours LMU understands, in report order. */
const PALETTE = [
  ['black', 0, 0, 0],
  ['red', 255, 0, 0],
  ['green', 0, 255, 0],
  ['blue', 0, 0, 255],
  ['white', 255, 255, 255],
];

/**
 * The 2025 GT3 roster predates the manifest (hand-made UV/TOP assets). Same list as
 * psd-masks.mjs - duplicated because that script runs on import.
 */
const GT3 = [
  ['aston_martin_gt3', 'Template_GT3_AstonMartinVantage_2025.psd'],
  ['corvette_z06_lmgt3', 'Template_GT3_CorvetteZ06LMGT3_2025.psd'],
  ['ferrari_296_lmgt3', 'Template_GT3_Ferrari296LMGT3_2025.psd'],
  ['bmw_m4_lmgt3', 'Template_GT3_BMWM4LMGT3_2025.psd'],
  ['ford_mustang_lmgt3', 'Template_GT3_FordMustangLMGT3_2025.psd'],
  ['lamborghini_huracan_lmgt3', 'Template_GT3_LamborghiniHuracan.psd'],
  ['lexus_rcf_lmgt3', 'Template_GT3_LexusRCF_2025.psd'],
  ['mclaren_720evo_lmgt3', 'Template_GT3_McLaren720EVO_2025.psd'],
  ['mercedes_amg_lmgt3', 'Template_GT3_MercedesAMG_2025.psd'],
  ['porsche_911_lmgt3', 'Template_GT3_Porsche911LMGT3R_2025.psd'],
];

const argv = process.argv.slice(2);
const flag = (name) => {
  const i = argv.indexOf(name);
  return i >= 0 ? argv[i + 1] : undefined;
};
const positional = argv.filter((a, i) => !a.startsWith('--') && !argv[i - 1]?.startsWith('--'));
const OUT = positional[0] || join(process.cwd(), 'public', 'lmutemplates');
const ONLY = positional[1];
const ONE_PSD = flag('--psd');
const ONE_ID = flag('--id');

/** Exit code a child uses to say "this file has no Region group" (not a failure). */
const NO_REGION = 3;

if (!existsSync(OUT)) mkdirSync(OUT, { recursive: true });

if (ONE_PSD || ONE_ID) {
  if (!ONE_PSD || !ONE_ID) {
    console.error('one-off mode needs both --psd <path> and --id <vehicleId>');
    process.exit(2);
  }
  const path = isAbsolute(ONE_PSD) || existsSync(ONE_PSD) ? ONE_PSD : join(DIR, ONE_PSD);
  process.exit(await buildOne(path, ONE_ID));
} else {
  runBatch();
}

// ---------------------------------------------------------------------------------

/** Greyscale value of a mask canvas, read once as a flat array. */
function readMask(layer, W, H) {
  const m = layer.mask;
  if (!m || m.disabled) return null;
  const dflt = m.defaultColor ?? 0;
  const mw = (m.right ?? 0) - (m.left ?? 0);
  const mh = (m.bottom ?? 0) - (m.top ?? 0);
  // A mask with no raster (Oreca's "Region 0") is all defaultColor.
  if (!m.canvas || mw <= 0 || mh <= 0) return { dflt, data: null };
  const d = m.canvas.getContext('2d').getImageData(0, 0, m.canvas.width, m.canvas.height).data;
  return { dflt, data: d, left: m.left ?? 0, top: m.top ?? 0, w: m.canvas.width, h: m.canvas.height };
}

function maskAt(mk, x, y) {
  if (!mk) return 255;
  if (!mk.data) return mk.dflt;
  const mx = x - mk.left;
  const my = y - mk.top;
  if (mx < 0 || my < 0 || mx >= mk.w || my >= mk.h) return mk.dflt;
  return mk.data[(my * mk.w + mx) * 4];
}

/** Solid colour of a fill layer with no raster, from its vectorFill. */
function fillColour(layer) {
  const c = layer.vectorFill?.type === 'color' ? layer.vectorFill.color : null;
  return c ? [Math.round(c.r), Math.round(c.g), Math.round(c.b)] : null;
}

/** Composite one layer onto the RGB plate (Float32, 0-255). */
function drawLayer(plate, layer, W, H, warnings) {
  const opacity = layer.opacity ?? 1;
  if (layer.blendMode && layer.blendMode !== 'normal') {
    warnings.push(`"${layer.name}" blend=${layer.blendMode} treated as normal`);
  }
  if (layer.clipping) warnings.push(`"${layer.name}" is a clipping layer - drawn unclipped`);
  const mk = readMask(layer, W, H);

  let src = null;
  let sl = 0, st = 0, sw = W, sh = H;
  let solid = null;
  if (layer.canvas) {
    sl = layer.left ?? 0;
    st = layer.top ?? 0;
    sw = layer.canvas.width;
    sh = layer.canvas.height;
    src = layer.canvas.getContext('2d').getImageData(0, 0, sw, sh).data;
  } else {
    solid = fillColour(layer);
    if (!solid) {
      warnings.push(`"${layer.name}" has no pixels and no fill colour - skipped`);
      return;
    }
  }

  for (let y = Math.max(0, st); y < Math.min(H, st + sh); y++) {
    for (let x = Math.max(0, sl); x < Math.min(W, sl + sw); x++) {
      let r, g, b, a;
      if (src) {
        const p = ((y - st) * sw + (x - sl)) * 4;
        a = src[p + 3];
        if (!a) continue;
        r = src[p]; g = src[p + 1]; b = src[p + 2];
      } else {
        [r, g, b] = solid;
        a = 255;
      }
      const m = maskAt(mk, x, y);
      if (!m) continue;
      const k = (a / 255) * (m / 255) * opacity;
      const q = (y * W + x) * 3;
      plate[q] += (r - plate[q]) * k;
      plate[q + 1] += (g - plate[q + 1]) * k;
      plate[q + 2] += (b - plate[q + 2]) * k;
    }
  }
}

function drawTree(plate, nodes, W, H, warnings, drawn) {
  // ag-psd lists children bottom-most first, which is paint order.
  for (const layer of nodes) {
    if (layer.hidden) continue;
    if (layer.children) {
      if (layer.mask?.canvas) warnings.push(`group mask on "${layer.name}" ignored`);
      drawTree(plate, layer.children, W, H, warnings, drawn);
      continue;
    }
    drawLayer(plate, layer, W, H, warnings);
    drawn.push(layer.name);
  }
}

async function buildOne(path, id) {
  if (!existsSync(path)) {
    console.log(`FAIL ${id}: missing ${path}`);
    return 1;
  }
  const { loadPsd, findGroup } = await import('./psd-lib.mjs');
  const { createCanvas } = await import('@napi-rs/canvas');

  const psd = loadPsd(path);
  const W = psd.width;
  const H = psd.height;
  // The group is hidden in every file (it is a reference, not artwork), so it is
  // located by name and drawn regardless of its own visibility. Duqueine D09, ADESS
  // AD25, Vanwall and Glickenhaus call it "Regions".
  const region =
    (psd.children ?? []).find((c) => c.children && /^regions?$/i.test(c.name?.trim() ?? '')) ??
    findGroup(psd.children ?? [], 'Region') ??
    findGroup(psd.children ?? [], 'Regions');
  if (!region?.children?.length) {
    console.log(`NOREGION ${id}`);
    return NO_REGION;
  }

  const plate = new Float32Array(W * H * 3); // starts black = base paint
  const warnings = [];
  const drawn = [];
  drawTree(plate, region.children, W, H, warnings, drawn);

  const counts = new Array(PALETTE.length).fill(0);
  const out = createCanvas(W, H);
  const ctx = out.getContext('2d');
  const img = ctx.createImageData(W, H);
  const d = img.data;
  for (let i = 0, q = 0, p = 0; i < W * H; i++, q += 3, p += 4) {
    let best = 0;
    let bestD = Infinity;
    for (let c = 0; c < PALETTE.length; c++) {
      const dr = plate[q] - PALETTE[c][1];
      const dg = plate[q + 1] - PALETTE[c][2];
      const db = plate[q + 2] - PALETTE[c][3];
      const dist = dr * dr + dg * dg + db * db;
      if (dist < bestD) { bestD = dist; best = c; }
    }
    counts[best]++;
    d[p] = PALETTE[best][1];
    d[p + 1] = PALETTE[best][2];
    d[p + 2] = PALETTE[best][3];
    d[p + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const file = join(OUT, `REGION_${id}.png`);
  writeFileSync(file, out.toBuffer('image/png'));

  const pct = counts.map((n) => (100 * n) / (W * H));
  const mix = PALETTE.map(([name], c) => `${name}=${pct[c].toFixed(1)}`).join(' ');
  console.log(`MIX ${id} ${W}x${H} ${mix} layers=[${drawn.join(', ')}]`);
  for (const w of warnings) console.log(`warn ${w}`);
  if (pct[0] > 98) console.log(`warn ${id}: map is ${pct[0].toFixed(1)}% black - Region group may be empty`);
  return 0;
}

function runBatch() {
  const jobs = [
    ...TEMPLATES.map((t) => ({ id: t.id, psd: t.psd, cls: t.class })),
    ...GT3.map(([id, psd]) => ({ id, psd, cls: 'LMGT3' })),
  ].filter((j) => !ONLY || j.id.includes(ONLY) || j.cls === ONLY);

  const ok = [];
  const noRegion = [];
  const failed = [];
  for (const j of jobs) {
    const path = join(DIR, j.psd);
    if (!existsSync(path)) {
      failed.push(`${j.id} (missing ${j.psd})`);
      continue;
    }
    const r = spawnSync(
      process.execPath,
      [HEAP, import.meta.filename, OUT, '--psd', path, '--id', j.id],
      { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
    );
    const text = `${r.stdout ?? ''}${r.stderr ?? ''}`;
    if (r.status === 0) {
      const png = join(OUT, `REGION_${j.id}.png`);
      const kb = existsSync(png) ? (statSync(png).size / 1024).toFixed(0) : '?';
      const mix = text.split('\n').find((l) => l.startsWith('MIX')) ?? '';
      console.log(`OK   ${j.id.padEnd(30)} ${kb.padStart(5)} KB  ${mix.replace(/^MIX \S+ \S+ /, '')}`);
      text.split('\n').filter((l) => l.startsWith('warn')).forEach((l) => console.log(`     ${l}`));
      ok.push(j.id);
    } else if (r.status === NO_REGION) {
      console.log(`SKIP ${j.id.padEnd(30)} no Region group`);
      noRegion.push(j.id);
    } else {
      const lines = text.split('\n').filter(Boolean);
      const msg = lines.find((l) => /heap|Error/i.test(l)) ?? lines.slice(-2).join(' ');
      console.log(`FAIL ${j.id.padEnd(30)} ${msg.trim().slice(0, 120)}`);
      failed.push(j.id);
    }
  }

  console.log(`\n${ok.length}/${jobs.length} region maps written to ${OUT}`);
  if (noRegion.length) console.log(`No Region group (nothing written): ${noRegion.join(', ')}`);
  if (failed.length) console.log(`FAILED: ${failed.join(', ')}`);
}
