// The nose points down the sheet, so the car's left is on the right.
// Ferrari 488 GTE
const left = [
  [[2131, 1862], [2200, 1819]],
  [[2390, 1775], [2450, 1787], [2587, 1846], [2675, 1894], [2702, 1987], [2700, 2100], [2685, 2375], [2672, 2625], [2669, 2756]],
];
// The roof and its front pillar touch the side.
const touch = [
  [[2160, 2500], [2167, 2640], [2167, 2700], [2163, 2760]],
  [[1926, 1316], [1941, 1350], [1953, 1374], [1969, 1402], [1978, 1417], [1990, 1445]],
];
const right = left.map((l) => l.map(([x, y]) => [2885 - x, y]));

export default {
  psd: 'Template_GTE_Ferrari488.psd',
  guide: 'public/lmutemplates/Ferrari488GTE_UV.webp',
  // Shut lines the car model does not split on.
  cuts: [...left, ...right],
  gaps: [[2220, 1500], [665, 1500]], // rear side windows
  walls: [...touch, ...touch.map((l) => l.map(([x, y]) => [2885 - x, y]))],
  folders: {
    Front: [
      ['Bonnet', 945, 2840],
      ['Front bumper', 417, 3662],
      ['Front splitter', 3148, 2972],
    ],
    Top: [
      ['Roof', 1443, 1800],
    ],
    'Left side': [
      ['Left door', 2500, 2300],
      ['Left rear quarter', 2250, 812],
      ['Left front wing', 2193, 3103],
      ['Left side skirt', 2821, 1771],
    ],
    'Right side': [
      ['Right door', 385, 2300],
      ['Right rear quarter', 635, 812],
      ['Right front wing', 627, 3103],
      ['Right side skirt', 67, 1785],
    ],
    Rear: [
      ['Rear deck', 1404, 521],
      ['Rear bumper', 1319, 80],
      ['Rear wing', 3618, 207],
    ],
  },
};
