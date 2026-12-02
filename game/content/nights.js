// content/nights.js — the seven nights of the Hungry Ghost festival.
// Each night: a named market street, a spawn roster and a boss on 3/5/7.

export const NIGHTS = [
  {
    n: 1, resource: 'LANTERN OIL', name: 'LANTERN ROW', boss: null,
    intro: 'The first lanterns light. Hungry things drift in.',
    roster: [['bao', 5], ['serpent', 3]],
    spawnEvery: 2.8, maxAlive: 3, speedScale: 0.75,
  },
  {
    n: 2, resource: 'DUMPLING DOUGH', name: 'DUMPLING LANE', boss: null,
    intro: 'Steam thickens. The wisps learn to split.',
    roster: [['bao', 5], ['serpent', 5], ['wisp', 5], ['mochi', 3]],
    spawnEvery: 1.9, maxAlive: 5, speedScale: 0.9,
  },
  {
    n: 3, resource: 'TEA LEAVES', name: 'TEA HOUSE CROSSING', boss: 'wok',
    intro: 'Something huge is eating the market itself.',
    roster: [['bao', 4], ['teapot', 4], ['serpent', 4], ['wisp', 4]],
    spawnEvery: 1.5, maxAlive: 5, speedScale: 1.0,
  },
  {
    n: 4, resource: 'SKEWERS', name: 'SKEWER ALLEY', boss: null,
    intro: 'Chopsticks rattle in the dark. Phantoms charge.',
    roster: [['serpent', 6], ['phantom', 5], ['soda', 5], ['mochi', 4]],
    spawnEvery: 1.2, maxAlive: 7, speedScale: 1.15,
  },
  {
    n: 5, resource: 'STEAM', name: 'STEAM BRIDGE', boss: 'feast',
    intro: 'The leftovers of a thousand feasts rise up.',
    roster: [['teapot', 5], ['wisp', 5], ['chili', 4], ['phantom', 4], ['bao', 4]],
    spawnEvery: 1.15, maxAlive: 7, speedScale: 1.2,
  },
  {
    n: 6, resource: 'WOK IRON', name: 'WOK MARKET', boss: null,
    intro: 'Every stall burns. The brutes come armored.',
    roster: [['chili', 6], ['brute', 3], ['soda', 6], ['phantom', 5], ['teapot', 4]],
    spawnEvery: 1.05, maxAlive: 8, speedScale: 1.28,
  },
  {
    n: 7, resource: 'LAST BROTH', name: 'THE LAST STALL', boss: 'order',
    intro: 'One stall still stands. The Last Order is placed.',
    roster: [['bao', 4], ['serpent', 5], ['wisp', 4], ['chili', 4], ['brute', 2]],
    spawnEvery: 1.0, maxAlive: 8, speedScale: 1.35,
  },
];

// ENDLESS MIDNIGHT: past night 7 the market never closes. Each endless
// night builds on night 7's roster — more spirits, faster spawns, higher
// speed, a rotating boss every third night — while the score runs on.
const ENDLESS_BOSSES = ['wok', 'feast', 'order'];
export function nightDef(n) {
  if (n <= NIGHTS.length) return NIGHTS[Math.max(1, n) - 1];
  const e = n - NIGHTS.length; // endless depth: 1, 2, 3, …
  const base = NIGHTS[NIGHTS.length - 1];
  const roster = base.roster.map(([type, count], i) => [type, count + Math.floor((e + i) / 2)]);
  return {
    n,
    resource: 'LAST BROTH',
    name: `ENDLESS ${e}`,
    boss: n % 3 === 0 ? ENDLESS_BOSSES[(n / 3) % 3] : null,
    intro: 'Dawn came and went. The market burns on.',
    roster,
    spawnEvery: Math.max(0.6, base.spawnEvery - 0.04 * e),
    maxAlive: Math.min(12, base.maxAlive + Math.floor(e / 3)),
    speedScale: base.speedScale + 0.05 * e,
  };
}

export function nightTotalSpirits(n) {
  return nightDef(n).roster.reduce((sum, [, count]) => sum + count, 0);
}
