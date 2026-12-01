// content/recipes.js — eighteen recipes, drafted pick-1-of-3 between nights.
// Each recipe is a permanent modifier for the run, with a flavour line, a
// rarity tier and a tip cost. Three set bonuses reward themed drafting.

export const RECIPES = [
  { id: 'chili-oil', name: 'CHILI OIL', icon: 'flame', rarity: 'COMMON', cost: 450, desc: 'Noodles burn. +1 whip damage.', flavor: 'The rope smokes where it lands.', mod: { whipDamage: 1 } },
  { id: 'golden-broth', name: 'GOLDEN BROTH', icon: 'bowl', rarity: 'RARE', cost: 900, desc: '+50% broth meter and splash damage.', flavor: 'Stock so rich it glows.', mod: { brothMax: 1.5, splashDamage: 1 } },
  { id: 'spring-onion', name: 'SPRING ONION COIL', icon: 'coil', rarity: 'COMMON', cost: 400, desc: '+18% noodle reach.', flavor: 'Green rings, longer throws.', mod: { reach: 1.18 } },
  { id: 'sesame-armor', name: 'SESAME ARMOR', icon: 'shield', rarity: 'EPIC', cost: 1500, desc: 'Block one hit every night.', flavor: 'Toasted seeds, iron nerves.', mod: { armor: 1 } },
  { id: 'vinegar-flash', name: 'VINEGAR FLASH', icon: 'flash', rarity: 'RARE', cost: 850, desc: 'Slow-mo for 1s when a spirit nears you.', flavor: 'A sour blink of time.', mod: { slowmo: 1 } },
  { id: 'star-anise', name: 'STAR ANISE', icon: 'star', rarity: 'RARE', cost: 800, desc: '+25% score from every slurp.', flavor: 'Eight points of profit.', mod: { scoreMult: 1.25 } },
  { id: 'ginger-snap', name: 'GINGER SNAP', icon: 'snap', rarity: 'COMMON', cost: 420, desc: 'Dash recharges 40% faster.', flavor: 'Heat in the heels.', mod: { dashCd: 0.6 } },
  { id: 'five-spice', name: 'FIVE SPICE', icon: 'spice', rarity: 'COMMON', cost: 480, desc: 'Chains last 1s longer.', flavor: 'Five flavours, one long fuse.', mod: { chainWindow: 1 } },
  { id: 'bamboo-steamer', name: 'BAMBOO STEAMER', icon: 'steamer', rarity: 'COMMON', cost: 460, desc: 'Broth splash slows twice as long.', flavor: 'Steam that remembers.', mod: { slowDur: 2 } },
  { id: 'soy-glaze', name: 'SOY GLAZE', icon: 'glaze', rarity: 'COMMON', cost: 440, desc: 'Slinged spirits fly 30% faster.', flavor: 'Slick, dark, gone.', mod: { slingSpeed: 1.3 } },
  { id: 'peanut-crunch', name: 'PEANUT CRUNCH', icon: 'crunch', rarity: 'COMMON', cost: 430, desc: 'Whip hits crack for +1 knockback tier.', flavor: 'Every swing crunches.', mod: { knockback: 1.5 } },
  { id: 'miso-heart', name: 'MISO HEART', icon: 'heart', rarity: 'EPIC', cost: 1400, desc: '+1 lantern (life), right now.', flavor: 'Warmth you can carry.', mod: { lives: 1 } },
  { id: 'szechuan-buzz', name: 'SZECHUAN BUZZ', icon: 'buzz', rarity: 'RARE', cost: 950, desc: 'Fever lasts 50% longer.', flavor: 'Your tongue goes electric.', mod: { feverDur: 1.5 } },
  { id: 'rice-wine', name: 'RICE WINE', icon: 'wine', rarity: 'COMMON', cost: 470, desc: 'Spirits drift 12% slower.', flavor: 'The market sways a little.', mod: { spiritSlow: 0.88 } },
  { id: 'black-garlic', name: 'BLACK GARLIC', icon: 'garlic', rarity: 'EPIC', cost: 1600, desc: 'Bosses take +30% damage.', flavor: 'Aged darkness, sharp edge.', mod: { bossDamage: 1.3 } },
  { id: 'tangerine-peel', name: 'TANGERINE PEEL', icon: 'peel', rarity: 'COMMON', cost: 410, desc: 'Catch radius +25%.', flavor: 'Citrus widens the net.', mod: { catchRadius: 1.25 } },
  { id: 'rock-sugar', name: 'ROCK SUGAR', icon: 'sugar', rarity: 'RARE', cost: 880, desc: 'Every 10th KO drops a bonus lantern spark (+500).', flavor: 'Sweet, then sudden.', mod: { bonusSpark: 1 } },
  { id: 'white-pepper', name: 'WHITE PEPPER', icon: 'pepper', rarity: 'COMMON', cost: 450, desc: 'Reel pulls spirits twice as hard.', flavor: 'A sneeze with direction.', mod: { reel: 2 } },
];

export const RECIPE_SETS = [
  { id: 'heat', name: 'HEAT SET', members: ['chili-oil', 'ginger-snap', 'szechuan-buzz'], bonus: '+1 whip damage', mod: { whipDamage: 1 } },
  { id: 'broth', name: 'BROTH SET', members: ['golden-broth', 'bamboo-steamer', 'soy-glaze'], bonus: '+1 splash damage', mod: { splashDamage: 1 } },
  { id: 'fortune', name: 'FORTUNE SET', members: ['star-anise', 'rock-sugar', 'tangerine-peel'], bonus: '+25% score', mod: { scoreMult: 1.25 } },
];

export function setProgress(owned) {
  return RECIPE_SETS.map((s) => ({
    ...s,
    have: s.members.filter((m) => owned.includes(m)).length,
    complete: s.members.every((m) => owned.includes(m)),
  }));
}

export function recipeById(id) {
  return RECIPES.find((r) => r.id === id) || RECIPES[0];
}

export function draftThree(rng, owned) {
  const pool = RECIPES.filter((r) => !owned.includes(r.id));
  const out = [];
  const copy = [...pool];
  while (out.length < 3 && copy.length) {
    out.push(copy.splice(Math.floor(rng.next() * copy.length), 1)[0]);
  }
  return out;
}
