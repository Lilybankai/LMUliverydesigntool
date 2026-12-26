// Aston Martin Vantage GT3. Each name points at one spot inside its piece on the
// 4096px texture. The car's left side is the lower half of the sheet.
// Pieces not listed here go in "Other" as "Part <n>", matching the numbered sheet.
const left = [[2520, 3168], [2535, 3240], [2548, 3330], [2540, 3400], [2515, 3500], [2478, 3600], [2459, 3640], [2431, 3700], [2412, 3740], [2383, 3796]];
const right = left.map(([x, y]) => [x, 4947 - y]);

export default {
  psd: 'Template_GT3_AstonMartinVantage_2025.psd',
  guide: 'public/lmutemplates/AstonMartinVantage_2025_UV.webp',
  // Door shut lines, then where the roof rails meet the rear quarters.
  cuts: [left, right, [[2744, 2934], [2728, 3014]], [[2744, 2013], [2728, 1933]]],
  folders: {
    Front: [
      ['Bonnet', 1060, 1714],
      ['Front bumper', 1087, 83],
      ['Grille surround', 996, 328],
      ['Front splitter', 162, 1758],
      ['Left bonnet vent', 865, 2876],
      ['Right bonnet vent', 865, 2064],
    ],
    Top: [
      ['Roof', 1977, 2108],
      ['Sunstrip', 3228, 3914],
      ['Windscreen cowl', 1372, 2385],
      ['Rear window panel', 2808, 2446],
    ],
    'Left side': [
      ['Left door', 1587, 3283],
      ['Left front wing', 1187, 3431],
      ['Left front wing lower', 1320, 3788],
      ['Left rear quarter', 2959, 3037],
      ['Left roof rail', 2639, 2967],
      ['Left quarter window', 1548, 2969],
      ['Left side skirt', 2327, 3916],
      ['Left mirror', 90, 3419],
    ],
    'Right side': [
      ['Right door', 1643, 1189],
      ['Right front wing', 1196, 1292],
      ['Right front wing lower', 1323, 1134],
      ['Right rear quarter', 2960, 1610],
      ['Right roof rail', 2617, 1977],
      ['Right quarter window', 1672, 1975],
      ['Right side skirt', 1637, 974],
      ['Right mirror', 96, 1499],
    ],
    Rear: [
      ['Boot lid', 3039, 2186],
      ['Boot lip', 3382, 2252],
      ['Rear bumper', 3663, 1748],
      ['Rear centre panel', 3985, 2318],
      ['Rear wing', 2774, 147],
      ['Rear wing flap', 2690, 28],
      ['Rear wing endplate 1', 2779, 791],
      ['Rear wing endplate 2', 3105, 791],
      ['Rear wing endplate inner 1', 3453, 791],
      ['Rear wing endplate inner 2', 3796, 792],
      ['Rear wing support 1', 2211, 219],
      ['Rear wing support 2', 2323, 194],
      ['Rear wing support 3', 2453, 315],
      ['Rear wing support 4', 2559, 251],
    ],
  },
};
