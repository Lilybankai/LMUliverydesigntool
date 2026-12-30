// Porsche 911 RSR GTE
const left = [[2835, 3228], [2875, 3325], [2885, 3400], [2863, 3500], [2819, 3588], [2778, 3662]];
const pillar = [[1870, 3247], [1935, 3246], [2010, 3244]]; // its foot touches the door
const right = left.map(([x, y]) => [x, 4821 - y]);

export default {
  psd: 'Template_GTE_PorscheRSR.psd',
  guide: 'public/lmutemplates/Porsche911RSRGTE_UV.webp',
  // Shut lines the car model does not split on.
  cuts: [left, right],
  walls: [pillar, pillar.map(([x, y]) => [x, 4821 - y])],
  folders: {
    Front: [
      ['Bonnet', 1347, 1905],
      ['Front bumper', 121, 1906],
    ],
    Top: [
      ['Roof', 3271, 2071],
    ],
    'Left side': [
      ['Left door', 2200, 3500],
      ['Left rear quarter', 3400, 3300],
      ['Left front wing', 1098, 3104],
      ['Left quarter window', 3014, 3082],
      ['Left side skirt', 3395, 3766],
    ],
    'Right side': [
      ['Right door', 2200, 1321],
      ['Right rear quarter', 3400, 1521],
      ['Right front wing', 1591, 1446],
      ['Right quarter window', 3014, 1726],
      ['Right side skirt', 2643, 914],
    ],
    Rear: [
      ['Rear window louvre', 2445, 2085],
      ['Engine cover', 1859, 2001],
      ['Rear bumper', 1019, 137],
      ['Rear wing 1', 2666, 81],
      ['Rear wing 2', 2662, 399],
      ['Rear wing endplate 1', 534, 951],
      ['Rear wing endplate 2', 600, 1107],
      ['Rear wing endplate 3', 615, 1509],
      ['Rear wing endplate 4', 564, 1659],
    ],
  },
};
