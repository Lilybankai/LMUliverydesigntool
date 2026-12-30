// Le Mans Ultimate material regions and the exact colours LMU reads from
// `customskin_region.tga`. Kept free of DOM / canvas imports so the palette and
// the snap pass can be tested in plain Node.

export const REGIONS = [
  { key: 'base', label: 'Base paint', hex: '#000000', hint: 'Metallic / flake base' },
  { key: 'carbon', label: 'Carbon', hex: '#FF0000', hint: 'Carbon fibre' },
  { key: 'option1', label: 'Option 1', hex: '#00FF00', hint: 'Finish set in LMU Material Settings (matte, satin, chrome…)' },
  { key: 'option2', label: 'Option 2', hex: '#0000FF', hint: 'Finish set in LMU Material Settings (matte, satin, chrome…)' },
  { key: 'stickers', label: 'Stickers', hex: '#FFFFFF', hint: 'Stickers, logos & number plates' },
];

// Option 1 / 2 only mark an area; the finish is picked in LMU's Material Settings.
export const OPTION_FINISH_TIP =
  'You choose this area’s finish in LMU’s Material Settings. On Chrome, this layer’s colour is added to the reflection: black gives a dark mirror, lighter greys brighten it and can start to look like shiny paint. Make Chrome sets this up for you.';

// Grey level (0-255) exported under a Make Chrome layer. Black is a dark mirror;
// lighter greys brighten it. 210 is the grey on the cars' own number plates.
// 90 was picked by eye in LMU as the best all-round chrome.
export const CHROME_TONE_DEFAULT = 90;
export const CHROME_TONE_LIGHT = 210;
export const chromeTone = (layer) => Math.max(0, Math.min(255, Math.round(layer?.chromeTone ?? CHROME_TONE_DEFAULT)));

export const isOptionRegion = (key) => key === 'option1' || key === 'option2';

const BY_KEY = new Map(REGIONS.map((r) => [r.key, r]));

/** The region for `key`, or null for an unknown / missing key. */
export function regionByKey(key) {
  return (key && BY_KEY.get(key)) || null;
}

// [r, g, b] triples for the snap pass.
const PALETTE_RGB = REGIONS.map((r) => [
  parseInt(r.hex.slice(1, 3), 16),
  parseInt(r.hex.slice(3, 5), 16),
  parseInt(r.hex.slice(5, 7), 16),
]);

/**
 * Snap every pixel of RGBA `data` (in place) to the nearest region colour and
 * force it opaque. Removes the anti-aliased blends left at shape edges, so the
 * game only ever sees the five exact colours.
 */
export function snapToPalette(data) {
  const n = PALETTE_RGB.length;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    let best = 0;
    let bestD = Infinity;
    for (let p = 0; p < n; p++) {
      const c = PALETTE_RGB[p];
      const dr = r - c[0], dg = g - c[1], db = b - c[2];
      const d = dr * dr + dg * dg + db * db;
      if (d < bestD) { bestD = d; best = p; if (d === 0) break; }
    }
    const c = PALETTE_RGB[best];
    data[i] = c[0];
    data[i + 1] = c[1];
    data[i + 2] = c[2];
    data[i + 3] = 255;
  }
  return data;
}
