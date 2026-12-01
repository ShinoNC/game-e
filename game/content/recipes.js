// content/recipes.js — eighteen recipes, drafted pick-1-of-3 between nights.
// Each recipe is a permanent modifier for the run, with a flavour line.

export const RECIPES = [
  { id: 'chili-oil', name: 'CHILI OIL', icon: 'flame', desc: 'Noodles burn. +1 whip damage.', flavor: 'The rope smokes where it lands.', mod: { whipDamage: 1 } },
  { id: 'golden-broth', name: 'GOLDEN BROTH', icon: 'bowl', desc: '+50% broth meter and splash damage.', flavor: 'Stock so rich it glows.', mod: { brothMax: 1.5, splashDamage: 1 } },
  { id: 'spring-onion', name: 'SPRING ONION COIL', icon: 'coil', desc: '+18% noodle reach.', flavor: 'Green rings, longer throws.', mod: { reach: 1.18 } },
  { id: 'sesame-armor', name: 'SESAME ARMOR', icon: 'shield', desc: 'Block one hit every night.', flavor: 'Toasted seeds, iron nerves.', mod: { armor: 1 } },
  { id: 'vinegar-flash', name: 'VINEGAR FLASH', icon: 'flash', desc: 'Slow-mo for 1s when a spirit nears you.', flavor: 'A sour blink of time.', mod: { slowmo: 1 } },
  { id: 'star-anise', name: 'STAR ANISE', icon: 'star', desc: '+25% score from every slurp.', flavor: 'Eight points of profit.', mod: { scoreMult: 1.25 } },
  { id: 'ginger-snap', name: 'GINGER SNAP', icon: 'snap', desc: 'Dash recharges 40% faster.', flavor: 'Heat in the heels.', mod: { dashCd: 0.6 } },
  { id: 'five-spice', name: 'FIVE SPICE', icon: 'spice', desc: 'Chains last 1s longer.', flavor: 'Five flavours, one long fuse.', mod: { chainWindow: 1 } },
  { id: 'bamboo-steamer', name: 'BAMBOO STEAMER', icon: 'steamer', desc: 'Broth splash slows twice as long.', flavor: 'Steam that remembers.', mod: { slowDur: 2 } },
  { id: 'soy-glaze', name: 'SOY GLAZE', icon: 'glaze', desc: 'Slinged spirits fly 30% faster.', flavor: 'Slick, dark, gone.', mod: { slingSpeed: 1.3 } },
  { id: 'peanut-crunch', name: 'PEANUT CRUNCH', icon: 'crunch', desc: 'Whip hits crack for +1 knockback tier.', flavor: 'Every swing crunches.', mod: { knockback: 1.5 } },
  { id: 'miso-heart', name: 'MISO HEART', icon: 'heart', desc: '+1 lantern (life), right now.', flavor: 'Warmth you can carry.', mod: { lives: 1 } },
  { id: 'szechuan-buzz', name: 'SZECHUAN BUZZ', icon: 'buzz', desc: 'Fever lasts 50% longer.', flavor: 'Your tongue goes electric.', mod: { feverDur: 1.5 } },
  { id: 'rice-wine', name: 'RICE WINE', icon: 'wine', desc: 'Spirits drift 12% slower.', flavor: 'The market sways a little.', mod: { spiritSlow: 0.88 } },
  { id: 'black-garlic', name: 'BLACK GARLIC', icon: 'garlic', desc: 'Bosses take +30% damage.', flavor: 'Aged darkness, sharp edge.', mod: { bossDamage: 1.3 } },
  { id: 'tangerine-peel', name: 'TANGERINE PEEL', icon: 'peel', desc: 'Catch radius +25%.', flavor: 'Citrus widens the net.', mod: { catchRadius: 1.25 } },
  { id: 'rock-sugar', name: 'ROCK SUGAR', icon: 'sugar', desc: 'Every 10th KO drops a bonus lantern spark (+500).', flavor: 'Sweet, then sudden.', mod: { bonusSpark: 1 } },
  { id: 'white-pepper', name: 'WHITE PEPPER', icon: 'pepper', desc: 'Reel pulls spirits twice as hard.', flavor: 'A sneeze with direction.', mod: { reel: 2 } },
];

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
