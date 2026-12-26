// Material-region map (`customskin_region.tga`) for Le Mans Ultimate.
//
// LMU reads a second texture next to customskin.tga whose exact colours pick
// the material of each part of the livery: black = base paint, red = carbon,
// green = option 1, blue = option 2, white = stickers. The map starts from the
// car's default region image and each layer tagged with `layer.region` is
// stamped on top in its region colour, in layer order.

import { drawMaskedShape } from '@/lib/shapes';
import { REGIONS, regionByKey, snapToPalette, chromeTone, CHROME_TONE_LIGHT } from '@/lib/regionPalette';

export { REGIONS, regionByKey, snapToPalette };

// A translucent colour still marks its area as that material, so make it
// opaque. Near-invisible colours (e.g. a pattern's clear background) stay
// transparent so they don't claim area they don't visibly paint.
function solid(c) {
  if (typeof c !== 'string') return c;
  const s = c.trim();
  if (!/^#[0-9a-f]{8}$/i.test(s)) return c;
  return parseInt(s.slice(7, 9), 16) >= 13 ? s.slice(0, 7) : c;
}

function solidLayer(layer) {
  const out = { ...layer, opacity: 1, colour: solid(layer.colour), colour2: solid(layer.colour2) };
  if (layer.strokeColour) out.strokeColour = solid(layer.strokeColour);
  const g = layer.gradient;
  if (g && Array.isArray(g.stops)) out.gradient = { ...g, stops: g.stops.map((s) => ({ ...s, color: solid(s.color) })) };
  // Make Chrome claims the whole shape, even if its fill was faded to nothing.
  if (layer.chrome) { out.colour = '#000000'; out.gradient = undefined; }
  return out;
}

// Draw a layer's full shape in one flat colour, whatever its own colours and
// opacity. `scratch` is a canvas the size of the target, reused between calls.
function stampLayer(ctx, layer, layers, hex, scratch, scale = 1) {
  const { width: W, height: H } = scratch;
  const sctx = scratch.getContext('2d');
  sctx.setTransform(1, 0, 0, 1, 0, 0);
  sctx.globalCompositeOperation = 'source-over';
  sctx.globalAlpha = 1;
  sctx.clearRect(0, 0, W, H);
  sctx.setTransform(scale, 0, 0, scale, 0, 0);
  sctx.save();
  drawMaskedShape(sctx, solidLayer(layer), layers);
  sctx.restore();
  // Keep the coverage, replace the colours.
  sctx.setTransform(1, 0, 0, 1, 0, 0);
  sctx.globalAlpha = 1;
  sctx.globalCompositeOperation = 'source-in';
  sctx.fillStyle = hex;
  sctx.fillRect(0, 0, W, H);
  ctx.drawImage(scratch, 0, 0);
}

/**
 * Paint the design's layers into the exported livery. A "Make Chrome" layer goes
 * as one flat grey, its `chromeTone`: the livery colour under
 * a chrome region sets how dark or light the finish looks in LMU.
 */
export function drawLiveryLayers(ctx, layers) {
  let scratch = null;
  for (const layer of layers) {
    if (!layer.visible) continue;
    if (!layer.chrome) { drawMaskedShape(ctx, layer, layers); continue; }
    if (!scratch) {
      scratch = document.createElement('canvas');
      scratch.width = ctx.canvas.width;
      scratch.height = ctx.canvas.height;
    }
    const t = chromeTone(layer);
    stampLayer(ctx, layer, layers, `rgb(${t},${t},${t})`, scratch);
  }
}

const SILVER_STOPS = [
  { offset: 0, color: '#F4F6F8' },
  { offset: 0.35, color: '#9AA2AB' },
  { offset: 0.5, color: '#4E555D' },
  { offset: 0.55, color: '#DDE1E5' },
  { offset: 1, color: '#A9B0B8' },
];

// Darken a #rrggbb colour by factor k.
const shade = (hex, k) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');

/** On-canvas stand-in for a chrome layer: silver, so it can be seen and placed. */
export function chromePreviewLayer(layer) {
  if (!layer.chrome) return layer;
  const k = 0.6 + 0.4 * Math.min(1, chromeTone(layer) / CHROME_TONE_LIGHT);
  return {
    ...solidLayer(layer),
    colour: shade('#B4BAC1', k),
    colour2: solid(layer.colour2) === layer.colour2 && /^#[0-9a-f]{8}$/i.test(layer.colour2 || '') ? layer.colour2 : shade('#868D95', k),
    strokeColour: shade('#6B727A', k),
    colourOverlay: true,
    gradient: { enabled: true, kind: 'linear', angle: 0, stops: SILVER_STOPS.map((s) => ({ ...s, color: shade(s.color, k) })) },
  };
}

/**
 * The Option a car's own default map uses least. Most cars put their number
 * plates and logos on one of the two, so chrome goes on the other and the
 * plates keep their normal finish.
 */
export function freeOptionFor(defaultImg) {
  if (!defaultImg) return 'option2';
  const N = 1024;
  const c = document.createElement('canvas');
  c.width = N; c.height = N;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(defaultImg, 0, 0, N, N);
  const d = ctx.getImageData(0, 0, N, N).data;
  let green = 0, blue = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i] > 127) continue;
    if (d[i + 1] > 127) green++;
    else if (d[i + 2] > 127) blue++;
  }
  return blue > green ? 'option1' : 'option2';
}

/**
 * Render the region map.
 * @param {object} o
 * @param {number} o.width   full texture width (canvas units the layers use)
 * @param {number} o.height  full texture height
 * @param {HTMLImageElement|null} o.defaultImg the car's default region map; null → all base paint
 * @param {Array} o.layers   design layers (array order = back to front)
 * @param {number} [o.scale=1] output scale; < 1 for a cheaper on-screen preview
 * @returns {HTMLCanvasElement}
 */
export function renderRegionMap({ width, height, defaultImg, layers, scale = 1 }) {
  const W = Math.max(1, Math.round(width * scale));
  const H = Math.max(1, Math.round(height * scale));
  const out = document.createElement('canvas');
  out.width = W;
  out.height = H;
  const ctx = out.getContext('2d', { willReadFrequently: true });

  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, W, H);
  if (defaultImg) {
    ctx.imageSmoothingEnabled = false;
    try { ctx.drawImage(defaultImg, 0, 0, W, H); } catch { /* broken image → stay black */ }
    ctx.imageSmoothingEnabled = true;
  }

  const tagged = (layers || []).filter((l) => l && l.visible !== false && regionByKey(l.region));
  if (tagged.length) {
    // One scratch canvas reused for every layer.
    const scratch = document.createElement('canvas');
    scratch.width = W;
    scratch.height = H;
    for (const layer of tagged) stampLayer(ctx, layer, layers, regionByKey(layer.region).hex, scratch, scale);
  }

  // Snap once at the end: the game wants exact palette colours only.
  const img = ctx.getImageData(0, 0, W, H);
  snapToPalette(img.data);
  ctx.putImageData(img, 0, 0);
  return out;
}
