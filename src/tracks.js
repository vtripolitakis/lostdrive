'use strict';

// Distances from the start in metres, aligned to the 3 m road segments.
// Shrines are on the left (-1) or right (+1) shoulder.
const TRACKS = [
  {
    name: 'Μπιρμπιλιανά - Κουφαλιανά', length: 2400, timeLimit: 110, halfWidth: 3.55,
    bollards: [[108, 348], [966, 1230], [1860, 2100]],
    shrines: { 144: 1, 432: -1, 621: 1, 1086: -1, 1545: 1, 2001: -1, 2196: 1 },
    bend: z => 71 * Math.cos(z * .008) + 10 * Math.cos(z * .02) + 118 * Math.sin(z * .0031),
    elevation: z => 4.7 * Math.sin(z * .0105 - .72) + 1.1 * Math.sin(z * .026 + 1.65)
      - 7 * (1 - Math.exp(-((z / 45) ** 2))),
  },
  {
    name: 'Αφορδακιανά - Κουτσαυτιανά', length: 1550, timeLimit: 65, halfWidth: 4.1,
    bollards: [[66, 294], [690, 960]],
    shrines: { 135: 1, 564: 1, 798: -1, 1038: 1, 1449: 1 },
    bend: z => 68 * Math.sin(z * .006) + 32 * Math.sin(z * .014 - .6),
    elevation: z => 2.3 * Math.sin(z * .012) + .6 * Math.sin(z * .032),
    tint: '#e5c27b24',
  },
  {
    name: 'Σκυλουδιανά - Πηγιανά', length: 1900, timeLimit: 90, halfWidth: 3.25,
    bollards: [[150, 402], [618, 894], [1266, 1494]],
    shrines: { 54: 1, 228: -1, 546: -1, 720: 1, 1209: -1, 1383: 1, 1704: 1 },
    bend: z => 35 * Math.sin(z * .019) + 56 * Math.cos(z * .008),
    elevation: z => 4.8 * Math.sin(z * .016) + 1.2 * Math.cos(z * .034 + .5),
    tint: '#294e4066',
  },
  {
    name: 'Ψαθομαριού - Ανωγυρέ', length: 2150, timeLimit: 100, halfWidth: 3.1,
    bollards: [[90, 330], [672, 960], [1548, 1812]],
    shrines: { 168: -1, 576: 1, 741: -1, 912: 1, 1080: -1, 1482: 1, 1653: -1, 1824: 1 },
    bend: z => 53 * Math.cos(z * .013) + 24 * Math.sin(z * .021 + .9),
    elevation: z => 9 * Math.sin(z * .011 - .5) + 2.6 * Math.sin(z * .026) + z * .009,
    tint: '#a2503555',
  },
  {
    name: 'Επισκοπιανά - Λαπλαγιανά', length: 2650, timeLimit: 115, halfWidth: 3.6,
    bollards: [[348, 600], [1092, 1368], [1644, 1884], [2100, 2352]],
    shrines: { 54: 1, 465: -1, 630: 1, 894: 1, 1188: 1, 1599: -1, 1770: 1, 2181: -1, 2340: 1 },
    bend: z => 89 * Math.cos(z * .007 - .6) + 18 * Math.sin(z * .022) + 44 * Math.sin(z * .011),
    elevation: z => 6 * Math.sin(z * .009 + 1.4) + 1.6 * Math.cos(z * .023),
    tint: '#151c4794',
  },
];
