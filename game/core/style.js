// core/style.js — the STYLE METER: skill has a score language now.
// Five scored events (multi-snag, pinball, pile-driver, aged shot,
// fresh catch) feed style points; the rank C→SS multiplies every KO
// score for the night. Points decay when the show stops, so the rank
// is a performance you keep up, not a trophy you bank.

export const STYLE_RANKS = [
  { rank: 'C', at: 0, mult: 1.0, color: '#FFF3E0' },
  { rank: 'B', at: 40, mult: 1.15, color: '#8FE8CC' },
  { rank: 'A', at: 100, mult: 1.3, color: '#57E6C4' },
  { rank: 'S', at: 200, mult: 1.6, color: '#FFD166' },
  { rank: 'SS', at: 350, mult: 2.0, color: '#FF5A3C' },
];

// points per scored event (the five skill shots)
export const STYLE_POINTS = {
  multiSnag: 30,   // one throw, two catches
  pinball: 20,     // per body a slung spirit bowls through (2nd onward)
  pileDriver: 35,  // one whip swing through 3+ spirits
  aged: 25,        // sling fired from the AGED tension window
  freshCatch: 15,  // catch inside the 120ms perfect window
};

export class StyleMeter {
  constructor() {
    this.points = 0;
    this.rankIdx = 0;
    this.idleT = 0; // seconds since the last scored event
    this.bestRankIdx = 0;
  }

  get rank() { return STYLE_RANKS[this.rankIdx]; }
  get multiplier() { return this.rank.mult; }
  // 0..1 progress to the next rank (1 at SS)
  get frac() {
    const next = STYLE_RANKS[this.rankIdx + 1];
    if (!next) return 1;
    const cur = STYLE_RANKS[this.rankIdx];
    return Math.max(0, Math.min(1, (this.points - cur.at) / (next.at - cur.at)));
  }

  // Add points for a scored event. Returns the new rank entry when the
  // rank rose (main.js turns that into callout + sound + shake), else null.
  add(kind) {
    const pts = STYLE_POINTS[kind] || 0;
    if (!pts) return null;
    this.points += pts;
    this.idleT = 0;
    let rose = null;
    while (this.rankIdx < STYLE_RANKS.length - 1 && this.points >= STYLE_RANKS[this.rankIdx + 1].at) {
      this.rankIdx += 1;
      rose = this.rank;
    }
    this.bestRankIdx = Math.max(this.bestRankIdx, this.rankIdx);
    return rose;
  }

  update(dt) {
    this.idleT += dt;
    if (this.idleT > 3 && this.points > 0) {
      this.points = Math.max(0, this.points - dt * 10);
      while (this.rankIdx > 0 && this.points < STYLE_RANKS[this.rankIdx].at) this.rankIdx -= 1;
    }
  }

  reset() {
    this.points = 0;
    this.rankIdx = 0;
    this.idleT = 0;
    // bestRankIdx survives — the run summary reports the peak show
  }
}
