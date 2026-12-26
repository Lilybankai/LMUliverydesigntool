// McLaren 720 EVO LMGT3

// Each door touches its rear quarter at the shut line.
const right = [[1814, 657], [1873, 736], [1909, 768], [1968, 836], [2014, 900], [2064, 977], [2100, 1045], [2115, 1114], [2125, 1191], [2127, 1215]];
const left = right.map(([x, y]) => [x, 3863 - y]);

export default {
  psd: 'Template_GT3_McLaren720EVO_2025.psd',
  guide: 'public/lmutemplates/McLaren720EVO_2025_UV.webp',
  walls: [left, right],
  folders: {
    Front: [
      ['Bonnet and front wings', 510, 1198],
      ['Front splitter', 1340, 3795],
    ],
    Top: [
      ['Roof centre', 1797, 1939],
      ['Windscreen cowl', 1225, 2227],
    ],
    'Left side': [
      ['Left door', 1600, 2850],
      ['Left rear quarter', 2400, 2850],
      ['Left roof panel', 1985, 2086],
      ['Left roof rail', 2094, 2321],
      ['Left rear pillar', 2333, 2361],
      ['Left side intake', 2262, 3179],
      ['Left display panel', 864, 3006],
    ],
    'Right side': [
      ['Right door', 1600, 1013],
      ['Right rear quarter', 2400, 1013],
      ['Right roof panel', 1859, 1646],
      ['Right roof rail', 2136, 1547],
      ['Right rear pillar', 2468, 1526],
      ['Right side intake', 2413, 621],
      ['Right display panel', 864, 774],
    ],
    Rear: [
      ['Engine cover', 2353, 1658],
      ['Rear deck', 3404, 1659],
      ['Rear bumper', 3748, 1270],
      ['Rear wing 1', 2637, 3581],
      ['Rear wing 2', 2637, 3862],
      ['Rear wing endplate 1', 2434, 3558],
      ['Rear wing endplate 2', 2438, 3854],
      ['Rear wing endplate 3', 3861, 3548],
      ['Rear wing endplate 4', 3860, 3840],
    ],
  },
};
