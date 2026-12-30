// Porsche 911 LMGT3
const left = [[2638, 3356], [2668, 3415], [2694, 3479], [2691, 3562], [2662, 3644], [2615, 3726], [2550, 3803], [2456, 3850], [2256, 3879], [2021, 3888], [1715, 3888], [1699, 3826], [1689, 3656], [1694, 3538], [1721, 3468], [1785, 3364]];
const right = left.map(([x, y]) => [x, 5227 - y]);

export default {
  psd: 'Template_GT3_Porsche911LMGT3R_2025.psd',
  guide: 'public/lmutemplates/Porsche911LMGT3R_2025_UV.webp',
  // Shut lines the car model does not split on.
  cuts: [left, right],
  folders: {
    Front: [
      ['Bonnet', 1423, 2285],
      ['Front wings', 910, 1846],
      ['Front bumper', 419, 1699],
      ['Front splitter', 2923, 1107],
    ],
    Top: [
      ['Roof', 2195, 2305],
    ],
    'Left side': [
      ['Left door', 2000, 3650],
      ['Left rear quarter', 3200, 3350],
    ],
    'Right side': [
      ['Right door', 2000, 1577],
      ['Right rear quarter', 3200, 1877],
    ],
    Rear: [
      ['Engine lid', 3573, 2485],
      ['Rear deck', 3868, 2258],
      ['Rear bumper', 2093, 201],
      ['Rear diffuser', 689, 483],
      ['Rear wing 1', 2767, 83],
      ['Rear wing 2', 2776, 437],
      ['Rear wing support 1', 95, 707],
      ['Rear wing support 2', 1020, 713],
      ['Rear wing endplate 1', 2352, 201],
      ['Rear wing endplate 2', 2561, 216],
      ['Rear wing endplate 3', 2348, 552],
      ['Rear wing endplate 4', 2565, 537],
    ],
  },
};
