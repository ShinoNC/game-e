// content/noodles-def.js — the four living noodles the chef can sling.
// Each noodle changes the lasso: reach, speed, knockback and special rule.
// The four are deliberately far apart: UDON is a slow heavy hammer,
// SOMEN a long fast snare, RAMEN a wide double-grip, CELLOPHANE a
// lightning conductor. Every spirit type is weak to exactly one noodle.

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
    color: '#F6E7C8', glow: '#57E6C4',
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
    color: '#BFF6FF', glow: '#7FE3FF',
    reach: 380, throwSpeed: 1500, whipDamage: 1, knockback: 280,
    catchRadius: 30, segments: 9, thickness: 4, whipTime: 0.34,
    special: 'lightning',
  },
];

export function noodleById(id) {
  return NOODLE_DEFS.find((n) => n.id === id) || NOODLE_DEFS[0];
}
