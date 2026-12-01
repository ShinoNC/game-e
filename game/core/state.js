// core/state.js — the run state machine: title, how-to, night intro,
// playing, recipe draft, boss intro, victory, game over. One object the
// whole game reads; screens render from it, the sim mutates it.

export const SCREENS = {
  TITLE: 'title',
  HOWTO: 'howto',
  NIGHT_INTRO: 'night-intro',
  PLAYING: 'playing',
  DRAFT: 'draft',
  BOSS_INTRO: 'boss-intro',
  VICTORY: 'victory',
  GAMEOVER: 'gameover',
};

export class GameState {
  constructor() {
    this.screen = SCREENS.TITLE;
    this.screenT = 0;
    this.resetRun();
  }

  resetRun() {
    this.night = 1;
    this.score = 0;
    this.lives = 3;
    this.bestChain = 0;
    this.spiritsSlurped = 0;
    this.nightsSurvived = 0;
    this.ownedRecipes = [];
    this.mods = {
      whipDamage: 0, brothMax: 1, splashDamage: 0, reach: 1, armor: 0,
      slowmo: 0, scoreMult: 1, dashCd: 1, chainWindow: 0, slowDur: 1,
      slingSpeed: 1, knockback: 1, feverDur: 1, spiritSlow: 1,
      bossDamage: 1, catchRadius: 1, bonusSpark: 0, reel: 1,
    };
    this.armorReady = false;
    this.draftChoices = [];
    this.bossIntroId = null;
    this.koCount = 0;
  }

  applyRecipe(recipe) {
    this.ownedRecipes.push(recipe.id);
    const m = this.mods;
    for (const [k, v] of Object.entries(recipe.mod)) {
      if (k === 'lives') { this.lives += v; continue; }
      if (k === 'armor') { m.armor += v; this.armorReady = true; continue; }
      if (k === 'whipDamage' || k === 'splashDamage' || k === 'chainWindow' || k === 'slowmo' || k === 'bonusSpark') m[k] += v;
      else m[k] = (m[k] ?? 1) * v;
    }
  }

  go(screen) {
    this.screen = screen;
    this.screenT = 0;
  }

  tick(dt) { this.screenT += dt; }
}
