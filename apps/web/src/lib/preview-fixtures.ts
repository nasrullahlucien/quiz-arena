/**
 * M1 UI Shell Preview Fixtures (Explicitly for Design System & Interactive Shell QA only —
 * NOT used as real competition data. Real data connects in M2–M4.)
 */
export const SAMPLE_ROUND1_QUESTION = {
  number: 4,
  total: 15,
  points: 10,
  subject: 'Physics / ฟิสิกส์',
  prompt:
    'วัตถุมวล $m = 2\\text{ kg}$ เคลื่อนที่ด้วยความเร็ว $v = 5\\text{ m/s}$ พลังงานจลน์จากสมการ $E_k = \\frac{1}{2}mv^2$ มีค่าเท่าใด?',
  options: [
    { key: 'A', text: '$10\\text{ J}$' },
    { key: 'B', text: '$25\\text{ J}$' },
    { key: 'C', text: '$50\\text{ J}$' },
    { key: 'D', text: '$100\\text{ J}$' },
  ],
  correctKey: 'B',
  explanation: 'แทนค่า $E_k = \\frac{1}{2}(2)(5)^2 = 25\\text{ J}$',
};

export const SAMPLE_ROUND2_QUESTION = {
  number: 2,
  total: 10,
  points: 20,
  subject: 'Mathematics / คณิตศาสตร์',
  prompt:
    'จงหาค่าของอินทิกรัลจำกัดเขต $$\\int_{0}^{2} (3x^2 + 2x)\\,dx$$',
  referenceAnswer: '$[x^3 + x^2]_0^2 = 8 + 4 = 12$',
};

export const SAMPLE_LEADERBOARD = [
  { rank: 1, delta: 1, teamName: 'Alpha Science A', institution: 'MWIT', r1: 140, r2: 80, total: 220 },
  { rank: 2, delta: -1, teamName: 'Quantum Minds', institution: 'Triam Udom', r1: 130, r2: 60, total: 190 },
  { rank: 3, delta: 2, teamName: 'Euler Squad', institution: 'Suankularb', r1: 120, r2: 60, total: 180 },
  { rank: 4, delta: 0, teamName: 'Photon Riders', institution: 'KVIS', r1: 110, r2: 40, total: 150 },
  { rank: 5, delta: -2, teamName: 'Vector Force', institution: 'Bodindecha', r1: 100, r2: 40, total: 140 },
];
