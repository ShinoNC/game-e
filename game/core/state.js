// core/state.js — the run state machine: title, how-to, guide, night intro,
// playing, paused, recipe draft, boss intro, victory, game over. One
// object the whole game reads; screens render from it, the sim mutates it.

import { RECIPE_SETS } from '../content/recipes.js';

export const SCREENS = {
  TITLE: 'title',
  HOWTO: 'howto',
  GUIDE: 'guide',
  NIGHT_INTRO: 'night-intro',
  PLAYING: 'playing',
  PAUSED: 'paused',
  DRAFT: 'draft',
  BOSS_INTRO: 'boss-intro',
  VICTORY: 'victory',
  GAMEOVER: 'gameover',
  MAP: 'map',
  INFO: 'info',
};

export const NIGHT_SECONDS = 180; // one night of market time, for DAWN IN

export class GameState {
  constructor() {
    this.screen = SCREENS.TITLE;
    this.screenT = 0;
    // persistent across runs (title screen bookkeeping) — real runs only;
    // staged screenshots seed their own bookkeeping in stageShot().
    this.bestScore = 0;
    this.recentRuns = [];
    // lifetime counters for the STATS screen — these survive resetRun();
    // the per-run counters (score/tips/spiritsSlurped/bestChain) do not.
    this.lifeSlurped = 0;
    this.lifeBestChain = 0;
    this.lifeTips = 0;
    this.menuSel = 0; // NEW RUN
    this.runActive = false;
    this.info = null;
    this.dashboard = true;
    this.nightStart = null; // snapshot for [R] retry-night
    this.resetRun();
  }

  resetRun() {
    this.runActive = false;
    this.night = 1;
    this.score = 0;
    this.tips = 0;
    this.bossesBeaten = 0;
    this.nightTime = 0;
    this.runTime = 0;
    this.lives = 3;
    this.bestChain = 0;
    this.spiritsSlurped = 0;
    this.nightsSurvived = 0;
    this.ownedRecipes = [];
    this.setsDone = [];
    this.mods = {
      whipDamage: 0, brothMax: 1, splashDamage: 0, reach: 1, armor: 0,
      slowmo: 0, scoreMult: 1, dashCd: 1, chainWindow: 0, slowDur: 1,
      slingSpeed: 1, knockback: 1, feverDur: 1, spiritSlow: 1,
      bossDamage: 1, catchRadius: 1, bonusSpark: 0, reel: 1,
    };
    this.armorReady = false;
    this.draftChoices = [];
    this.rerollsLeft = 1;
    this.bossIntroId = null;
    this.bossDone = false;
    this.koCount = 0;
    this.nightStart = null;
  }

  // Snapshot everything a night can change, taken when a fresh night
  // starts, so [R] retry-night restores the exact night-start numbers.
  snapshotNightStart() {
    this.nightStart = {
      night: this.night,
      score: this.score,
      tips: this.tips,
      lives: this.lives,
      bossesBeaten: this.bossesBeaten,
      bestChain: this.bestChain,
      spiritsSlurped: this.spiritsSlurped,
      nightsSurvived: this.nightsSurvived,
      koCount: this.koCount,
      ownedRecipes: [...this.ownedRecipes],
      setsDone: [...(this.setsDone || [])],
      mods: { ...this.mods },
      armorReady: this.armorReady,
      runTime: this.runTime,
      lifeSlurped: this.lifeSlurped,
      lifeBestChain: this.lifeBestChain,
      lifeTips: this.lifeTips,
    };
  }

  restoreNightStart() {
    const s = this.nightStart;
    if (!s) return false;
    this.night = s.night;
    this.score = s.score;
    this.tips = s.tips;
    this.lives = s.lives;
    this.bossesBeaten = s.bossesBeaten;
    this.bestChain = s.bestChain;
    this.spiritsSlurped = s.spiritsSlurped;
    this.nightsSurvived = s.nightsSurvived;
    this.koCount = s.koCount;
    this.ownedRecipes = [...s.ownedRecipes];
    this.setsDone = [...s.setsDone];
    this.mods = { ...s.mods };
    this.armorReady = s.armorReady;
    this.runTime = s.runTime;
    // lifetime counters rewind with the night too, so a retried night
    // never double-counts its slurps, chains or tips
    this.lifeSlurped = s.lifeSlurped ?? this.lifeSlurped;
    this.lifeBestChain = s.lifeBestChain ?? this.lifeBestChain;
    this.lifeTips = s.lifeTips ?? this.lifeTips;
    this.bossDone = false;
    return true;
  }

  applyRecipe(recipe) {
    this.ownedRecipes.push(recipe.id);
    const m = this.mods;
    const applyMod = (mod) => {
      for (const [k, v] of Object.entries(mod)) {
        if (k === 'lives') { this.lives += v; continue; }
        if (k === 'armor') { m.armor += v; this.armorReady = true; continue; }
        if (k === 'whipDamage' || k === 'splashDamage' || k === 'chainWindow' || k === 'slowmo' || k === 'bonusSpark') m[k] += v;
        else m[k] = (m[k] ?? 1) * v;
      }
    };
    applyMod(recipe.mod);
    // set bonuses land the moment a set completes
    for (const set of RECIPE_SETS) {
      if (set.members.every((id) => this.ownedRecipes.includes(id)) && !this.setsDone?.includes(set.id)) {
        (this.setsDone ??= []).push(set.id);
        applyMod(set.mod);
      }
    }
  }

  go(screen) {
    this.screen = screen;
    this.screenT = 0;
  }

  finishRun(won) {
    const pct = won ? 100 : Math.round(((this.night - 1) / 7) * 100 + 14);
    const mm = String(Math.floor(this.runTime / 60)).padStart(2, '0');
    const ss = String(Math.floor(this.runTime % 60)).padStart(2, '0');
    this.recentRuns.unshift({ pct: Math.min(100, pct), result: won ? 'DAWN!' : 'GAME OVER', score: this.score, time: `${mm}:${ss}` });
    this.recentRuns = this.recentRuns.slice(0, 3);
    if (this.score > this.bestScore) this.bestScore = this.score;
    this.runActive = false;
  }

  dawnIn() {
    const left = Math.max(0, NIGHT_SECONDS - this.nightTime);
    const m = Math.floor(left / 60);
    const s = Math.floor(left % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  tick(dt) { this.screenT += dt; }
}
