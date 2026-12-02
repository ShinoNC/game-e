// engine/selftest.js — boot-time invariants over the real core
// modules, run once at startup and on demand via __slurp.runSelfTests().
// Each check builds its own throwaway objects with its own seeded rng,
// so the live game state is never touched. Returns
// { checkName: { pass, detail } } for every invariant.

import { Rng } from './rng.js';
import { GameState } from '../core/state.js';
import { Spirit } from '../core/spirits.js';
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

  return results;
}
