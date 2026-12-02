// content/spirits.js — the nine hungry spirits of the night market.
// Each type is one behaviour: speed, bulk, score value and its trick.
// Every spirit is weak to exactly one noodle (weakTo): the counter noodle
// deals full whip damage, any other noodle deals one less (min 0; the
// spirit shudders and its counter badge pulses). Fast spirits are hard
// to catch without SOMEN; the slippery
// Soda Spirit slides off every noodle except RAMEN's curls.

export const SPIRIT_TYPES = {
  bao: {
    id: 'bao', name: 'Bao Bao', hp: 5, speed: 42, radius: 26, score: 150,
    color: '#F6E7C8', behaviour: 'drift', weakTo: 'udon',
    desc: 'Slow bun tank. Only heavy UDON hits crack it fast.',
  },
  teapot: {
    id: 'teapot', name: 'Teapot Imp', hp: 3, speed: 58, radius: 20, score: 200,
    color: '#8AD8C8', behaviour: 'shooter', weakTo: 'somen',
    desc: 'Spits steam from range. SOMEN reaches it first.',
  },
  serpent: {
    id: 'serpent', name: 'Skewer Serpent', hp: 2, speed: 128, radius: 17, score: 180,
    color: '#FFB35C', behaviour: 'zigzag', weakTo: 'somen', fast: true,
    desc: 'Fast zigzag. Only SOMEN is quick and long enough.',
  },
  wisp: {
    id: 'wisp', name: 'Wok Wisp', hp: 3, speed: 72, radius: 19, score: 220,
    color: '#A8F0E0', behaviour: 'splitter', weakTo: 'cellophane',
    desc: 'Splits in two. CELLOPHANE lightning zaps both halves.',
  },
  mochi: {
    id: 'mochi', name: 'Mochi Blob', hp: 3, speed: 50, radius: 22, score: 160,
    color: '#FFD9E8', behaviour: 'sticky', weakTo: 'ramen',
    desc: 'Sticky blob. RAMEN curls are the only grip it cannot gum up.',
  },
  phantom: {
    id: 'phantom', name: 'Chopstick Phantom', hp: 4, speed: 66, radius: 18, score: 240,
    color: '#C9B8FF', behaviour: 'charger', weakTo: 'udon',
    desc: 'Charges in a line. UDON knockback stops the charge cold.',
  },
  soda: {
    id: 'soda', name: 'Soda Spirit', hp: 2, speed: 96, radius: 16, score: 190,
    color: '#7FE3FF', behaviour: 'bouncer', weakTo: 'ramen', fast: true, slippery: true,
    desc: 'Slippery fizz. Slides off every noodle except RAMEN.',
  },
  chili: {
    id: 'chili', name: 'Chili Demon', hp: 3, speed: 78, radius: 19, score: 260,
    color: '#FF7A5C', behaviour: 'burner', weakTo: 'cellophane',
    desc: 'Burning trail. Glass CELLOPHANE does not burn — it conducts.',
  },
  brute: {
    id: 'brute', name: 'Bun Brute', hp: 6, speed: 38, radius: 30, score: 400,
    color: '#E8C98A', behaviour: 'armored', weakTo: 'udon',
    desc: 'Armored bun. Only UDON whips or a wall-sling crack it.',
  },
};

export const SPIRIT_IDS = Object.keys(SPIRIT_TYPES);

export function spiritDef(id) {
  return SPIRIT_TYPES[id] || SPIRIT_TYPES.bao;
}
