// content/noodles-def.js — the four living noodles the chef can sling.
// Each noodle changes the lasso: reach, speed, knockback and special rule.

export const NOODLE_DEFS = [
  {
    id: 'udon', name: 'UDON', key: '1',
    desc: 'Heavy rope. Huge knockback.',
    color: '#FFF3E0', glow: '#FFD166',
    reach: 300, throwSpeed: 1250, whipDamage: 2, knockback: 560,
    catchRadius: 30, segments: 8, thickness: 9,
    special: 'heavy',
  },
  {
    id: 'somen', name: 'SOMEN', key: '2',
    desc: 'Long and fast. Snags from afar.',
    color: '#F6E7C8', glow: '#57E6C4',
    reach: 430, throwSpeed: 1650, whipDamage: 1, knockback: 320,
    catchRadius: 26, segments: 10, thickness: 5,
    special: 'long',
  },
  {
    id: 'ramen', name: 'RAMEN', key: '3',
    desc: 'Bouncy curls. Catches two spirits.',
    color: '#FFD166', glow: '#FF9E4A',
    reach: 340, throwSpeed: 1350, whipDamage: 1, knockback: 400,
    catchRadius: 34, segments: 8, thickness: 7,
    special: 'double',
  },
  {
    id: 'cellophane', name: 'CELLOPHANE', key: '4',
    desc: 'Glass noodle. Lightning chains between caught spirits.',
    color: '#BFF6FF', glow: '#7FE3FF',
    reach: 360, throwSpeed: 1450, whipDamage: 1, knockback: 300,
    catchRadius: 28, segments: 9, thickness: 4,
    special: 'lightning',
  },
];

export function noodleById(id) {
  return NOODLE_DEFS.find((n) => n.id === id) || NOODLE_DEFS[0];
}
