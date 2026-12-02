// core/scoring.js — chains, multipliers, callouts and fever.
// A KO inside the chain window grows the chain; the multiplier pays for
// risk, and the callout ladder is the game's loudest voice.

import { TUNING } from '../engine/tuning.js';

export const CALLOUT_LADDER = [
  { at: 3, text: 'SLURP TRIPLE!', sub: 'three in a row' },
  { at: 5, text: 'SLURP STREAK!', sub: 'they bounce, they fall' },
  { at: 8, text: 'NOODLE TORNADO!', sub: 'the rope is a storm' },
  { at: 15, text: 'FULL BOWL!', sub: 'the stall overflows' },
  { at: 25, text: 'MIDNIGHT FRENZY!', sub: 'FEVER — double score' },
];

// MIDNIGHT HEAT: the frequent peak. Scored skill events (multi-snag,
// pinball, aged, fresh catch, pile-driver) fill the gauge; at 100 it
// fires 6s of ×2 score with a light slow-mo — a payoff every 60–90s,
// while FRENZY (chain 25) stays the rare ×3 summit.
export const HEAT_GAIN = { multiSnag: 25, pinball: 10, aged: 25, freshCatch: 10, pileDriver: 15 };

export class Scoring {
  constructor() {
    this.chain = 0;
    this.chainT = 0;
    this.multiplier = 1;
    this.feverT = 0;
    this.feverDur = 10;
    this.heat = 0; // 0..100 gauge
    this.heatT = 0; // seconds of HEAT left
    this.heatDur = 6;
    this.bestChain = 0;
    this.chainGuard = false; // STORM NOODLE synergy arms the guard
    this.chainGuardCd = 0;
    this.justGuarded = false;
    this.announced = new Set();
    this.lastMilestone = null;
    this.lastMilestoneAt = 0;
  }

  get fever() { return this.feverT > 0; }
  get heatActive() { return this.heatT > 0; }
  get heatFrac() { return this.heatT > 0 ? Math.min(1, this.heatT / this.heatDur) : Math.min(1, this.heat / 100); }

  // Feed the heat gauge from a scored event. Returns true on the tick
  // HEAT ignites (main.js announces it + slows time).
  addHeat(kind) {
    if (this.heatT > 0) return false;
    this.heat += HEAT_GAIN[kind] || 0;
    if (this.heat >= 100) {
      this.heat = 0;
      this.heatT = this.heatDur;
      return true;
    }
    return false;
  }

  get feverFrac() {
    if (this.feverT > 0) return Math.min(1, this.feverT / this.feverDur);
    return Math.min(1, this.chain / 25);
  }

  onKO(baseScore, mods, feel, audio, x, y, styleMult = 1) {
    this.chain += 1;
    this.chainT = 2 + (mods.chainWindow || 0) + TUNING.chainWindowBonus;
    this.bestChain = Math.max(this.bestChain, this.chain);
    this.multiplier = Math.min(10, 1 + Math.floor(this.chain / 2));
    // the STYLE rank multiplies the whole night's KOs — playing well
    // is worth more than playing safe, visibly, on every number
    let gained = Math.round(baseScore * this.multiplier * mods.scoreMult * styleMult * (this.fever ? 3 : 1) * (this.heatActive ? 2 : 1));
    for (const rung of CALLOUT_LADDER) {
      if (this.chain === rung.at && !this.announced.has(rung.at)) {
        this.announced.add(rung.at);
        this.lastMilestone = rung.text.replace('!', '');
        this.lastMilestoneAt = rung.at;
        feel.callout(rung.text, rung.sub, rung.at >= 25 ? '#FF5A3C' : '#FFD166', rung.at >= 15 ? 72 : 60);
        audio.combo(this.chain);
        if (rung.at === 25) this.feverT = this.feverDur * mods.feverDur;
      }
    }
    feel.floater(x, y - 18, `+${gained}`, this.fever ? '#FFC24A' : '#FFF3E0', 22 + Math.min(10, this.chain));
    return gained;
  }

  update(dt) {
    if (this.chainGuardCd > 0) this.chainGuardCd -= dt;
    if (this.chainT > 0) {
      this.chainT -= dt;
      if (this.chainT <= 0) {
        // STORM NOODLE: the chain survives one expiry every 30s
        if (this.chainGuard && this.chainGuardCd <= 0 && this.chain > 0) {
          this.chainT = 2;
          this.chainGuardCd = 30;
          this.justGuarded = true;
        } else {
          this.chain = 0;
          this.multiplier = 1;
          this.announced.clear();
          this.lastMilestone = null;
        }
      }
    }
    if (this.feverT > 0) this.feverT -= dt;
    if (this.heatT > 0) this.heatT -= dt;
    else if (this.heat > 0) this.heat = Math.max(0, this.heat - dt * 3);
  }

  reset() {
    this.chain = 0;
    this.chainT = 0;
    this.multiplier = 1;
    this.feverT = 0;
    this.heat = 0;
    this.heatT = 0;
    this.announced.clear();
    // the dashboard drama chip reads lastMilestone — a fresh run or night
    // must never open with the previous run's SLURP TRIPLE banner
    this.lastMilestone = null;
    this.lastMilestoneAt = 0;
  }
}
