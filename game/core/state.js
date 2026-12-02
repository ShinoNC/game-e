// core/state.js — the run state machine: title, how-to, guide, night intro,
// playing, paused, recipe draft, boss intro, victory, game over. One
// object the whole game reads; screens render from it, the sim mutates it.

import { RECIPE_SETS, SYNERGIES } from '../content/recipes.js';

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

// 27 medals, each a plain condition over the run's own numbers. The
// game-over header counts this run's medals; the best count across
// finished runs (lifeMedals, session only) unlocks skins and the charm.
export const MEDALS = [
  (s) => s.spiritsSlurped >= 1, (s) => s.spiritsSlurped >= 50, (s) => s.spiritsSlurped >= 100,
  (s) => s.spiritsSlurped >= 250, (s) => s.spiritsSlurped >= 500, (s) => s.spiritsSlurped >= 1000,
  (s) => s.bestChain >= 3, (s) => s.bestChain >= 8, (s) => s.bestChain >= 15, (s) => s.bestChain >= 25,
  (s) => s.nightsSurvived >= 1, (s) => s.nightsSurvived >= 3, (s) => s.nightsSurvived >= 5, (s) => s.nightsSurvived >= 7,
  (s) => s.ownedRecipes.length >= 1, (s) => s.ownedRecipes.length >= 3,
  (s) => s.ownedRecipes.length >= 6, (s) => s.ownedRecipes.length >= 10,
  (s) => (s.bossesBeaten || 0) >= 1, (s) => (s.bossesBeaten || 0) >= 2, (s) => (s.bossesBeaten || 0) >= 3,
  (s) => s.score >= 10000, (s) => s.score >= 50000, (s) => s.score >= 100000, (s) => s.score >= 200000,
  (s) => s.frenzies >= 1, (s) => s.frenzies >= 5,
];

export function medalCount(s) {
  return MEDALS.filter((m) => m(s)).length;
}

export class GameState {
  constructor() {
    this.screen = SCREENS.TITLE;
    this.screenT = 0;
    // persistent across runs (title screen bookkeeping) — real runs only;
    // staged screenshots seed their own bookkeeping in stageShot().
    this.bestScore = 0;
    this.maxNightReached = 0; // furthest night ever entered — title lanterns
    this.recentRuns = [];
    // lifetime counters for the STATS screen — these survive resetRun();
    // the per-run counters (score/tips/spiritsSlurped/bestChain) do not.
    this.lifeSlurped = 0;
    this.lifeBestChain = 0;
    this.lifeTips = 0;
    // session-only meta (no durable storage yet): best medal count over
    // finished runs drives skin/charm unlocks; dailyBest is today's
    // DAILY RUN scoreboard; skinIdx is the chef skin picked on title.
    this.lifeMedals = 0;
    this.dailyBest = null; // { seed, score }
    this.skinIdx = 0;
    // title-screen difficulty modifiers, toggled with [D] / [P]:
    // drowner = one lantern, double score; pacifist = no broth splash
    this.modifiers = { drowner: false, pacifist: false };
    this.menuSel = 0; // NEW RUN
    this.runActive = false;
    this.mode = 'run'; // 'run' (7 nights) | 'bossrush' (straight to the night-3 boss)
    this.lastFinishedEntry = null; // recentRuns entry added by the latest finishRun
    this.info = null;
    this.dashboard = true;
    // counter-hint flash: set when a whip resists (wrong noodle), the
    // HUD hint line lights up in the counter noodle's colour while > 0
    this.counterHintT = 0;
    this.counterHintColor = '#FFD166';
    this.nightStart = null; // snapshot for [R] retry-night
    this.nightStartScores = []; // score at each night's start — chart source
    this.resetRun();
  }

