// Mercedes AMG LMGT3
const left = [
  [[988, 2691], [1132, 2732], [1286, 2766], [1468, 2786], [1650, 2797], [1923, 2812], [2014, 2812], [2086, 2793]], // bonnet / wing
  [[2214, 2848], [2150, 2897], [2105, 2964], [2086, 3014]], // wing / door
  [[2929, 2876], [2990, 2960], [2998, 3047], [2962, 3160]], // door / quarter
];
const right = left.map((l) => l.map(([x, y]) => [x, 4498 - y]));

export default {
  psd: 'Template_GT3_MercedesAMG_2025.psd',
  guide: 'public/lmutemplates/MercedesAMG_2025_UV.webp',
  gap: 14, // this guide's background is dark grey, like its carbon
  minGap: 6000,
  cuts: [...left, ...right],
  walls: [[[833, 2028], [825, 2150], [824, 2250], [825, 2350], [833, 2470]]], // bumper touches bonnet
  folders: {
    Front: [
      ['Front splitter', 113, 1710],
      ['Bonnet', 1400, 2350],
      ['Front bumper', 760, 2400],
    ],
    Top: [
      ['Roof', 430, 3308],
      ['Sunstrip', 244, 3220],
    ],
    'Left side': [
      ['Left door', 2500, 3150],
      ['Left front wing', 1800, 2900],
      ['Left rear quarter', 3350, 2950],
      ['Left side skirt', 1735, 3345],
      ['Left window surround', 2655, 2620],
      ['Left quarter window', 3063, 2759],
    ],
    'Right side': [
      ['Right door', 2500, 1348],
      ['Right front wing', 1800, 1598],
      ['Right rear quarter', 3350, 1548],
      ['Right side skirt', 2631, 1052],
      ['Right window surround', 2315, 1681],
      ['Right quarter window', 3016, 1699],
    ],
    Rear: [
      ['Boot lid', 3719, 1938],
      ['Rear window frame', 1431, 3960],
      ['Rear panel', 3985, 2070],
      ['Rear bumper', 1049, 133],
      ['Rear wing 1', 802, 668],
      ['Rear wing 2', 2220, 689],
      ['Rear wing endplate 1', 3651, 421],
      ['Rear wing endplate 2', 3850, 421],
      ['Rear wing endplate 3', 3634, 779],
      ['Rear wing endplate 4', 3825, 772],
    ],
  },
};
