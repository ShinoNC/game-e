// engine/selftest.js — boot-time invariants over the real core
// modules, run once at startup and on demand via __slurp.runSelfTests().
// Each check builds its own throwaway objects with its own seeded rng,
// so the live game state is never touched. Returns
// { checkName: { pass, detail } } for every invariant.

import { Rng } from './rng.js';
import { TUNING } from './tuning.js';
import { GameState } from '../core/state.js';
import { Spirit } from '../core/spirits.js';
import { NoodleLasso } from '../core/noodles.js';
import { StyleMeter } from '../core/style.js';
import { Scoring } from '../core/scoring.js';
import { NightEvent, NIGHT_EVENTS } from '../core/events.js';
import { SYNERGIES, recipeById } from '../content/recipes.js';
import { NOODLE_DEFS } from '../content/noodles-def.js';
import { noodleById } from '../content/noodles-def.js';
import { Boss } from '../core/boss.js';
import { ARENA } from '../core/player.js';
import { nightDef, nightTotalSpirits } from '../content/nights.js';

const DT = 1 / 60;
const NO_EVENTS = {};
const MODS = { spiritSlow: 1 };

function finite(...vals) { return vals.every((v) => Number.isFinite(v)); }

export function runSelfTests() {
  const results = {};
  const check = (name, fn) => {
    try {
      const detail = fn();
      results[name] = { pass: detail === true, detail: detail === true ? 'ok' : String(detail) };
    } catch (err) {
      results[name] = { pass: false, detail: `threw: ${err.message}` };
    }
  };

  // 1. NaN guard: a spirit simulated for 3 seconds (incl. charger
  //    state flips) keeps finite position, velocity and hp.
  check('nan_guard', () => {
    const rng = new Rng(42);
    const s = new Spirit('phantom', 300, 300, rng, 1);
    const chef = { x: 512, y: 400 };
    for (let i = 0; i < 180; i++) s.update(DT, chef, rng, NO_EVENTS, MODS);
    return finite(s.x, s.y, s.vx, s.vy, s.hp) || `x=${s.x} y=${s.y} vx=${s.vx} vy=${s.vy} hp=${s.hp}`;
  });

  // 2. Boss spawn: every boss id constructs alive with a phase script.
  check('boss_spawn', () => {
    for (const id of ['wok', 'feast', 'order']) {
      const b = new Boss(id, 512, 220);
      if (!(b.hp > 0 && b.phaseDef && b.phaseDef.name && b.phaseDef.attack)) return `${id} broken`;
    }
    return true;
  });

  // 3. Save round-trip: night-start snapshot restores exact numbers.
  check('save_roundtrip', () => {
    const st = new GameState();
    st.score = 1234; st.lives = 2; st.tips = 555;
    st.snapshotNightStart();
    st.score = 9999; st.lives = 3; st.tips = 1;
    st.restoreNightStart();
    return (st.score === 1234 && st.lives === 2 && st.tips === 555)
      || `score=${st.score} lives=${st.lives} tips=${st.tips}`;
  });

  // 4. KO fires exactly once: overkill damage never double-counts.
  check('ko_once', () => {
    const rng = new Rng(7);
    const s = new Spirit('bao', 100, 200, rng, 1);
    let kos = 0;
    const ev = { onKO: () => { kos += 1; } };
    s.damage(99, ev, 'whip', 'udon');
    s.damage(99, ev, 'whip', 'udon');
    return (kos === 1 && s.hp <= 0) || `kos=${kos} hp=${s.hp}`;
  });

  // 5. Arena bounds: a slung spirit fired at the wall never leaves
  //    the arena, whatever the bounce does to its velocity.
  check('arena_bounds', () => {
    const rng = new Rng(99);
    const s = new Spirit('serpent', ARENA.left + 40, 300, rng, 1);
    s.state = 'slung';
    s.vx = -1400; s.vy = 900; s.slungT = 3;
    const chef = { x: 512, y: 400 };
    const ev = { onWallBounce: () => {} };
    for (let i = 0; i < 240; i++) {
      s.update(DT, chef, rng, ev, MODS);
      if (s.x < ARENA.left || s.x > ARENA.right || s.y < ARENA.top || s.y > ARENA.bottom) {
        return `escaped at tick ${i}: x=${s.x} y=${s.y}`;
      }
    }
    return true;
  });

  // 6. Perfect window: open at spawn, closed 120ms later, reopened by
  //    a sharp direction change (chef teleports across the spirit).
  check('perfect_window', () => {
    const rng = new Rng(5);
    const s = new Spirit('bao', 512, 320, rng, 1);
    if (!(s.perfectT > 0)) return 'window closed at spawn';
    const chefR = { x: 900, y: 320 };
    for (let i = 0; i < 30; i++) s.update(DT, chefR, rng, NO_EVENTS, MODS);
    if (s.perfectT > 0) return `window still open after 0.5s: ${s.perfectT}`;
    const chefL = { x: 120, y: 320 };
    let reopened = false;
    for (let i = 0; i < 30 && !reopened; i++) {
      s.update(DT, chefL, rng, NO_EVENTS, MODS);
      if (s.perfectT > 0) reopened = true;
    }
    return reopened || 'direction flip never reopened the window';
  });

  // 7. Endless scaling: nights past 7 keep growing, and an endless run
  //    that dies still banks the dawn win (pct 100, DAWN!).
  check('endless_scaling', () => {
    if (!(nightTotalSpirits(8) >= nightTotalSpirits(7))) return 'night 8 roster shrank';
    if (!(nightDef(11).speedScale > nightDef(8).speedScale)) return 'speed stops scaling';
    if (!(nightDef(9).boss)) return 'night 9 should carry a rotating boss';
    const st = new GameState();
    st.runActive = true;
    st.endless = true;
    st.night = 9;
    st.nightsSurvived = 8;
    st.finishRun(false);
    const entry = st.recentRuns[0];
    return (entry && entry.pct === 100 && entry.result === 'DAWN!')
      || `entry=${JSON.stringify(entry)}`;
  });

  // 8. Tension rope: strain climbs while holding, the AGED window
  //    opens at agedWindow, an aged sling marks the spirit, and past
  //    100% the rope snaps (break event, spirit freed).
  check('tension_rope', () => {
    const rng = new Rng(11);
    const mods = { catchRadius: 1, reach: 1, slingSpeed: 1 };
    const mkHeld = () => {
      const s = new Spirit('bao', 400, 320, rng, 1);
      s.state = 'held';
      const n = new NoodleLasso(noodleById('udon'));
      n.mode = 'held';
      n.held = [s];
      n.tipX = s.x; n.tipY = s.y;
      return { s, n };
    };
    // strain climbs and the window opens on schedule
    const a = mkHeld();
    let breaks = 0;
    const ev = { onTensionBreak: () => { breaks += 1; } };
    for (let i = 0; i < 30; i++) a.n.update(DT, 300, 320, 300, 320, [a.s], mods, ev);
    if (!(a.n.tension > 0.15 && a.n.tension < TUNING.agedWindow)) return `tension=${a.n.tension.toFixed(2)} after 0.5s`;
    if (a.n.agedReady) return 'aged window opened early';
    for (let i = 0; i < 90 && !a.n.agedReady; i++) a.n.update(DT, 300, 320, 300, 320, [a.s], mods, ev);
    if (!a.n.agedReady) return `aged window never opened (tension=${a.n.tension.toFixed(2)})`;
    const out = a.n.sling(300, 320, 700, 320, mods);
    if (!(out.length === 1 && out[0].agedShot === true && out[0].state === 'slung')) return 'aged sling not marked';
    if (a.n.tension !== 0) return 'tension not reset after sling';
    // greedy hold snaps the rope and frees the spirit
    const b = mkHeld();
    for (let i = 0; i < 200 && breaks === 0; i++) b.n.update(DT, 300, 320, 300, 320, [b.s], mods, ev);
    if (breaks !== 1) return `breaks=${breaks}`;
    if (b.s.state !== 'free' || b.n.holding) return 'spirit not freed on snap';
    return true;
  });

  // 9. Style meter: points climb C→SS with the right multipliers,
  //    rank rises are reported once, and idle decay drops the rank.
  check('style_meter', () => {
    const st = new StyleMeter();
    if (st.multiplier !== 1.0 || st.rank.rank !== 'C') return 'starts above C';
    if (st.add('multiSnag') !== null) return 'rose on 30pts';
    const rose = st.add('pileDriver'); // 65 → B
    if (!rose || rose.rank !== 'B' || st.multiplier !== 1.15) return `rank=${st.rank.rank} mult=${st.multiplier}`;
    st.add('aged'); st.add('aged'); st.add('multiSnag'); // 145 → A
    if (st.rank.rank !== 'A' || st.multiplier !== 1.3) return `rank=${st.rank.rank}`;
    for (let i = 0; i < 12; i++) st.add('pileDriver'); // → SS
    if (st.rank.rank !== 'SS' || st.multiplier !== 2.0) return `rank=${st.rank.rank} mult=${st.multiplier}`;
    if (st.bestRankIdx !== 4) return 'best rank not tracked';
    for (let i = 0; i < 60 * 60; i++) st.update(DT); // 60s idle → full decay
    if (st.points !== 0 || st.rank.rank !== 'C') return `decay left points=${st.points} rank=${st.rank.rank}`;
    return true;
  });

  // 10. Midnight Heat: skill events fill the gauge, 100 ignites 6s of
  //     ×2, the gauge cannot refill while burning, and it cools after.
  check('midnight_heat', () => {
    const sc = new Scoring();
    if (sc.addHeat('multiSnag') || sc.heat !== 25) return `heat=${sc.heat}`;
    sc.addHeat('aged'); sc.addHeat('multiSnag'); // 75
    if (sc.addHeat('pinball')) return 'ignited at 85';
    if (!sc.addHeat('pileDriver')) return 'no ignition at 100';
    if (!sc.heatActive || sc.heatT !== 6 || sc.heat !== 0) return `heatT=${sc.heatT} heat=${sc.heat}`;
    if (sc.addHeat('aged')) return 'refilled while burning';
    for (let i = 0; i < 60 * 7; i++) sc.update(DT);
    if (sc.heatActive) return 'heat never cooled';
    // fever is the ×3 summit at chain 25, 10 seconds long
    if (sc.feverDur !== 10) return `feverDur=${sc.feverDur}`;
    return true;
  });

  // 11. Night events: one seeded roll per night, 45s, multipliers and
  //     the still-hour time factor follow the table, then it ends.
  check('night_events', () => {
    const ev = new NightEvent();
    if (ev.active || ev.scoreMult !== 1 || ev.spawnMult !== 1 || ev.timeFactor !== 1) return 'not idle at birth';
    const def = ev.trigger(new Rng(20261202));
    if (!ev.active || !ev.fired || ev.t !== 45) return `t=${ev.t}`;
    if (!NIGHT_EVENTS[ev.id] || def !== NIGHT_EVENTS[ev.id]) return 'def mismatch';
    if (ev.id === 'hungryHour' && ev.scoreMult !== 3) return 'hungry mult';
    if (ev.id === 'lanternRush' && ev.spawnMult !== 0.5) return 'rush spawn';
    if (ev.id === 'stillHour' && ev.timeFactor !== 0.6) return 'still factor';
    for (let i = 0; i < 60 * 46; i++) ev.update(DT);
    if (ev.active || ev.id !== null) return 'event never ended';
    ev.reset();
    if (ev.fired) return 'reset kept fired';
    return true;
  });

  // 12. Synergies: all eight pairs exist with real recipes, a pair
  //     unlocks exactly when its second half lands (mod folds in),
  //     and the unlock survives the night-start snapshot roundtrip.
  check('synergies', () => {
    if (SYNERGIES.length !== 8) return `count=${SYNERGIES.length}`;
    for (const s of SYNERGIES) {
      for (const id of s.pair) if (!recipeById(id) || recipeById(id).id !== id) return `bad pair ${s.id}:${id}`;
    }
    const st = new GameState();
    const syn = SYNERGIES.find((s) => s.id === 'ghost-magnet');
    st.applyRecipe(recipeById(syn.pair[0]));
    if ((st.synergiesDone || []).includes(syn.id)) return 'unlocked on first half';
    const before = st.mods.catchRadius;
    st.applyRecipe(recipeById(syn.pair[1]));
    if (!(st.synergiesDone || []).includes(syn.id)) return 'not unlocked on pair';
    if (Math.abs(st.mods.catchRadius - before * 1.4) > 1e-9) return `catchRadius=${st.mods.catchRadius}`;
    st.snapshotNightStart();
    st.synergiesDone = [];
    st.restoreNightStart();
    if (!(st.synergiesDone || []).includes(syn.id)) return 'snapshot lost synergy';
    // STORM NOODLE guard: an armed chain survives one expiry per 30s
    const sc = new Scoring();
    sc.chainGuard = true;
    sc.chain = 7; sc.chainT = 0.01;
    sc.update(DT);
    if (sc.chain !== 7 || !sc.justGuarded) return `guard chain=${sc.chain}`;
    sc.chainT = 0.01;
    sc.update(DT);
    if (sc.chain !== 0) return 'guard fired twice inside cooldown';
    return true;
  });

  // 13. Unlocks: three medal noodles ride base counter slots, charms
  //     and the drowner modifier land in resetRun exactly as priced.
  check('unlocks', () => {
    if (NOODLE_DEFS.length !== 7) return `noodles=${NOODLE_DEFS.length}`;
    const ids = new Set(NOODLE_DEFS.map((n) => n.id));
    for (const n of NOODLE_DEFS) {
      if (n.countsAs && !ids.has(n.countsAs)) return `countsAs ${n.countsAs} missing`;
    }
    const gated = NOODLE_DEFS.filter((n) => n.medals);
    if (gated.length !== 3 || gated.map((n) => n.medals).join(',') !== '8,14,20') return 'medal gates wrong';
    const st = new GameState();
    st.lifeMedals = 25;
    st.resetRun();
    if (st.lives !== 4) return `lantern charm lives=${st.lives}`;
    if (st.mods.chainWindow !== 0.5) return `chain charm=${st.mods.chainWindow}`;
    st.modifiers.drowner = true;
    st.resetRun();
    if (st.lives !== 1 || st.mods.scoreMult !== 2) return `drowner lives=${st.lives} mult=${st.mods.scoreMult}`;
    // counter law through countsAs: WHISK catches a RAMEN-weak spirit,
    // LAVA (udon slot) cannot
    const rng2 = new Rng(7);
    const weak = new Spirit('bao', 300, 300, rng2, 1);
    const mk = (defId) => {
      const s = new Spirit(weak.type, 300, 300, rng2, 1);
      const lasso = new NoodleLasso(noodleById(defId));
      lasso.mode = 'flying';
      lasso.tipX = 300; lasso.tipY = 300; lasso.goalX = 300; lasso.goalY = 300;
      lasso.update(DT, 300, 340, 300, 340, [s], { catchRadius: 1 }, NO_EVENTS);
      return s.state === 'held';
    };
    if (weak.def.weakTo === 'ramen') {
      if (!mk('whisk')) return 'whisk failed ramen catch';
      if (mk('lava')) return 'lava caught ramen spirit';
    }
    return true;
  });

  return results;
}
