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

export class Scoring {
  constructor() {
    this.chain = 0;
    this.chainT = 0;
    this.multiplier = 1;
    this.feverT = 0;
    this.feverDur = 8;
    this.bestChain = 0;
    this.announced = new Set();
    this.lastMilestone = null;
    this.lastMilestoneAt = 0;
  }

  get fever() { return this.feverT > 0; }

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
    let gained = Math.round(baseScore * this.multiplier * mods.scoreMult * styleMult * (this.fever ? 2 : 1));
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
    if (this.chainT > 0) {
      this.chainT -= dt;
      if (this.chainT <= 0) {
        this.chain = 0;
        this.multiplier = 1;
        this.announced.clear();
        this.lastMilestone = null;
      }
    }
    if (this.feverT > 0) this.feverT -= dt;
  }

  reset() {
    this.chain = 0;
    this.chainT = 0;
    this.multiplier = 1;
    this.feverT = 0;
    this.announced.clear();
    // the dashboard drama chip reads lastMilestone — a fresh run or night
    // must never open with the previous run's SLURP TRIPLE banner
    this.lastMilestone = null;
    this.lastMilestoneAt = 0;
  }
}
