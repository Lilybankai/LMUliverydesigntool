// Porsche 911 GT3 R (2026)
const left = [[2638, 3356], [2668, 3415], [2694, 3479], [2691, 3562], [2662, 3644], [2615, 3726], [2550, 3803], [2456, 3850], [2256, 3879], [2021, 3888], [1715, 3888], [1699, 3826], [1689, 3656], [1694, 3538], [1721, 3468], [1785, 3364]];
const right = left.map(([x, y]) => [x, 5229 - y]);

export default {
  psd: 'Template_GT3_Porsche911LMGT3R_2026.psd',
  guide: 'public/lmutemplates/Porsche911LMGT3R_2026_UV.webp',
  // Shut lines the car model does not split on.
  cuts: [left, right],
  folders: {
    Front: [
      ['Bonnet', 1519, 2286],
      ['Front wings', 910, 1847],
      ['Front bumper', 419, 1700],
      ['Front splitter', 2923, 1108],
    ],
    Top: [
      ['Roof', 2195, 2306],
    ],
    'Left side': [
      ['Left door', 2000, 3650],
      ['Left rear quarter', 3200, 3350],
    ],
    'Right side': [
      ['Right door', 2000, 1579],
      ['Right rear quarter', 3200, 1879],
    ],
    Rear: [
      ['Engine lid', 3573, 2486],
      ['Rear deck', 3868, 2259],
      ['Rear bumper', 2093, 202],
      ['Rear diffuser', 689, 484],
      ['Rear wing 1', 2767, 84],
      ['Rear wing 2', 2776, 438],
      ['Rear wing support 1', 532, 993],
      ['Rear wing support 2', 1020, 714],
      ['Rear wing endplate 1', 2352, 202],
      ['Rear wing endplate 2', 2561, 217],
      ['Rear wing endplate 3', 2348, 553],
      ['Rear wing endplate 4', 2565, 538],
    ],
  },
};
