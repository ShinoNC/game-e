// content/bosses.js — three bosses, three phases each.
// A phase is a behaviour script: how the boss moves, attacks and summons.

export const BOSS_PHASES = {
  wok: {
    id: 'wok', name: 'THE RAVENOUS WOK', night: 3, hp: 60, radius: 58,
    color: '#E8A838', score: 5000,
    phases: [
      { name: 'FIRST SIZZLE', until: 0.66, speed: 40, attack: 'chomp', summon: null },
      { name: 'GREASE FIRE', until: 0.33, speed: 54, attack: 'spitfire', summon: 'serpent' },
      { name: 'EMPTY PAN', until: 0, speed: 70, attack: 'devour', summon: 'bao' },
    ],
    desc: 'A wok that eats minions and spits them back burning.',
    tip: 'That wok eats its own minions — starve it, then strike!',
  },
  feast: {
    id: 'feast', name: 'THE STALE FEAST', night: 5, hp: 85, radius: 64,
    color: '#8AD8C8', score: 8000,
    phases: [
      { name: 'COLD SERVING', until: 0.66, speed: 40, attack: 'aura', summon: 'mochi' },
      { name: 'SECOND HEAT', until: 0.33, speed: 56, attack: 'leftovers', summon: 'wisp' },
      { name: 'SPOILED', until: 0, speed: 72, attack: 'aura', summon: 'chili' },
    ],
    desc: 'A rotting banquet. Its aura slows; its leftovers walk.',
    tip: 'The Stale Feast gorges at the third bell — whip fast, chef!',
  },
  order: {
    id: 'order', name: 'THE LAST ORDER', night: 7, hp: 120, radius: 70,
    color: '#C9B8FF', score: 15000,
    phases: [
      { name: 'APPETIZER', until: 0.66, speed: 52, attack: 'charge', summon: 'phantom' },
      { name: 'MAIN COURSE', until: 0.33, speed: 68, attack: 'spitfire', summon: 'soda' },
      { name: 'NO DESSERT', until: 0, speed: 88, attack: 'gravity', summon: 'brute' },
    ],
    desc: 'The dark kitchen god. In its last phase, gravity flips.',
    tip: 'Gravity flips at the last course — hold onto your hat, chef!',
  },
};

export function bossDef(id) {
  return BOSS_PHASES[id] || BOSS_PHASES.wok;
}

export function bossPhaseAt(def, hpFrac) {
  for (let i = 0; i < def.phases.length; i++) {
    if (hpFrac > def.phases[i].until) return i;
  }
  return def.phases.length - 1;
}
