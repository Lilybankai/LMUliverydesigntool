// Aston Martin Vantage GTE
const left = [[2562, 3299], [2594, 3399], [2594, 3501], [2568, 3604], [2523, 3706], [2440, 3847]];
const right = left.map(([x, y]) => [x, 5168 - y]);

export default {
  psd: 'Template_GTE_AstonMartinVantage.psd',
  guide: 'public/lmutemplates/AstonMartinVantageGTE_UV.webp',
  // Shut lines the car model does not split on.
  cuts: [left, right],
  walls: [[[1600, 3469], [1588, 3565], [1573, 3668], [1569, 3770], [1583, 3886]]], // left front wing and door touch
  folders: {
    Front: [
      ['Bonnet', 1147, 1809],
      ['Front bumper', 326, 1908],
    ],
    Top: [
      ['Roof', 1760, 2239],
    ],
    'Left side': [
      ['Left front wing', 1400, 3720],
      ['Left door', 2000, 3600],
      ['Left rear quarter', 2850, 3450],
      ['Left side skirt', 1645, 3959],
    ],
    'Right side': [
      ['Right door', 2000, 1568],
      ['Right rear quarter', 2850, 1718],
      ['Right front wing', 1373, 1430],
      ['Right side skirt', 1813, 1166],
    ],
    Rear: [
      ['Boot lid', 3296, 2307],
      ['Rear window panel', 2989, 2454],
      ['Rear bumper', 3720, 1812],
      ['Rear wing', 3637, 359],
    ],
  },
};
