// content/noodles-def.js — the living noodles the chef can sling.
// Each noodle changes the lasso: reach, speed, knockback and special rule.
// The four are deliberately far apart: UDON is a slow heavy hammer,
// SOMEN a long fast snare, RAMEN a wide double-grip, CELLOPHANE a
// lightning conductor. Every spirit type is weak to exactly one noodle.
// Three medal unlocks (keys 5–7) ride on a base noodle's counter slot
// via countsAs — the counter law reads the effective id, so WHISK
// catches what RAMEN catches, TETHER what CELLOPHANE catches, LAVA
// what UDON catches — with a wider whip, a longer chain, a fire trail.

export const NOODLE_DEFS = [
  {
    id: 'udon', name: 'UDON', key: '1',
    desc: 'Heavy rope. Cracks armor, huge knockback.',
    tag: 'HEAVY · DMG 3',
    color: '#FFF3E0', glow: '#FFD166',
    reach: 260, throwSpeed: 1050, whipDamage: 3, knockback: 820,
    catchRadius: 30, segments: 8, thickness: 11, whipTime: 0.5,
    special: 'heavy',
  },
  {
    id: 'somen', name: 'SOMEN', key: '2',
    desc: 'Long and fast. Snags quick spirits from afar.',
    tag: 'LONG · FAST',
    color: '#F6E7C8', glow: '#4AC8FF',
    reach: 480, throwSpeed: 1900, whipDamage: 1, knockback: 240,
    catchRadius: 24, segments: 10, thickness: 4, whipTime: 0.3,
    special: 'long',
  },
  {
    id: 'ramen', name: 'RAMEN', key: '3',
    desc: 'Bouncy curls. Catches two, grips slippery spirits.',
    tag: 'CATCH ×2',
    color: '#FFD166', glow: '#FF9E4A',
    reach: 340, throwSpeed: 1350, whipDamage: 1, knockback: 380,
    catchRadius: 42, segments: 8, thickness: 7, whipTime: 0.38,
    special: 'double',
  },
  {
    id: 'cellophane', name: 'CELLOPHANE', key: '4',
    desc: 'Glass noodle. Lightning chains through crowds.',
    tag: 'LIGHTNING',
    color: '#E3D4FF', glow: '#C48CFF',
    reach: 380, throwSpeed: 1500, whipDamage: 1, knockback: 280,
    catchRadius: 30, segments: 9, thickness: 4, whipTime: 0.34,
    special: 'lightning',
  },
  {
    id: 'whisk', name: 'WHISK', key: '5', countsAs: 'ramen', medals: 8,
    desc: 'A wire whisk lasso. Catches like RAMEN, whips a wide arc.',
    tag: 'WIDE WHIP',
    color: '#FFE8B0', glow: '#FFC24A',
    reach: 320, throwSpeed: 1300, whipDamage: 1, knockback: 300,
    catchRadius: 48, segments: 8, thickness: 6, whipTime: 0.4, whipRadius: 70,
    special: 'aoe',
  },
  {
    id: 'tether', name: 'TETHER', key: '6', countsAs: 'cellophane', medals: 14,
    desc: 'A braided glass tether. Lightning leaps to five spirits.',
    tag: 'CHAIN ×5',
    color: '#D8F4FF', glow: '#4AC8FF',
    reach: 400, throwSpeed: 1600, whipDamage: 1, knockback: 260,
    catchRadius: 30, segments: 9, thickness: 4, whipTime: 0.34, chainTargets: 5,
    special: 'tether',
  },
  {
    id: 'lava', name: 'LAVA', key: '7', countsAs: 'udon', medals: 20,
    desc: 'A molten rope. Cracks armor like UDON, burns the crowd.',
    tag: 'LAVA · DMG 3',
    color: '#FFD9C4', glow: '#FF7A3C',
    reach: 270, throwSpeed: 1100, whipDamage: 3, knockback: 700,
    catchRadius: 30, segments: 8, thickness: 10, whipTime: 0.48,
    special: 'lava',
  },
];

export function noodleById(id) {
  return NOODLE_DEFS.find((n) => n.id === id) || NOODLE_DEFS[0];
}
