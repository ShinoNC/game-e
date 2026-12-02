// content/recipes.js — eighteen recipes, drafted pick-1-of-3 between nights.
// Each recipe is a permanent modifier for the run, with a flavour line, a
// rarity tier and a tip cost. Three set bonuses reward themed drafting.

export const RECIPES = [
  { id: 'chili-oil', name: 'CHILI OIL', icon: 'flame', rarity: 'COMMON', cost: 170, desc: 'Noodles burn. +1 whip damage.', flavor: 'The rope smokes where it lands.', mod: { whipDamage: 1 } },
  { id: 'golden-broth', name: 'GOLDEN BROTH', icon: 'bowl', rarity: 'RARE', cost: 380, desc: '+50% broth meter and splash damage.', flavor: 'Stock so rich it glows.', mod: { brothMax: 1.5, splashDamage: 1 } },
  { id: 'spring-onion', name: 'SPRING ONION COIL', icon: 'coil', rarity: 'COMMON', cost: 155, desc: '+18% noodle reach.', flavor: 'Green rings, longer throws.', mod: { reach: 1.18 } },
  { id: 'sesame-armor', name: 'SESAME ARMOR', icon: 'shield', rarity: 'EPIC', cost: 720, desc: 'Block one hit every night.', flavor: 'Toasted seeds, iron nerves.', mod: { armor: 1 } },
  { id: 'vinegar-flash', name: 'VINEGAR FLASH', icon: 'flash', rarity: 'RARE', cost: 350, desc: 'Slow-mo for 1s when a spirit nears you.', flavor: 'A sour blink of time.', mod: { slowmo: 1 } },
  { id: 'star-anise', name: 'STAR ANISE', icon: 'star', rarity: 'RARE', cost: 350, desc: '+25% score from every slurp.', flavor: 'Eight points of profit.', mod: { scoreMult: 1.25 } },
  { id: 'ginger-snap', name: 'GINGER SNAP', icon: 'snap', rarity: 'COMMON', cost: 160, desc: 'Dash recharges 40% faster.', flavor: 'Heat in the heels.', mod: { dashCd: 0.6 } },
  { id: 'five-spice', name: 'FIVE SPICE', icon: 'spice', rarity: 'COMMON', cost: 180, desc: 'Chains last 1s longer.', flavor: 'Five flavours, one long fuse.', mod: { chainWindow: 1 } },
  { id: 'bamboo-steamer', name: 'BAMBOO STEAMER', icon: 'steamer', rarity: 'COMMON', cost: 180, desc: 'Broth splash slows twice as long.', flavor: 'Steam that remembers.', mod: { slowDur: 2 } },
  { id: 'soy-glaze', name: 'SOY GLAZE', icon: 'glaze', rarity: 'COMMON', cost: 165, desc: 'Slinged spirits fly 30% faster.', flavor: 'Slick, dark, gone.', mod: { slingSpeed: 1.3 } },
  { id: 'peanut-crunch', name: 'PEANUT CRUNCH', icon: 'crunch', rarity: 'COMMON', cost: 155, desc: 'Whip hits crack for +1 knockback tier.', flavor: 'Every swing crunches.', mod: { knockback: 1.5 } },
  { id: 'miso-heart', name: 'MISO HEART', icon: 'heart', rarity: 'EPIC', cost: 700, desc: '+1 lantern (life), right now.', flavor: 'Warmth you can carry.', mod: { lives: 1 } },
  { id: 'szechuan-buzz', name: 'SZECHUAN BUZZ', icon: 'buzz', rarity: 'RARE', cost: 400, desc: 'Fever lasts 50% longer.', flavor: 'Your tongue goes electric.', mod: { feverDur: 1.5 } },
  { id: 'rice-wine', name: 'RICE WINE', icon: 'wine', rarity: 'COMMON', cost: 175, desc: 'Spirits drift 12% slower.', flavor: 'The market sways a little.', mod: { spiritSlow: 0.88 } },
  { id: 'black-garlic', name: 'BLACK GARLIC', icon: 'garlic', rarity: 'EPIC', cost: 750, desc: 'Bosses take +30% damage.', flavor: 'Aged darkness, sharp edge.', mod: { bossDamage: 1.3 } },
  { id: 'tangerine-peel', name: 'TANGERINE PEEL', icon: 'peel', rarity: 'COMMON', cost: 150, desc: 'Catch radius +25%.', flavor: 'Citrus widens the net.', mod: { catchRadius: 1.25 } },
  { id: 'rock-sugar', name: 'ROCK SUGAR', icon: 'sugar', rarity: 'RARE', cost: 360, desc: 'Every 10th KO drops a bonus lantern spark (+500).', flavor: 'Sweet, then sudden.', mod: { bonusSpark: 1 } },
  { id: 'white-pepper', name: 'WHITE PEPPER', icon: 'pepper', rarity: 'COMMON', cost: 175, desc: 'Reel pulls spirits twice as hard.', flavor: 'A sneeze with direction.', mod: { reel: 2 } },
];

