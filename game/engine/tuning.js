// engine/tuning.js — live balance knobs. Defaults match tuning.json at
// the game root; loadTuning() fetches that file once at boot so a knob
// can be retuned without touching code, and window.__tuning get/set
// adjusts the same values live during a playtest. Every value here is
// a multiplier (1 = shipped balance) except chainWindowBonus (seconds).

export const TUNING = {
  spawnIntervalScale: 1, // spirit spawn interval multiplier
  dmgScale: 1,           // player-dealt damage multiplier (spirits + boss)
  hitStopScale: 1,       // feedback hit-stop duration multiplier
  shakeScale: 1,         // camera trauma multiplier
  playerSpeedScale: 1,   // chef move speed multiplier
  spiritSpeedScale: 1,   // spirit move speed multiplier
  chainWindowBonus: 0,   // extra seconds on the chain window
  brothGainScale: 1,     // broth meter gain multiplier
  tensionRate: 0.45,     // tension gained per second while holding a spirit (breaks at 1)
  agedWindow: 0.7,       // tension fraction where the AGED window opens (closes at 1)
};

// Fetch tuning.json once (same directory tree as this module). Any
// failure — file:// play, offline, bad JSON — leaves the defaults,
// which are exactly the shipped balance.
export function loadTuning() {
  try {
    fetch(new URL('../tuning.json', import.meta.url))
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (!j) return;
        for (const k of Object.keys(TUNING)) {
          if (typeof j[k] === 'number' && Number.isFinite(j[k])) TUNING[k] = j[k];
        }
      })
      .catch(() => {});
  } catch { /* defaults stand */ }
}

// Live get/set hook for playtests: __tuning.set('dmgScale', 1.2).
export function installTuningHook() {
  window.__tuning = {
    get: (k) => TUNING[k],
    set: (k, v) => {
      if (k in TUNING && typeof v === 'number' && Number.isFinite(v)) TUNING[k] = v;
      return TUNING[k];
    },
    values: TUNING,
  };
}
