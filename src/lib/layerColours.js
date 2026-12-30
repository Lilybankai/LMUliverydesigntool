// Find and replace colours across many layers at once — used by the folder
// palette and the design-wide palette in the Layers panel.
//
// A "slot" is one place on one layer where a colour is actually drawn:
//   colour        — main fill / text colour (hidden while a gradient is on)
//   colour2       — second colour of a pattern / texture (incl. pattern areas)
//   strokeColour  — text outline, only while the outline has a width
//   stop:<i>      — gradient stop i, only while the gradient is on
// Images draw no colours, and locked layers are left alone (lock = no edits).
// Colours are matched on their solid #rrggbb part; each slot keeps its own
// opacity when it is replaced.

export function normaliseRgb(c) {
  const s = typeof c === 'string' ? c.trim() : '';
  if (/^#[0-9a-f]{3}$/i.test(s)) return `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`.toLowerCase();
  if (/^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(s)) return s.slice(0, 7).toLowerCase();
  return null;
}

// Swap the #rrggbb part of `orig` for `rgb6`, keeping orig's alpha byte.
function withRgb(orig, rgb6) {
  const s = typeof orig === 'string' ? orig.trim() : '';
  return /^#[0-9a-f]{8}$/i.test(s) ? rgb6 + s.slice(7, 9) : rgb6;
}

const isPatternType = (t) => typeof t === 'string' && (t.startsWith('pat_') || t.startsWith('tex_'));

function layerSlots(layer) {
  if (!layer || layer.locked) return [];
  if (layer.type === 'image') {
    // Only a colour-overlaid image has a colour of its own.
    return layer.colourOverlay && normaliseRgb(layer.colour) ? [{ key: 'colour', value: layer.colour }] : [];
  }
  const slots = [];
  const patterned = isPatternType(layer.type) || (layer.type === 'freeform' && layer.fillType === 'pattern' && layer.patternType);
  const g = layer.gradient;
  const gradientOn = !patterned && g?.enabled && Array.isArray(g.stops) && g.stops.length >= 2;

  if (gradientOn) {
    g.stops.forEach((s, i) => slots.push({ key: `stop:${i}`, value: s.color }));
  } else {
    slots.push({ key: 'colour', value: layer.colour });
  }
  if (patterned && layer.colour2) slots.push({ key: 'colour2', value: layer.colour2 });
  if (layer.type === 'text' && (layer.strokeWidth || 0) > 0) {
    slots.push({ key: 'strokeColour', value: layer.strokeColour || '#000000' });
  }
  return slots.filter(s => normaliseRgb(s.value));
}

// Distinct colours used by `layers`, in the order they first appear in the
// list given (callers pass front-most first). Each entry carries the exact
// slots that use it, so a replace touches only those.
export function collectColours(layers) {
  const byRgb = new Map();
  for (const layer of layers) {
    for (const slot of layerSlots(layer)) {
      const rgb = normaliseRgb(slot.value);
      let entry = byRgb.get(rgb);
      if (!entry) { entry = { rgb, slots: [], layerIds: new Set() }; byRgb.set(rgb, entry); }
      entry.slots.push({ id: layer.id, key: slot.key });
      entry.layerIds.add(layer.id);
    }
  }
  return [...byRgb.values()].map(e => ({ rgb: e.rgb, slots: e.slots, layerCount: e.layerIds.size }));
}

export function countLockedColourLayers(layers) {
  return layers.filter(l => l.locked && (l.type !== 'image' || l.colourOverlay)).length;
}

// Set every slot in `slots` to `rgb6` (keeping each slot's alpha). Layers not
// named in `slots` are returned unchanged (same object), so React and the undo
// history only see the layers that really changed.
export function applyColourToSlots(layers, slots, rgb6) {
  const rgb = normaliseRgb(rgb6);
  if (!rgb || !slots.length) return layers;
  const keysById = new Map();
  for (const s of slots) {
    if (!keysById.has(s.id)) keysById.set(s.id, []);
    keysById.get(s.id).push(s.key);
  }
  let changed = false;
  const out = layers.map(layer => {
    const keys = keysById.get(layer.id);
    if (!keys) return layer;
    const next = { ...layer };
    for (const key of keys) {
      if (key.startsWith('stop:')) {
        const i = Number(key.slice(5));
        const stops = (next.gradient?.stops || []).map((s, si) => si === i ? { ...s, color: withRgb(s.color, rgb) } : s);
        next.gradient = { ...next.gradient, stops };
      } else {
        next[key] = withRgb(next[key], rgb);
      }
    }
    changed = true;
    return next;
  });
  return changed ? out : layers;
}