// Each set pays twice: a small 2-piece bonus on the way, the full
// 3-piece bonus at completion. The draft screen shows both milestones.
export const RECIPE_SETS = [
  { id: 'heat', name: 'HEAT SET', tag: 'HEAT', members: ['chili-oil', 'ginger-snap', 'szechuan-buzz'], bonus2: '+25% knockback', mod2: { knockback: 1.25 }, bonus: '+1 whip damage', mod: { whipDamage: 1 } },
  { id: 'broth', name: 'BROTH SET', tag: 'BROTH', members: ['golden-broth', 'bamboo-steamer', 'soy-glaze'], bonus2: '+25% broth meter', mod2: { brothMax: 1.25 }, bonus: '+1 splash damage', mod: { splashDamage: 1 } },
  { id: 'fortune', name: 'FORTUNE SET', tag: 'FORTUNE', members: ['star-anise', 'rock-sugar', 'tangerine-peel'], bonus2: '+10% score', mod2: { scoreMult: 1.1 }, bonus: '+25% score', mod: { scoreMult: 1.25 } },
];

// Cross-set synergies: eight named pairs that pay off the moment both
// halves are drafted, whatever sets they belong to. `mod` folds into
// the run modifiers at unlock; the rest are behaviours main.js reads
// through state.synergiesDone.
export const SYNERGIES = [
  { id: 'burning-tongue', name: 'BURNING TONGUE', pair: ['chili-oil', 'szechuan-buzz'], desc: 'Whip hits scorch nearby spirits.' },
  { id: 'ghost-magnet', name: 'GHOST MAGNET', pair: ['tangerine-peel', 'white-pepper'], desc: 'Catch radius +40%; spirits drift toward you.', mod: { catchRadius: 1.4 } },
  { id: 'storm-noodle', name: 'STORM NOODLE', pair: ['five-spice', 'rice-wine'], desc: 'Your chain survives one expiry every 30s.' },
  { id: 'golden-hour', name: 'GOLDEN HOUR', pair: ['star-anise', 'rock-sugar'], desc: 'Every 5th KO bursts +250 fireworks.' },
  { id: 'steam-engine', name: 'STEAM ENGINE', pair: ['bamboo-steamer', 'ginger-snap'], desc: 'Dashing leaves steam that slows spirits.' },
  { id: 'glass-cannon', name: 'GLASS CANNON', pair: ['black-garlic', 'peanut-crunch'], desc: 'Knockback ×2, boss damage +30%.', mod: { knockback: 2, bossDamage: 1.3 } },
  { id: 'sweet-tooth', name: 'SWEET TOOTH', pair: ['rock-sugar', 'miso-heart'], desc: 'Tips +25%.' },
  { id: 'midnight-oil', name: 'MIDNIGHT OIL', pair: ['vinegar-flash', 'soy-glaze'], desc: 'Sling speed +20%.', mod: { slingSpeed: 1.2 } },
];

export function synergyProgress(owned) {
  return SYNERGIES.map((s) => ({
    ...s,
    have: s.pair.filter((id) => owned.includes(id)).length,
    active: s.pair.every((id) => owned.includes(id)),
  }));
}

export function setProgress(owned) {
  return RECIPE_SETS.map((s) => {
    const have = s.members.filter((m) => owned.includes(m)).length;
    return { ...s, have, twoPiece: have >= 2, complete: have >= s.members.length };
  });
}

export function setOf(recipeId) {
  return RECIPE_SETS.find((s) => s.members.includes(recipeId)) || null;
}

export function recipeById(id) {
  return RECIPES.find((r) => r.id === id) || RECIPES[0];
}

// Draft prices climb as the run deepens: +30% per night cleared, so a
// fat purse late in the run still faces a real choice. The card, the
// affordability check and the deduction all read this one number.
export function draftCost(recipe, nightsCleared = 0) {
  return Math.round(recipe.cost * (1 + 0.3 * Math.max(0, nightsCleared)));
}

export function draftThree(rng, owned, exclude = []) {
  // `exclude` carries the cards currently on the table (reroll): the new
  // hand is drawn from the rest of the book, so a reroll always shows
  // three genuinely different cards.
  let pool = RECIPES.filter((r) => !owned.includes(r.id) && !exclude.includes(r.id));
  if (pool.length < 3) pool = RECIPES.filter((r) => !owned.includes(r.id));
  const out = [];
  // Always offer at least one COMMON while any remain unowned — the
  // first draft of a run must have a card the night's tips can pay for.
  const commons = pool.filter((r) => r.rarity === 'COMMON');
  if (commons.length) out.push(commons[Math.floor(rng.next() * commons.length)]);
  const rest = pool.filter((r) => !out.includes(r));
  while (out.length < 3 && rest.length) {
    out.push(rest.splice(Math.floor(rng.next() * rest.length), 1)[0]);
  }
  // shuffle so the guaranteed COMMON is not always in slot one
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
