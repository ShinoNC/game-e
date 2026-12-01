// content/nights.js — the seven nights of the Hungry Ghost festival.
// Each night: a named market street, a spawn roster and a boss on 3/5/7.

export const NIGHTS = [
  {
    n: 1, resource: 'LANTERN OIL', name: 'LANTERN ROW', boss: null,
    intro: 'The first lanterns light. Hungry things drift in.',
    roster: [['bao', 6], ['serpent', 4]],
    spawnEvery: 1.5, maxAlive: 5, speedScale: 1.0,
  },
  {
    n: 2, resource: 'DUMPLING DOUGH', name: 'DUMPLING LANE', boss: null,
    intro: 'Steam thickens. The wisps learn to split.',
    roster: [['bao', 5], ['serpent', 5], ['wisp', 5], ['mochi', 3]],
    spawnEvery: 1.35, maxAlive: 6, speedScale: 1.05,
  },
  {
    n: 3, resource: 'TEA LEAVES', name: 'TEA HOUSE CROSSING', boss: 'wok',
    intro: 'Something huge is eating the market itself.',
    roster: [['bao', 4], ['teapot', 4], ['serpent', 4], ['wisp', 4]],
    spawnEvery: 1.3, maxAlive: 6, speedScale: 1.1,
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

export function nightDef(n) {
  return NIGHTS[Math.min(NIGHTS.length, Math.max(1, n)) - 1];
}

export function nightTotalSpirits(n) {
  return nightDef(n).roster.reduce((sum, [, count]) => sum + count, 0);
}