  resetRun() {
    this.runActive = false;
    this.mode = 'run'; // 'run' | 'bossrush' | 'daily'
    this.endless = false; // past dawn: nights keep coming, score runs on
    this.nightWhipBonus = 0; // SHARP NOODLE stacks bought this night
    this.lastFinishedEntry = null;
    this.night = 1;
    this.score = 0;
    this.tips = 0;
    this.bossesBeaten = 0;
    this.nightTime = 0;
    this.runTime = 0;
    this.lives = 3;
    this.bestChain = 0;
    this.spiritsSlurped = 0;
    this.servedThisNight = 0; // KOs this night — the night only clears at serveTarget
    this.hitThisNight = false; // NO HIT goal: any hurt this night unticks it
    this.serveTarget = 0;
    this.runTips = 0; // tips earned this run (game-over TIPS EARNED)
    this.frenzies = 0; // MIDNIGHT FRENZY activations this run
    this.styleBest = 'C'; // peak STYLE rank this run (run summary line)
    this.reviveUsed = false; // the 800-tip revive fires once per night
    this.whips = 0; // whip swings this run
    this.nightScores = []; // score banked per cleared night (SCORE BY NIGHT chart)
    this.nightStartScores = []; // score when each night began (chart bars derive from these)
    this.slurpedTypes = []; // spirit type ids KO'd this run (SPIRITS SLURPED row)
    this.nightsSurvived = 0;
    this.ownedRecipes = [];
    this.setsDone = [];
    this.synergiesDone = []; // cross-set synergy ids unlocked this run
    this.mods = {
      whipDamage: 0, brothMax: 1, splashDamage: 0, reach: 1, armor: 0,
      slowmo: 0, scoreMult: 1, dashCd: 1, chainWindow: 0, slowDur: 1,
      slingSpeed: 1, knockback: 1, feverDur: 1, spiritSlow: 1,
      bossDamage: 1, catchRadius: 1, bonusSpark: 0, reel: 1,
    };
    // medal charms (session meta): CHAIN CHARM at 20 banked medals
    // stretches every chain window by half a second
    if ((this.lifeMedals || 0) >= 20) this.mods.chainWindow += 0.5;
    // DROWNER modifier: one lantern, double score
    if (this.modifiers?.drowner) { this.lives = 1; this.mods.scoreMult = 2; }
    // LANTERN CHARM at 25 banked medals: one extra lantern per run
    else if ((this.lifeMedals || 0) >= 25) this.lives += 1;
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
      servedThisNight: this.servedThisNight,
      hitThisNight: this.hitThisNight,
      serveTarget: this.serveTarget,
      runTips: this.runTips,
      frenzies: this.frenzies,
      whips: this.whips,
      nightScores: [...this.nightScores],
      nightStartScores: [...this.nightStartScores],
      slurpedTypes: [...this.slurpedTypes],
      mode: this.mode,
      endless: this.endless,
      nightsSurvived: this.nightsSurvived,
      koCount: this.koCount,
      ownedRecipes: [...this.ownedRecipes],
      setsDone: [...(this.setsDone || [])],
      synergiesDone: [...(this.synergiesDone || [])],
      draftChoices: [...(this.draftChoices || [])],
      rerollsLeft: this.rerollsLeft,
      mods: { ...this.mods },
      armorReady: this.armorReady,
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
    this.servedThisNight = s.servedThisNight ?? 0;
    this.hitThisNight = s.hitThisNight ?? false;
    this.serveTarget = s.serveTarget ?? 0;
    this.runTips = s.runTips ?? 0;
    this.frenzies = s.frenzies ?? 0;
    this.whips = s.whips ?? 0;
    this.nightScores = [...(s.nightScores ?? [])];
    this.nightStartScores = [...(s.nightStartScores ?? [])];
    this.slurpedTypes = [...(s.slurpedTypes ?? [])];
    this.mode = s.mode ?? this.mode;
    this.endless = s.endless ?? this.endless;
    this.nightsSurvived = s.nightsSurvived;
    this.koCount = s.koCount;
    this.ownedRecipes = [...s.ownedRecipes];
    this.setsDone = [...s.setsDone];
    this.synergiesDone = [...(s.synergiesDone ?? [])];
    this.draftChoices = [...(s.draftChoices ?? [])];
    this.rerollsLeft = s.rerollsLeft ?? this.rerollsLeft;
    this.mods = { ...s.mods };
    this.armorReady = s.armorReady;
    // runTime and the lifetime counters (lifeSlurped / lifeBestChain /
    // lifeTips) never rewind: TIME is real play time, lifetime is lifetime.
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
    // set bonuses land at each milestone: 2 pieces, then the full set
    for (const set of RECIPE_SETS) {
      const have = set.members.filter((id) => this.ownedRecipes.includes(id)).length;
      if (have >= 2 && !this.setsDone?.includes(`${set.id}2`)) {
        (this.setsDone ??= []).push(`${set.id}2`);
        applyMod(set.mod2);
      }
      if (have >= set.members.length && !this.setsDone?.includes(`${set.id}3`)) {
        (this.setsDone ??= []).push(`${set.id}3`);
        applyMod(set.mod);
      }
    }
    // cross-set synergies unlock the moment both halves are drafted
    for (const syn of SYNERGIES) {
      if (syn.pair.every((id) => this.ownedRecipes.includes(id)) && !this.synergiesDone?.includes(syn.id)) {
        (this.synergiesDone ??= []).push(syn.id);
        if (syn.mod) applyMod(syn.mod);
      }
    }
  }

  go(screen) {
    this.screen = screen;
    this.screenT = 0;
  }

  finishRun(won) {
    if (!this.runActive) return; // one entry per run, never two
    // An endless run already saw the dawn — however it ends, it counts
    // as a win. Progress counts nights actually cleared (boss rush
    // clears none of nights 1–2 by jumping to the night-3 boss). One
    // formula everywhere: cleared/7 — the same number the game-over
    // strip prints. A loss can never read 100%: only DAWN! earns that.
    won = won || this.endless;
    const pct = won ? 100
      : this.mode === 'bossrush' ? Math.min(99, Math.round((this.bossesBeaten / 3) * 100))
      : Math.min(99, Math.round((this.nightsSurvived / 7) * 100));
    // meta bookkeeping (session only): medal unlocks + daily board
    this.lifeMedals = Math.max(this.lifeMedals, medalCount(this));
    if (this.mode === 'daily' && (!this.dailyBest || this.dailyBest.seed !== this.seed || this.score > this.dailyBest.score)) {
      this.dailyBest = { seed: this.seed, score: this.score };
    }
    const mm = String(Math.floor(this.runTime / 60)).padStart(2, '0');
    const ss = String(Math.floor(this.runTime % 60)).padStart(2, '0');
    const entry = { pct: Math.min(100, pct), result: won ? 'DAWN!' : 'GAME OVER', score: this.score, time: `${mm}:${ss}`, night: this.night };
    this.recentRuns.unshift(entry);
    this.recentRuns = this.recentRuns.slice(0, 3);
    // [R] retry-night resurrects this run — main.js removes this entry
    // again so a live run is never listed as GAME OVER.
    this.lastFinishedEntry = entry;
    if (this.score > this.bestScore) this.bestScore = this.score;
    this.maxNightReached = Math.max(this.maxNightReached || 0, this.night);
    this.runActive = false;
  }

  dawnIn() {
    const left = Math.max(0, NIGHT_SECONDS - this.nightTime);
    const m = Math.floor(left / 60);
    const s = Math.floor(left % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  tick(dt) {
    this.screenT += dt;
    if (this.counterHintT > 0) this.counterHintT -= dt;
  }
}
