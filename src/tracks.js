'use strict';

const TRACKS = [
  {
    name: 'Μπιρμπιλιανά - Κουφαλιανά', length: 2400, timeLimit: 110, halfWidth: 3.55,
    bend: z => 71 * Math.cos(z * .008) + 10 * Math.cos(z * .02) + 118 * Math.sin(z * .0031),
    elevation: z => 4.7 * Math.sin(z * .0105 - .72) + 1.1 * Math.sin(z * .026 + 1.65)
      - 7 * (1 - Math.exp(-((z / 45) ** 2))),
  },
  {
    name: 'Αφορδακιανά - Κουτσαυτιανά', length: 1550, timeLimit: 65, halfWidth: 4.1,
    bend: z => 68 * Math.sin(z * .006) + 32 * Math.sin(z * .014 - .6),
    elevation: z => 2.3 * Math.sin(z * .012) + .6 * Math.sin(z * .032),
    tint: '#e5c27b24',
  },
  {
    name: 'Σκυλουδιανά - Πηγιανά', length: 1900, timeLimit: 90, halfWidth: 3.25,
    bend: z => 35 * Math.sin(z * .019) + 56 * Math.cos(z * .008),
    elevation: z => 4.8 * Math.sin(z * .016) + 1.2 * Math.cos(z * .034 + .5),
    tint: '#294e4066',
  },
  {
    name: 'Ψαθομαριού - Ανωγυρέ', length: 2150, timeLimit: 100, halfWidth: 3.1,
    bend: z => 53 * Math.cos(z * .013) + 24 * Math.sin(z * .021 + .9),
    elevation: z => 9 * Math.sin(z * .011 - .5) + 2.6 * Math.sin(z * .026) + z * .009,
    tint: '#a2503555',
  },
  {
    name: 'Επισκοπιανά - Λαπλαγιανά', length: 2650, timeLimit: 115, halfWidth: 3.6,
    bend: z => 89 * Math.cos(z * .007 - .6) + 18 * Math.sin(z * .022) + 44 * Math.sin(z * .011),
    elevation: z => 6 * Math.sin(z * .009 + 1.4) + 1.6 * Math.cos(z * .023),
    tint: '#151c4794',
  },
];
