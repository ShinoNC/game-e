// content/spirits.js — the nine hungry spirits of the night market.
// Each type is one behaviour: speed, bulk, score value and its trick.

export const SPIRIT_TYPES = {
  bao: {
    id: 'bao', name: 'Bao Bao', hp: 3, speed: 42, radius: 26, score: 150,
    color: '#F6E7C8', behaviour: 'drift', desc: 'Slow bun tank. Soaks hits.',
  },
  teapot: {
    id: 'teapot', name: 'Teapot Imp', hp: 2, speed: 58, radius: 20, score: 200,
    color: '#8AD8C8', behaviour: 'shooter', desc: 'Spits steam puffs at the chef.',
  },
  serpent: {
    id: 'serpent', name: 'Skewer Serpent', hp: 1, speed: 128, radius: 17, score: 180,
    color: '#FFB35C', behaviour: 'zigzag', desc: 'Fast zigzag on a skewer.',
  },
  wisp: {
    id: 'wisp', name: 'Wok Wisp', hp: 2, speed: 72, radius: 19, score: 220,
    color: '#A8F0E0', behaviour: 'splitter', desc: 'Splits into two wisplets when slurped.',
  },
  mochi: {
    id: 'mochi', name: 'Mochi Blob', hp: 2, speed: 50, radius: 22, score: 160,
    color: '#FFD9E8', behaviour: 'sticky', desc: 'Sticky. Slows the chef on touch.',
  },
  phantom: {
    id: 'phantom', name: 'Chopstick Phantom', hp: 2, speed: 66, radius: 18, score: 240,
    color: '#C9B8FF', behaviour: 'charger', desc: 'Telegraphs, then charges in a line.',
  },
  soda: {
    id: 'soda', name: 'Soda Spirit', hp: 1, speed: 96, radius: 16, score: 190,
    color: '#7FE3FF', behaviour: 'bouncer', desc: 'Bounces wildly off stalls and walls.',
  },
  chili: {
    id: 'chili', name: 'Chili Demon', hp: 2, speed: 78, radius: 19, score: 260,
    color: '#FF7A5C', behaviour: 'burner', desc: 'Leaves a burning trail behind it.',
  },
  brute: {
    id: 'brute', name: 'Bun Brute', hp: 5, speed: 38, radius: 30, score: 400,
    color: '#E8C98A', behaviour: 'armored', desc: 'Armored bun. Only a wall-sling cracks it.',
  },
};

export const SPIRIT_IDS = Object.keys(SPIRIT_TYPES);

export function spiritDef(id) {
  return SPIRIT_TYPES[id] || SPIRIT_TYPES.bao;
}
