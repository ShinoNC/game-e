// MIDNIGHT SLURP — main loop and game orchestration.
// Fixed 60Hz timestep, seeded RNG: the same seed + inputs replay exactly.
// ?shot=play|fever|title|draft|boss|end&seed=N stages deterministic screenshots.

import { Rng, clamp, dist } from './engine/rng.js';
import { TUNING, loadTuning, installTuningHook } from './engine/tuning.js';
import { runSelfTests } from './engine/selftest.js';
import { Input } from './engine/input.js';
import { ParticleField, spawnChainBurst } from './engine/particles.js';
import { Feel } from './engine/feel.js';
import { MusicEngine } from './engine/audio.js';
import { Camera } from './engine/camera.js';
import { GameState, SCREENS, NIGHT_SECONDS } from './core/state.js';
import { Player, ARENA, setDashboardArena, SKINS, CHARM_MEDALS, CHARM_BROTH_BONUS } from './core/player.js';
import { NoodleLasso } from './core/noodles.js';
import { BrothMeter } from './core/broth.js';
import { Scoring } from './core/scoring.js';
import { StyleMeter, STYLE_POINTS } from './core/style.js';
import { NightEvent } from './core/events.js';
import { Spirit, spawnSpirit } from './core/spirits.js';
import { Boss } from './core/boss.js';
import { NOODLE_DEFS } from './content/noodles-def.js';
import { nightDef, nightTotalSpirits } from './content/nights.js';
import { bossDef } from './content/bosses.js';
import { draftThree, recipeById, RECIPE_SETS, SYNERGIES, draftCost } from './content/recipes.js';
import { Market } from './world/market.js';
import { LanternStrings } from './world/lanterns.js';
import { FloorStains } from './world/stains.js';
import { drawHud, drawFeverVignette } from './ui/hud.js';
import { drawTitle, drawHowTo, drawGuide, drawPause, drawNightIntro, drawBossIntro, drawGameOver, drawVictory, drawInfo, MENU_ITEMS, menuItemRect, pauseVolumeRect, pauseMuteRect, setHeroSkin } from './ui/screens.js';
import { drawDraft, draftPickAt } from './ui/cards.js';
import { drawDashboard } from './ui/dashboard.js';
import { drawMap } from './ui/map.js';
import { PALETTE } from './engine/palette.js';
import { setInkTime, paperGrain, traceRoughCircle, watercolor } from './engine/ink.js';

const W = 1024, H = 640;
// speaker icon, mid-right edge of the scene (live play only, never in
// shots) — clear of the HUD's top strip and bottom band
const MUTE_RECT = { x: W - 46, y: H / 2 - 19, w: 38, h: 38 };
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');

// Display scaling: the sim always runs in logical 1024×640 coordinates.
// The canvas fills the whole viewport (CSS 100vw × 100vh) and the scene
// scales UNIFORMLY (one scale for X and Y, centred), so the chef never
// distorts at any window ratio; the leftover bands become dark lantern
// bars. Input converts client coords through the same offset + scale.
let viewScale = 1;
let viewOffX = 0;
let viewOffY = 0;
let shotSized = false;
let inputRef = null; // set once Input exists; fitCanvas may run before it
function fitCanvas() {
  if (SHOT) {
    // Guard: shot mode renders once and freezes; re-assigning canvas.width
    // would wipe that frame, so size it exactly once. Shot mode always
    // renders the exact 1024×640 frame — no letterbox, scale 1.
    if (shotSized) return;
    shotSized = true;
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    canvas.width = W;
    canvas.height = H;
    viewScale = 1;
    viewOffX = 0;
    viewOffY = 0;
    inputRef?.setView(1, 0, 0);
    return;
  }
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cw = canvas.clientWidth || W;
  const ch = canvas.clientHeight || H;
  canvas.width = Math.round(cw * dpr);
  canvas.height = Math.round(ch * dpr);
  viewScale = Math.min(canvas.width / W, canvas.height / H);
  viewOffX = (canvas.width - W * viewScale) / 2;
  viewOffY = (canvas.height - H * viewScale) / 2;
  inputRef?.setView(viewScale / dpr, viewOffX / dpr, viewOffY / dpr);
}
window.addEventListener('resize', fitCanvas);
window.addEventListener('orientationchange', fitCanvas);
fitCanvas();
requestAnimationFrame(fitCanvas);
const SEED = parseInt(params.get('seed') || '20261202', 10);

let rng = new Rng(SEED); // re-seeded by DAILY RUN (date seed)
const input = new Input(canvas);
inputRef = input;
fitCanvas(); // sync the letterbox view into input now that it exists
const state = new GameState();
state.seed = SEED; // shown in the control bars (SEED 20261202)
setDashboardArena(state.dashboard);
const player = new Player();
player.drawScale = 1.3; // gameplay chef reads at hero size (~120px)
player.skin = SKINS[state.skinIdx || 0];
setHeroSkin(player.skin);

// cycle medal-unlocked chef skins on the title screen ([ / ])
function cycleSkin(dir) {
  const unlocked = SKINS.filter((s) => (state.lifeMedals || 0) >= s.medals);
  if (unlocked.length < 2) return;
  const cur = unlocked.indexOf(SKINS[state.skinIdx || 0]);
  const next = unlocked[(cur + dir + unlocked.length) % unlocked.length];
  state.skinIdx = SKINS.indexOf(next);
  player.skin = next;
  setHeroSkin(next);
  audio.snag();
}
const scoring = new Scoring();
const style = new StyleMeter(); // STYLE rank C→SS — skill's score language
const nightEvent = new NightEvent(); // one 45s rhythm-break per night
const broth = new BrothMeter();
const feel = new Feel();
const particles = new ParticleField();
const camera = new Camera(W, H);
const audio = new MusicEngine();
const market = new Market(new Rng(SEED + 7));
const lanterns = new LanternStrings(new Rng(SEED + 13));
const stains = new FloorStains();

let noodleIdx = 0;
let noodle = new NoodleLasso(NOODLE_DEFS[0]);
let spirits = [];
let projectiles = [];
let boss = null;
let spawnQueue = [];
let spawnT = 0;
let waveSpawned = 0;
let waveTotal = 0;
let time = 0;
let attractT = 0;
let gravityFlip = false;
let pressBufferT = 0; // seconds a click stays buffered while the noodle is busy
let tensionTickT = 0; // cadence for the rope-strain audio ticks
let wasAged = false; // AGED window edge detector (one ding per entry)

const statusEl = document.getElementById('status');
function announce(msg) { if (statusEl) statusEl.textContent = msg; }
let lastAnnouncedScreen = state.screen;

// ---------------- night flow ----------------

function startNight(n) {
  state.night = n;
  state.nightTime = 0;
  state.introNote = null; // nightFailed re-sets it after this call
  // the furthest night ever entered — title lanterns read this, so a
  // fresh run can never overwrite a deeper run's progress
  state.maxNightReached = Math.max(state.maxNightReached || 0, n);
  // every night opens with a full broth meter (100%); the BROTH CHARM
  // (10 medals banked) adds +25 capacity on top, every night
  broth.max = 100 * (state.mods.brothMax || 1) + ((state.lifeMedals || 0) >= CHARM_MEDALS ? CHARM_BROTH_BONUS : 0);
  broth.value = broth.max;
  // the chart's single source: score as this night begins (retry of the
  // same night re-records the same restored value)
  state.nightStartScores[n - 1] = state.score;
  state.runActive = true;
  player.hp = 100;
  state.nightWhipBonus = 0; // SHARP NOODLE purchases last one night only
  state.servedThisNight = 0;
  state.hitThisNight = false;
  state.reviveUsed = false;
  const nd = nightDef(n);
  spawnQueue = [];
  for (const [type, count] of nd.roster) for (let i = 0; i < count; i++) spawnQueue.push(type);
  // deterministic shuffle
  for (let i = spawnQueue.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    [spawnQueue[i], spawnQueue[j]] = [spawnQueue[j], spawnQueue[i]];
  }
  waveTotal = spawnQueue.length;
  // the night only clears once this many spirits are served (KO'd) —
  // spirits that touch the chef or flee at dawn never count
  state.serveTarget = Math.ceil(waveTotal * 0.6);
  state.snapshotNightStart();
  // no banner, floater or chain from the last fight opens this night
  feel.clear();
  scoring.reset(); style.reset(); nightEvent.reset();
  waveSpawned = 0;
  spawnT = 0.8;
  pressBufferT = 0;
  spirits = [];
  projectiles = [];
  boss = null;
  gravityFlip = false;
  noodle = new NoodleLasso(NOODLE_DEFS[noodleIdx]);
  player.x = 512; player.y = 400;
  state.go(SCREENS.NIGHT_INTRO);
  announce(`Night ${n}: ${nd.name}`);
}

function startBoss() {
  const nd = nightDef(state.night);
  boss = new Boss(nd.boss, 512, 220);
  state.go(SCREENS.BOSS_INTRO);
  audio.duck(-4, 0.8);
  audio.fanfare();
  announce(`Boss: ${bossDef(nd.boss).name}`);
}

// A night ends when every spirit is gone — but it only CLEARS when the
// serve target was met. Otherwise the night is failed and retried from
// its exact start snapshot: no free pass to the next night.
function endNight() {
  if (state.servedThisNight >= state.serveTarget) nightCleared();
  else nightFailed();
}

function nightFailed() {
  const n = state.night;
  const target = state.serveTarget;
  audio.hurt();
  state.restoreNightStart();
  // A failed night costs a lantern: the retry restores score, tips and
  // recipes from the night-start snapshot, but never the life — so a
  // chef who serves nobody loses the run for real instead of looping
  // the same night forever.
  state.lives = Math.max(0, state.lives - 1);
  if (state.lives <= 0 && !tryRevive()) {
    state.finishRun(false);
    input.clearLatches();
    state.go(SCREENS.GAMEOVER);
    audio.gameOver();
    announce('Game over. The stall closes.');
    return;
  }
  state.runActive = true;
  scoring.reset(); style.reset();
  startNight(n);
  // the fail message rides on the retry intro — a callout fired before
  // startNight was wiped by its feel.clear(), so the reset looked silent
  state.introNote = `NOT ENOUGH SERVED — serve ${target} spirits before dawn. The failed night costs a lantern (${state.lives} left).`;
  announce(`Night ${n} failed: serve ${target} spirits`);
}

function nightCleared() {
  // DAWN BONUS: the night pays out on how clean it was — remaining
  // lantern health × the STYLE rank you held at the whistle
  const dawnBonus = Math.round(500 * (Math.max(0, player.hp) / 100) * style.multiplier);
  if (dawnBonus > 0) {
    state.score += dawnBonus;
    if (state.score > state.bestScore) state.bestScore = state.score;
  }
  // bank this night's score for the SCORE BY NIGHT chart
  state.nightScores[state.night - 1] = state.score - (state.nightStart?.score ?? 0);
  // boss rush jumps straight to night 3 — it never "survives" nights 1–2
  if (state.mode !== 'bossrush') state.nightsSurvived = state.night;
  // clearing a night relights every lantern and the chef starts the
  // next night at full health (startNight sets hp back to 100)
  state.lives = Math.max(state.lives, 3);
  scoring.reset(); style.reset();
  if (state.night === 7 && !state.endless) {
    // dawn reached — the run stays alive on the VICTORY screen: ENTER
    // dives into ENDLESS MIDNIGHT, ESC banks the win (finishRun there)
    state.endless = true;
    input.clearLatches();
    state.go(SCREENS.VICTORY);
    if (dawnBonus > 0) feel.callout(`DAWN BONUS +${dawnBonus}`, 'clean night, high style', '#FFD166', 52);
    audio.fanfare();
    announce('Dawn breaks. Endless Midnight awaits.');
    return;
  }
  state.draftChoices = draftThree(rng, state.ownedRecipes);
  state.rerollsLeft = 1;
  // no combat floater ("+30 TIPS" and friends) leaks onto the draft screen
  feel.clear();
  state.go(SCREENS.DRAFT);
  if (dawnBonus > 0) feel.callout(`DAWN BONUS +${dawnBonus}`, 'clean night, high style', '#FFD166', 52);
  announce('Choose a recipe');
}

// ---------------- combat events ----------------

// One scored skill shot: feed the STYLE meter; a rank rise announces
// itself (callout + climb + shake) and the run remembers its peak.
const hasSynergy = (id) => (state.synergiesDone || []).includes(id);

function styleEvent(kind) {
  const rose = style.add(kind);
  state.styleBest = ['C', 'B', 'A', 'S', 'SS'][style.bestRankIdx];
  if (rose) {
    feel.callout(`STYLE ${rose.rank}!`, `score ×${rose.mult.toFixed(2).replace(/0$/, '')}`, rose.color, 56);
    audio.rankUp(style.rankIdx);
    feel.feedback('small');
  }
  // the same scored events stoke MIDNIGHT HEAT — the frequent peak
  if (scoring.addHeat(kind)) {
    feel.callout('MIDNIGHT HEAT!', '×2 score — six seconds', '#FF7A3C', 58);
    feel.slowMo(0.85, 6);
    audio.combo(10);
    feel.feedback('small');
  }
}

const events = {
  onSnag(s) {
    audio.snag();
    particles.sparks(s.x, s.y, 8, rng);
    if (noodle.def.special === 'lightning') chainLightning(s, 1);
  },
  onPerfectCatch(s) {
    // caught inside the 120ms window after spawn / a sharp turn —
    // FRESH CATCH: +250 on the spot, ×1.5 when served, style points
    state.score += 250;
    feel.floater(s.x, s.y - 46, 'FRESH CATCH +250', '#FFD166', 24);
    particles.sparks(s.x, s.y, 14, rng, '#FFD166');
    audio.perfect();
    styleEvent('freshCatch');
  },
  onMultiSnag(s) {
    feel.callout('DOUBLE GRAB! ×2', 'one throw, two spirits', '#57E6C4', 52);
    particles.sparks(s.x, s.y, 16, rng, '#57E6C4');
    audio.combo(5);
    styleEvent('multiSnag');
  },
  onPileDriver(s) {
    if (!s) return;
    feel.callout('PILE-DRIVER!', 'one swing, three down', '#FF9E4A', 54);
    audio.combo(8);
    styleEvent('pileDriver');
  },
  onWrongCatch(s) {
    // wrong noodle: the spirit slips off the rope — same shudder + hint
    // feedback as a resisted hit, no text label
    if (s.resistT > 0.2) return; // tip still crossing it — one flash per pass
    resistFeedback(s);
  },
  onSlip(s) {
    feel.floater(s.x, s.y - 30, 'SLIPPED! USE RAMEN', '#7FE3FF', 16);
    particles.sparks(s.x, s.y, 6, rng, '#7FE3FF');
  },
  onTensionBreak(s) {
    // the rope strained past 100%: the spirit tears free and bites —
    // damage + combo reset ride the normal hurt path
    if (state.screen !== SCREENS.PLAYING) return; // title demo never bites
    feel.floater(s.x, s.y - 34, 'SNAPPED!', '#FF5A3C', 22);
    particles.sparks(s.x, s.y, 16, rng, '#FF5A3C');
    audio.snapBreak();
    if (!player.invulnerable) hurtPlayer('bitten by a snapped spirit');
  },
  onWhipHit(s) {
    audio.whip();
    applyWhipDamage(s);
    if (noodle.def.special === 'lightning' || noodle.def.special === 'tether') chainLightning(s, 1);
    // LAVA: the molten rope scorches the floor and burns the crowd
    if (noodle.def.special === 'lava') {
      stains.fire(s.x, s.y + s.radius * 0.5, rng);
      for (const n of spirits) {
        if (n === s || n.state !== 'free' || n.hp <= 0) continue;
        if (dist(s.x, s.y, n.x, n.y) < 60) damageSpirit(n, 1, 'burn');
      }
    }
    const kb = noodle.def.knockback * state.mods.knockback;
    const d = dist(player.x, player.y, s.x, s.y) || 1;
    s.x += ((s.x - player.x) / d) * kb * 0.06;
    s.y += ((s.y - player.y) / d) * kb * 0.06;
    // medium tier, but the freeze deepens with the combo and the shake
    // grows with every body this swing has already ploughed through
    const hs = 0.055 + Math.min(0.045, scoring.chain * 0.004);
    const trauma = 0.35 + Math.min(0.3, Math.max(0, noodle.whipHits - 1) * 0.1);
    feel.feedback('medium', { freeze: [player, s], hitStop: hs, trauma });
    // BURNING TONGUE: the scorch jumps to every spirit crowded near
    if (hasSynergy('burning-tongue')) {
      for (const n of spirits) {
        if (n === s || n.state !== 'free' || n.hp <= 0) continue;
        if (dist(s.x, s.y, n.x, n.y) < 90) {
          particles.sparks(n.x, n.y, 4, rng, '#FF7A3C');
          damageSpirit(n, 1, 'burn');
        }
      }
    }
  },
  onKO(s, source) {
    state.spiritsSlurped += 1;
    state.servedThisNight += 1;
    state.lifeSlurped += 1;
    state.koCount += 1;
    // AGED shots pay double: the aged spirit's own KO and any KO it
    // dealt while piercing both carry the ×2
    let baseScore = s.perfectCaught ? Math.round(s.def.score * 1.5) : s.def.score;
    if (s.agedShot || s.killedByAged) baseScore *= 2;
    if (nightEvent.scoreMult > 1) baseScore *= nightEvent.scoreMult;
    s.killedByAged = false;
    const gained = scoring.onKO(baseScore, state.mods, feel, audio, s.x, s.y, style.multiplier);
    state.score += gained;
    // BEST tracks the live score too — a run that ends without
    // finishRun (quit to title mid-run) must not leave BEST at 0
    if (state.score > state.bestScore) state.bestScore = state.score;
    const tipGain = Math.round((gained / 4) * (hasSynergy('sweet-tooth') ? 1.25 : 1) * ((state.lifeMedals || 0) >= 15 ? 1.1 : 1));
    state.tips += tipGain;
    state.runTips += tipGain;
    state.lifeTips += tipGain;
    if (scoring.chain === 25) state.frenzies += 1; // MIDNIGHT FRENZY just lit
    if (!state.slurpedTypes.includes(s.type)) state.slurpedTypes.push(s.type);
    feel.floater(s.x, s.y - 42, `SERVED +${tipGain} TIPS`, '#FFD166', 16);
    state.bestChain = Math.max(state.bestChain, scoring.bestChain);
    state.lifeBestChain = Math.max(state.lifeBestChain, scoring.bestChain);
    broth.gain(7 * TUNING.brothGainScale);
    spawnChainBurst(particles, s.x, s.y, scoring.chain, rng);
    stains.spirit(s.x, s.y, rng);
    if (s.def.behaviour === 'splitter' && !s.isWisplet) {
      for (let i = 0; i < 2; i++) {
        const w = new Spirit('wisp', s.x + rng.range(-16, 16), s.y + rng.range(-10, 10), rng, 1.15);
        w.isWisplet = true;
        w.hp = 1; w.maxHp = 1; w.radius = 13;
        w.def = { ...w.def, score: 80 };
        spirits.push(w);
      }
    }
    if (state.mods.bonusSpark && state.koCount % 10 === 0) {
      state.score += 500;
      feel.floater(s.x, s.y - 40, 'ROCK SUGAR +500', '#FFD166', 20);
    }
    // GOLDEN HOUR: every fifth KO bursts into fireworks and +250
    if (hasSynergy('golden-hour') && state.koCount % 5 === 0) {
      state.score += 250;
      particles.sparks(s.x, s.y, 16, rng, '#FFD166');
      feel.floater(s.x, s.y - 58, 'GOLDEN HOUR +250', '#FFD166', 20);
    }
    if (scoring.chain >= 5) camera.punch(0.03);
    audio.slap();
    // pitch ladder: each KO in the chain climbs the pentatonic scale
    audio.koNote(scoring.chain);
    // the night's final serve lands in slow motion — 300ms at 0.3×
    if (state.serveTarget > 0 && state.servedThisNight >= state.serveTarget) feel.slowMo(0.3, 0.3);
  },
  onArmorClang(s) {
    particles.sparks(s.x, s.y, 5, rng, '#FFD166');
    feel.floater(s.x, s.y - 30, 'ARMORED!', '#FFD166', 17);
  },
  onWallBounce(s) {
    particles.sparks(s.x, s.y, 6, rng);
    // a slung spirit smacking a wall always takes the hit — armored
    // brutes crack for 2, everything else for 1 (HOW TO PLAY's pinball).
    // An AGED shot cracks twice as hard.
    const base = s.def.behaviour === 'armored' ? 2 : 1;
    damageSpirit(s, s.agedShot ? base * 2 : base, 'wall');
  },
  onSplashHit(s, dmg) {
    damageSpirit(s, dmg, 'splash');
    particles.droplets(s.x, s.y, 8, rng);
    stains.broth(s.x, s.y, rng);
  },
  onShoot(s, ux, uy) {
    projectiles.push({ x: s.x, y: s.y, vx: ux * 210, vy: uy * 210, r: 8, kind: 'steam', life: 2.4 });
  },
  onTrail(s) {
    projectiles.push({ x: s.x, y: s.y + 8, vx: 0, vy: 0, r: 12, kind: 'fire', life: 1.6, ground: true });
  },
  onBossAim(b) {
    // the charge telegraph is up — duck the music so the warning reads
    audio.duck(-4, 0.7);
  },
  onBossPhase(b, ph) {
    feel.callout(ph.name, b.def.name, '#FF5A3C', 56);
    feel.feedback('heavy', { x: b.x, y: b.y, color: '#FFD166', field: particles, rng });
    audio.duck(-5, 0.9);
    audio.bossHit();
  },
  onBossSpit(b, ux, uy) {
    for (let i = -1; i <= 1; i++) {
      const a = Math.atan2(uy, ux) + i * 0.28;
      projectiles.push({ x: b.x, y: b.y, vx: Math.cos(a) * 250, vy: Math.sin(a) * 250, r: 9, kind: 'fire', life: 2.6 });
    }
    audio.splash();
  },
  onBossDevour(b) {
    let eaten = 0;
    for (const s of spirits) {
      if (s.state === 'free' && dist(b.x, b.y, s.x, s.y) < 190) {
        s.hp = 0;
        eaten++;
      }
    }
    if (eaten) {
      b.hp = Math.min(b.maxHp, b.hp + eaten * 2);
      feel.floater(b.x, b.y - 70, `DEVOURED x${eaten}`, '#FF5A3C', 22);
      particles.burst(b.x, b.y, 24, '#E8A838', 260, 0.6, 3, rng);
    }
  },
  onBossLeftovers(b) {
    for (let i = 0; i < 3; i++) {
      const s = new Spirit(rng.pick(['mochi', 'bao', 'wisp']), b.x + rng.range(-70, 70), b.y + rng.range(-40, 40), rng, 1.1);
      spirits.push(s);
    }
    feel.floater(b.x, b.y - 70, 'LEFTOVERS!', '#8AD8C8', 22);
  },
  onBossSummon(b, type) {
    spirits.push(new Spirit(type, b.x + rng.range(-90, 90), b.y + rng.range(-30, 60), rng, 1.1));
  },
  onBossCharge(b) {
    feel.feedback('small');
    particles.steam(b.x, b.y + 20, 6, rng);
  },
  onBossKO(b) {
    state.bossesBeaten += 1;
    state.score += Math.round(b.def.score * state.mods.scoreMult);
    if (state.score > state.bestScore) state.bestScore = state.score;
    feel.callout('BOSS SLURPED!', b.def.name, '#FFD166', 68);
    // heavy tier: 100ms hold on the chef (the boss is gone), full trauma
    feel.feedback('heavy', { freeze: [player] });
    particles.burst(b.x, b.y, 90, '#FFD166', 420, 1, 3.4, rng);
    particles.burst(b.x, b.y, 50, '#57E6C4', 320, 0.8, 3, rng);
    stains.spirit(b.x, b.y, rng);
    audio.fanfare();
    boss = null;
    gravityFlip = false;
    if (spawnQueue.length === 0 && spirits.every((s) => s.hp <= 0)) endNight();
  },
};

// Shared wrong-noodle feedback: the spirit shudders, its counter badge
// pulses, and the HUD hint lights up in the counter noodle's colour.
function resistFeedback(s) {
  const counter = NOODLE_DEFS.find((n) => n.id === s.def.weakTo);
  s.resistT = 0.35;
  s.hitFlash = Math.max(s.hitFlash, 0.2);
  particles.sparks(s.x, s.y, 5, rng, counter.glow);
  state.counterHintT = 1.4;
  state.counterHintColor = counter.glow;
}

function damageSpirit(s, amount, source, noodleId) {
  if (s.hp <= 0) return;
  // Counter rule: only the spirit's counter noodle can hurt it. A wrong
  // noodle — whip, sling, wall bounce, splash or lightning — deals zero
  // damage: the spirit shudders, its badge pulses and the HUD hint lights
  // up in the counter colour, but its HP does not move.
  const effNoodle = noodleId ?? (noodle.def.countsAs || noodle.def.id);
  if (s.def.weakTo && effNoodle !== s.def.weakTo) {
    resistFeedback(s);
    return;
  }
  const amt = amount > 0 ? Math.max(1, Math.round(amount * TUNING.dmgScale)) : amount;
  const landed = s.damage(amt, events, source, noodleId);
  // every landed hit shows its number, so a working counter reads at once
  if (landed && amt > 0) {
    feel.floater(s.x, s.y - s.radius - 44, `-${amt}`, '#FFF3E0', 14);
  }
}

// Counter rule, shared by every whip strike — the held spirit being
// slammed around AND the free spirits it sweeps through: the spirit's
// weakTo noodle deals full whip damage; any other noodle deals one
// less (min 0). A resisted hit never prints text over the fight: the
// spirit shudders, its counter badge pulses, sparks fly in the counter
// noodle's colour and the HUD counter hint lights up — the badge
// number (NOODLE RACK 1–4) already says which noodle to switch to.
// One whip-damage number everywhere: noodle base + recipe mods + the
// mid-night SHARP NOODLE purchase (resets every night).
function whipDamageNow() {
  return noodle.def.whipDamage + state.mods.whipDamage + (state.nightWhipBonus || 0);
}

function applyWhipDamage(s) {
  // full whip damage on paper — damageSpirit's counter gate zeroes it
  // (with shudder + hint feedback) when this noodle is not the counter
  const dmg = whipDamageNow();
  if (dmg > 0) damageSpirit(s, dmg, 'whip', noodle.def.countsAs || noodle.def.id);
}

// CELLOPHANE's signature: an arc that jumps from the struck spirit to up
// to three nearby free spirits, dealing 1 damage each — crowd control.
function chainLightning(from, dmg) {
  const targets = spirits
    .filter((t) => t !== from && t.state === 'free' && t.hp > 0 && dist(from.x, from.y, t.x, t.y) < 190)
    .sort((a, b) => dist(from.x, from.y, a.x, a.y) - dist(from.x, from.y, b.x, b.y))
    .slice(0, noodle.def.chainTargets || 3);
  for (const t of targets) {
    particles.sparks(t.x, t.y, 6, rng, noodle.def.glow);
    feel.floater(t.x, t.y - 26, '⚡', noodle.def.glow, 18);
    damageSpirit(t, dmg, 'lightning');
  }
  if (targets.length) audio.snap?.();
}

// ---------------- update ----------------

function updatePlaying(dt, demo = false) {
  if (!demo) state.nightTime += dt;
  const mods = state.mods;
  const nd = nightDef(state.night);

  // noodle switch (keys 5–7 are medal unlocks — locked ones say so)
  for (let i = 0; i < NOODLE_DEFS.length; i++) {
    if (input.takeKey(String(i + 1))) {
      const need = NOODLE_DEFS[i].medals || 0;
      if ((state.lifeMedals || 0) < need) {
        feel.floater(player.x, player.y - 48, `${NOODLE_DEFS[i].name} — LOCKED · ${need} MEDALS`, '#FF5A3C', 16);
        audio.hurt();
        continue;
      }
      noodleIdx = i;
      noodle.setDef(NOODLE_DEFS[i]);
      feel.floater(player.x, player.y - 48, NOODLE_DEFS[i].name, NOODLE_DEFS[i].glow, 18);
      feel.floater(player.x, player.y - 30, NOODLE_DEFS[i].tag, '#FFF3E0', 13);
    }
  }

  // mid-night shop: spend the tin's tips without leaving the fight.
  // [B] broth refill 100 · [V] sharp noodle +1 whip damage 250 (max 3,
  // resets at dawn). Refusals announce themselves like the draft's.
  if (!demo && input.takeKey('b')) {
    if (state.tips >= 100 && broth.value < broth.max) {
      state.tips -= 100;
      broth.value = broth.max;
      feel.floater(player.x, player.y - 48, 'BROTH REFILLED −100', '#FFD166', 17);
      audio.fanfare();
    } else {
      feel.floater(player.x, player.y - 48, broth.value >= broth.max ? 'BROTH ALREADY FULL' : 'REFILL NEEDS 100 TIPS', '#FF5A3C', 15);
      audio.hurt();
    }
  }
  if (!demo && input.takeKey('v')) {
    if ((state.nightWhipBonus || 0) >= 3) {
      feel.floater(player.x, player.y - 48, 'NOODLE ALREADY RAZOR-SHARP', '#FF5A3C', 15);
      audio.hurt();
    } else if (state.tips >= 250) {
      state.tips -= 250;
      state.nightWhipBonus = (state.nightWhipBonus || 0) + 1;
      feel.floater(player.x, player.y - 48, `SHARP NOODLE +1 DMG −250 (${state.nightWhipBonus}/3)`, '#FFD166', 17);
      audio.fanfare();
    } else {
      feel.floater(player.x, player.y - 48, 'SHARP NOODLE NEEDS 250 TIPS', '#FF5A3C', 15);
      audio.hurt();
    }
  }

  // per-pair hit-stop: a frozen chef stands still while the rest of
  // the market keeps simulating
  const playerFrozen = (player.freezeT || 0) > 0;
  if (playerFrozen) player.freezeT -= dt;
  else player.update(dt, input, mods, feel, particles, rng);

  // gravity flip in THE LAST ORDER's final phase pulls the chef upward
  if (gravityFlip) player.y = clamp(player.y - 46 * dt, ARENA.top + player.radius, ARENA.bottom - player.radius);

  // --- noodle actions (frozen with the chef during hit-stop; latched
  // clicks wait in the input queue, so the freeze buffers input)
  if (!playerFrozen) {
  // A click is buffered while the noodle is flying, returning or whipping,
  // then fires as a throw or whip the moment it can act — rapid clicks
  // and clicks during the noodle's busy window are never swallowed.
  if (input.takeMousePressed()) pressBufferT = 0.8;
  if (pressBufferT > 0) {
    pressBufferT -= dt;
    if (noodle.mode === 'idle') {
      if (noodle.throwAt(player.handX, player.handY, input.mouseX, input.mouseY, mods)) audio.throwNoodle();
      pressBufferT = 0;
    } else if (noodle.holding && noodle.mode !== 'whipping') {
      if (noodle.startWhip(player.x, player.y)) {
        audio.whip();
        state.whips += 1;
        // the caught spirit takes the whip hit itself — catch, whip,
        // sling is the serve loop, and every step of it must land
        for (const s of [...noodle.held]) applyWhipDamage(s);
      }
      pressBufferT = 0;
    }
  }
  const released = input.takeMouseReleased();
  const right = input.takeRightPressed();
  if (released && noodle.holding && input.holdTime > 0.22) {
    const slung = noodle.sling(player.x, player.y, input.mouseX, input.mouseY, mods);
    if (slung.length) {
      audio.sling();
      // a sling reads different from a whip: burst + shake at release
      particles.sparks(player.handX, player.handY, 10, rng, '#FFD166');
      feel.feedback('small');
      if (slung[0].agedShot) {
        // HANG TIME paid off: the greedy hold converts to +400 flat
        audio.aged();
        state.score += 400;
        feel.callout('AGED TO PERFECTION +400', 'held to the brink', '#FFD166', 50);
        particles.sparks(slung[0].x, slung[0].y, 18, rng, '#FFD166');
        styleEvent('aged');
      }
    }
  }
  // tension strain audio: rising ticks while holding, one ding the
  // moment the AGED window opens
  if (noodle.holding) {
    tensionTickT -= dt;
    if (tensionTickT <= 0) {
      tensionTickT = 0.16;
      audio.tensionTick(noodle.tension);
    }
    if (noodle.agedReady && !wasAged) audio.aged();
    wasAged = noodle.agedReady;
  } else {
    wasAged = false;
  }
  if (right) {
    if (noodle.holding && noodle.mode !== 'whipping') {
      // Reel the held spirit(s) in close for a point-blank whip. Move the
      // spirits themselves — in 'held' mode the rope tip follows them.
      const pull = Math.min(0.9, 0.7 * mods.reel);
      for (const s of noodle.held) {
        s.x += (player.x - s.x) * pull;
        s.y += (player.y - s.y) * pull;
        particles.sparks(s.x, s.y, 6, rng, '#FFD166');
      }
      const h = noodle.held[0];
      if (h) feel.floater(h.x, h.y - 32, 'REELED!', '#FFD166', 16);
    } else if (!noodle.holding) {
      // Reel the nearest free spirit this noodle can actually catch —
      // reeling a wrong-counter spirit only sets up a throw that slips.
      let best = null, bd = 1e9;
      for (const s of spirits) {
        if (s.state !== 'free' || s.hp <= 0) continue;
        if (s.def.weakTo && s.def.weakTo !== noodle.def.id) continue;
        const d = dist(player.x, player.y, s.x, s.y);
        if (d < bd) { bd = d; best = s; }
      }
      if (best && bd < 520) {
        const d = bd || 1;
        const tx = player.x + ((best.x - player.x) / d) * 120;
        const ty = player.y + ((best.y - player.y) / d) * 120;
        const pull = Math.min(0.95, 0.85 * mods.reel);
        best.x += (tx - best.x) * pull;
        best.y += (ty - best.y) * pull;
        particles.sparks(best.x, best.y, 8, rng, '#FFD166');
        feel.floater(best.x, best.y - 32, 'REELED!', '#FFD166', 16);
      } else {
        // reel with nothing in range says so instead of doing nothing
        feel.floater(player.x, player.y - 48, 'REEL — NO GHOST IN RANGE', '#FF9E4A', 14);
      }
    }
  }
  if (input.takeKey(' ')) {
    if (state.modifiers?.pacifist) {
      feel.floater(player.x, player.y - 48, 'PACIFIST BROTH — NO SPLASH', '#9EC1FF', 15);
    } else if (broth.trySplash(mods)) {
      audio.splash();
      particles.droplets(player.x, player.y, 26, rng);
      feel.feedback('small');
    }
  }
  noodle.update(dt, player.handX, player.handY, player.x, player.y, spirits, mods, events);
  }
  broth.update(dt, player.x, player.y, spirits, events, mods);
  scoring.chainGuard = hasSynergy('storm-noodle');
  scoring.update(dt);
  if (scoring.justGuarded) {
    scoring.justGuarded = false;
    feel.floater(player.x, player.y - 48, 'RESERVED!', '#9EC1FF', 20);
  }
  style.update(dt);

  // --- mid-night event: at half the serve quota, one 45s event rolls
  if (!demo && !nightEvent.fired && state.serveTarget > 0 &&
      state.servedThisNight >= Math.ceil(state.serveTarget * 0.5)) {
    const def = nightEvent.trigger(rng);
    feel.callout(def.name, def.sub, def.color, 54);
    audio.combo(8);
    feel.feedback('small');
  }
  if (nightEvent.active) {
    if (nightEvent.id === 'ghostTide' && !nightEvent.tideSpawned) {
      // a wall of eight spirits rolls in from one edge of the market
      nightEvent.tideSpawned = true;
      const side = rng.int(0, 3);
      const types = nd.roster.map(([t]) => t);
      for (let i = 0; i < 8; i++) {
        const type = types[i % types.length];
        const f = (i + 0.5) / 8;
        let x, y;
        if (side === 0) { x = ARENA.left + 12; y = ARENA.top + 30 + f * (ARENA.bottom - ARENA.top - 60); }
        else if (side === 1) { x = ARENA.right - 12; y = ARENA.top + 30 + f * (ARENA.bottom - ARENA.top - 60); }
        else if (side === 2) { x = ARENA.left + 40 + f * (ARENA.right - ARENA.left - 80); y = ARENA.top + 12; }
        else { x = ARENA.left + 40 + f * (ARENA.right - ARENA.left - 80); y = ARENA.bottom - 12; }
        spirits.push(new Spirit(type, x, y, rng, nd.speedScale));
      }
      feel.floater(W / 2, 150, 'THE TIDE IS HERE', '#57E6C4', 24);
    }
    if (nightEvent.id === 'hungryHour') {
      // every spirit on the floor swells fat and slow — once each
      for (const s of spirits) {
        if (s.hp > 0 && !s.hungry) { s.hungry = true; s.radius *= 1.4; s.speed *= 0.7; }
      }
    }
  }
  nightEvent.update(dt);

  // --- spawning
  const aliveCount = spirits.filter((s) => s.hp > 0).length;
  if (spawnQueue.length && aliveCount < nd.maxAlive) {
    spawnT -= dt;
    if (spawnT <= 0) {
      spawnT = nd.spawnEvery * rng.range(0.75, 1.25) * TUNING.spawnIntervalScale * nightEvent.spawnMult;
      const born = spawnSpirit(spawnQueue.shift(), rng, nd.speedScale);
      if (nightEvent.active && nightEvent.id === 'hungryHour') { born.hungry = true; born.radius *= 1.4; born.speed *= 0.7; }
      spirits.push(born);
      waveSpawned++;
    }
  }

  // --- spirits (frozen victims hold their pose)
  const magnet = hasSynergy('ghost-magnet');
  const steamDash = hasSynergy('steam-engine') && player.dashT > 0;
  for (const s of spirits) {
    if ((s.freezeT || 0) > 0) { s.freezeT -= dt; continue; }
    if (s.state === 'free' && s.hp > 0) {
      const pd = dist(player.x, player.y, s.x, s.y);
      // GHOST MAGNET: a gentle vortex pulls the market toward the chef
      if (magnet && pd < 150 && pd > 1) {
        s.x += ((player.x - s.x) / pd) * 34 * dt;
        s.y += ((player.y - s.y) / pd) * 34 * dt;
      }
      // STEAM ENGINE: the dash trail scalds spirits it brushes past
      if (steamDash && pd < 76) s.slowT = Math.max(s.slowT, 1.2);
    }
    s.update(dt, player, rng, events, mods);
  }
  stains.update(dt);
  // slung pinball collisions
  for (const s of spirits) {
    if (s.state !== 'slung' || s.hp <= 0 || (s.freezeT || 0) > 0) continue;
    // an AGED shot drags a two-second fire trail behind it
    if (s.agedShot) stains.fire(s.x, s.y + s.radius * 0.5, rng);
    for (const t of spirits) {
      if (t === s || t.state !== 'free' || t.hp <= 0 || (t.freezeT || 0) > 0) continue;
      if (dist(s.x, s.y, t.x, t.y) < s.radius + t.radius) {
        // PINBALL: from the second body onward the flight itself scores
        s.pinballHits += 1;
        if (s.pinballHits >= 2) {
          feel.floater(t.x, t.y - 40, `SPIRIT PINBALL +${STYLE_POINTS.pinball}`, '#57E6C4', 18);
          styleEvent('pinball');
        }
        // AGED shots hit for ×2 and PIERCE: no bounce off the body,
        // the flight carries through the whole crowd
        if (s.agedShot) t.killedByAged = true;
        damageSpirit(t, s.agedShot ? 4 : 2, 'slung-hit');
        damageSpirit(s, 1, 'slung-hit');
        particles.sparks(t.x, t.y, 10, rng);
        // medium tier: both bodies hold, everything else plays on
        feel.feedback('medium', { freeze: [s, t] });
        if (!s.agedShot) {
          const d = dist(s.x, s.y, t.x, t.y) || 1;
          s.vx = ((s.x - t.x) / d) * 420;
          s.vy = ((s.y - t.y) / d) * 420;
        }
      }
    }
    if (boss && boss.alive && (boss.freezeT || 0) <= 0 && dist(s.x, s.y, boss.x, boss.y) < s.radius + boss.radius) {
      boss.damage(3, mods, events);
      damageSpirit(s, 1, 'slung-hit');
      particles.sparks(boss.x, boss.y, 12, rng, '#FFD166');
      audio.bossHit();
    }
    // sling a spirit through a burning trail and the fire scalds it
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];
      if (!p.ground || p.kind !== 'fire') continue;
      if (dist(s.x, s.y, p.x, p.y) < s.radius + p.r) {
        damageSpirit(s, 2, 'fire');
        particles.sparks(s.x, s.y, 10, rng, '#FF7A5C');
        feel.floater(s.x, s.y - 30, 'SCALDED!', '#FF7A5C', 16);
        projectiles.splice(i, 1);
        break;
      }
    }
  }
  // whip can strike the boss
  if (boss && boss.alive && (boss.freezeT || 0) <= 0 && noodle.mode === 'whipping' && dist(noodle.tipX, noodle.tipY, boss.x, boss.y) < boss.radius + 36) {
    if (!boss.whipHitT || boss.whipHitT <= 0) {
      boss.whipHitT = 0.35;
      boss.damage(whipDamageNow(), mods, events);
      audio.bossHit();
      feel.feedback('medium', { freeze: [player, boss] });
    }
  }
  if (boss && boss.whipHitT > 0) boss.whipHitT -= dt;

  // feast aura slows the chef
  if (boss && boss.id === 'feast' && boss.alive && dist(player.x, player.y, boss.x, boss.y) < 150) {
    player.slowT = Math.max(player.slowT, 0.2);
  }

  // --- boss
  if (boss && boss.alive) {
    if ((boss.freezeT || 0) > 0) boss.freezeT -= dt;
    else boss.update(dt, player, rng, events, mods);
    gravityFlip = boss.gravityFlip;
  }

  // --- projectiles
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.life <= 0) { projectiles.splice(i, 1); continue; }
    if (!demo && !p.ground && !player.invulnerable && dist(p.x, p.y, player.x, player.y) < p.r + player.radius) {
      hurtPlayer(p.kind === 'fire' ? 'burned by fire' : 'hit by steam');
      projectiles.splice(i, 1);
    } else if (!demo && p.ground && !player.invulnerable && dist(p.x, p.y, player.x, player.y) < p.r + player.radius * 0.7) {
      hurtPlayer('stood in the burning trail');
    }
  }

  // --- spirit touches chef: it hurts, then vanishes WITHOUT counting as
  // served — standing still can never clear a night.
  if (!demo) {
    for (const s of spirits) {
      if (s.state !== 'free' || s.hp <= 0) continue;
      if (s.bornT > 0.6 && dist(s.x, s.y, player.x, player.y) < s.radius + player.radius * 0.8) {
        if (s.def.behaviour === 'sticky') player.slowT = Math.max(player.slowT, 1.1);
        if (!player.invulnerable) {
          hurtPlayer(`touched by ${s.def.name}`);
          s.hp = 0; // gone, but no score, no tips, no SERVED credit
          particles.burst(s.x, s.y, 14, '#FF5A3C', 200, 0.5, 3, rng);
        }
      }
    }
    if (boss && boss.alive && !player.invulnerable && dist(boss.x, boss.y, player.x, player.y) < boss.radius * 0.8 + player.radius) {
      hurtPlayer(`crushed by ${boss.def.name}`);
    }
  }

  // DAWN: when the night clock runs out the spirits flee — a hooked or
  // stray spirit can never hang the night past 00:00. A live boss keeps
  // fighting, but even it flees a minute after dawn.
  if (!demo && state.nightTime >= NIGHT_SECONDS) {
    const bossAlive = boss && boss.alive;
    if (!bossAlive && (spirits.length || spawnQueue.length)) {
      noodle.release();
      spirits = [];
      spawnQueue = [];
      projectiles = [];
      feel.floater(512, 300, 'DAWN — SPIRITS FLEE', '#FFD166', 26);
    } else if (bossAlive && state.nightTime >= NIGHT_SECONDS + 60) {
      boss = null;
      state.bossDone = true;
      noodle.release();
      spirits = [];
      spawnQueue = [];
      projectiles = [];
      feel.floater(512, 300, 'THE BOSS FLEES AT DAWN', '#FFD166', 26);
    }
  }

  // cleanup + night end. A live boss blocks the night from ending — this
  // is what makes BOSS RUSH a real fight instead of an instant draft.
  spirits = spirits.filter((s) => s.hp > 0);
  if (!demo && spawnQueue.length === 0 && spirits.length === 0 && (!boss || !boss.alive)) {
    if (nd.boss && !boss && !state.bossDone) {
      state.bossDone = true;
      startBoss();
    } else if (!nd.boss || state.bossDone) {
      state.bossDone = false;
      endNight();
    }
  }
}

// REVIVE: 800 tips buys the run back from the brink — once per night,
// automatically, the moment the last lantern would go out.
function tryRevive() {
  if (state.reviveUsed || state.tips < 800) return false;
  state.tips -= 800;
  state.reviveUsed = true;
  state.lives = 1;
  player.hp = 100;
  feel.callout('REVIVED! −800 TIPS', 'the stall refuses to close', '#57E6C4', 50);
  audio.fanfare();
  return true;
}

function hurtPlayer(reason) {
  if (state.armorReady) {
    state.armorReady = false;
    player.iframes = 1.2;
    feel.floater(player.x, player.y - 40, 'SESAME ARMOR!', '#FFD166', 20);
    audio.snap?.();
    return;
  }
  if (state.mods.slowmo) feel.slowMo(0.35, 1);
  state.hitThisNight = true; // NO HIT goal unticks on the first real hit
  // early nights hit softer — night 1 teaches, it does not execute
  player.hp -= state.night <= 1 ? 14 : state.night === 2 ? 18 : 22;
  if (player.hp <= 0) {
    state.lives = Math.max(0, state.lives - 1);
    player.hp = 100;
  }
  player.hurt(feel);
  audio.hurt();
  scoring.reset(); style.reset();
  pressBufferT = 0;
  noodle.release();
  announce(`Hurt: ${reason}. Lanterns left: ${state.lives}`);
  if (state.lives <= 0 && !tryRevive()) {
    state.finishRun(false);
    // drop every latched click/key from the fight so the FINAL SCORE
    // panel always gets its moment before any restart input
    input.clearLatches();
    state.go(SCREENS.GAMEOVER);
    audio.gameOver();
    announce('Game over. The stall closes.');
  }
}

// attract-mode autopilot for the title demo
function autopilot(dt) {
  attractT += dt;
  let target = null, bd = 1e9;
  for (const s of spirits) {
    if (s.hp <= 0) continue;
    const d = dist(player.x, player.y, s.x, s.y);
    if (d < bd) { bd = d; target = s; }
  }
  const keys = [];
  let mx = 512, my = 320, mDown = false, mPress = false, mRel = false;
  if (target) {
    mx = target.x; my = target.y;
    if (target.x < player.x - 90) keys.push('a');
    if (target.x > player.x + 90) keys.push('d');
    if (target.y < player.y - 60) keys.push('w');
    if (target.y > player.y + 60) keys.push('s');
    const cycle = attractT % 2.6;
    if (cycle < 0.05) mPress = true;
    if (cycle > 0.9 && cycle < 0.95) mPress = true; // whip
    if (cycle > 1.7 && cycle < 1.75) { mDown = true; }
    if (cycle > 2.1 && cycle < 2.15) mRel = true;
    if (noodle.holding) mDown = cycle > 1.7 && cycle < 2.1;
  }
  input.scriptSet({ keys, mouseX: mx, mouseY: my, mouseDown: mDown, mousePressed: mPress, mouseReleased: mRel });
  if (mDown) input.holdTime += dt; else if (mRel) { /* released */ }
}

// ---------------- title menu ----------------

function startRun() {
  audio.ensure();
  rng = new Rng(SEED);
  state.seed = SEED;
  state.resetRun();
  scoring.reset(); style.reset();
  stains.clear();
  noodleIdx = 0; // every fresh run starts on UDON
  startNight(1);
}

// DAILY RUN: one seed per calendar day (YYYYMMDD) — the same market
// for every chef today. Best score lives in state.dailyBest (session
// only; durable storage comes with the portal SDK later).
function dailySeed() {
  const d = new Date();
  return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
}

function startDaily() {
  audio.ensure();
  const seed = dailySeed();
  rng = new Rng(seed);
  state.seed = seed;
  state.resetRun();
  state.mode = 'daily';
  scoring.reset(); style.reset();
  stains.clear();
  noodleIdx = 0;
  startNight(1);
}

function startBossRush() {
  audio.ensure();
  rng = new Rng(SEED);
  state.seed = SEED;
  state.resetRun();
  state.mode = 'bossrush';
  scoring.reset(); style.reset();
  stains.clear();
  noodleIdx = 0;
  startNight(3);
  spawnQueue = [];
  waveTotal = 0;
  state.serveTarget = 0; // the boss is the whole night — no serve quota
  state.bossDone = true;
  startBoss();
}

function openInfo(title, lines) {
  state.info = { title, lines };
  state.go(SCREENS.INFO);
}

function activateMenu(i) {
  const label = MENU_ITEMS[i].label;
  audio.ensure();
  switch (label) {
    case 'CONTINUE':
      if (state.runActive) state.go(SCREENS.PLAYING);
      break;
    case 'NEW RUN': startRun(); break;
    case 'BOSS RUSH': startBossRush(); break;
    case 'DAILY RUN': startDaily(); break;
    case 'CHALLENGES':
      openInfo('CHALLENGES', [
        `SLURP 100 SPIRITS — ${Math.min(100, state.lifeSlurped)}/100`,
        `CHAIN ×15 IN ONE NIGHT — best ${state.lifeBestChain}`,
        `CLEAR NIGHT 3 WITHOUT LOSING A LANTERN`,
        `DRAFT 10 RECIPES IN ONE RUN — ${state.ownedRecipes.length}/10`,
        `BEAT THE LAST ORDER (NIGHT 7 BOSS)`,
      ]);
      break;
    case 'GUIDE': state.go(SCREENS.GUIDE); break;
    case 'MAP': state.mapReturn = SCREENS.TITLE; state.go(SCREENS.MAP); break;
    case 'HOW TO PLAY': state.go(SCREENS.HOWTO); break;
    case 'STATS':
      openInfo('STATS', [
        `BEST SCORE — ${state.bestScore.toLocaleString('en-US')}`,
        state.runActive
          ? `CURRENT RUN SCORE — ${state.score.toLocaleString('en-US')}`
          : 'CURRENT RUN — none yet (NEW RUN to start)',
        `TIPS EARNED — ${state.lifeTips.toLocaleString('en-US')}`,
        `DAILY BEST — ${state.dailyBest ? `${state.dailyBest.score.toLocaleString('en-US')} (seed ${state.dailyBest.seed})` : 'no daily run yet'}`,
        `SPIRITS SLURPED — ${state.lifeSlurped}`,
        `BEST CHAIN — ×${state.lifeBestChain}`,
        `RECIPES THIS RUN — ${state.ownedRecipes.length}/18`,
        '— ACHIEVEMENTS —',
        `${state.lifeBestChain >= 3 ? '✓' : '·'} FIRST TRIPLE — chain ×3`,
        `${state.lifeBestChain >= 8 ? '✓' : '·'} TORNADO CHEF — chain ×8`,
        `${state.lifeSlurped >= 50 ? '✓' : '·'} BIG APPETITE — 50 spirits slurped`,
        `${state.ownedRecipes.length >= 6 ? '✓' : '·'} RECIPE COLLECTOR — 6 recipes in a run`,
        `${state.nightsSurvived >= 3 ? '✓' : '·'} HALF THE NIGHT — survive 3 nights`,
        `${state.nightsSurvived >= 7 ? '✓' : '·'} DAWN BREAKER — survive all 7 nights`,
      ]);
      break;
  }
}

function menuInput() {
  // arrow navigation steps over a disabled CONTINUE — it can never be
  // the selected pill while there is no run to continue
  const moveSel = (dir) => {
    do {
      state.menuSel = (state.menuSel + dir + MENU_ITEMS.length) % MENU_ITEMS.length;
    } while (MENU_ITEMS[state.menuSel].label === 'CONTINUE' && !state.runActive);
  };
  if (input.takeKey('arrowdown') || input.takeKey('s')) moveSel(1);
  if (input.takeKey('arrowup') || input.takeKey('w')) moveSel(-1);
  for (let i = 0; i < MENU_ITEMS.length; i++) {
    const r = menuItemRect(i);
    if (input.mouseX >= r.x && input.mouseX <= r.x + r.w && input.mouseY >= r.y && input.mouseY <= r.y + r.h) {
      state.menuSel = i;
      if (input.takeMousePressed()) { activateMenu(i); return; }
    }
  }
  // A click that landed outside every item must not stay latched and fire
  // later when the cursor drifts onto an item; right-clicks never leak
  // into gameplay either.
  input.takeMousePressed(); input.takeRightPressed();
  for (let i = 0; i < MENU_ITEMS.length; i++) {
    if (input.takeKey(MENU_ITEMS[i].key.toLowerCase())) { state.menuSel = i; activateMenu(i); return; }
  }
  if (input.takeKey('enter')) activateMenu(state.menuSel);
}

// ---------------- staged shots ----------------

function stageShot(name) {
  audio.enabled = false;
  // one consistent staged run across every shot (Screenshot Director):
  // score 128,450 · night 5 Steam Bridge · 6/18 recipes · 2,340 tips
  const stageRun = () => {
    state.score = 128450;
    state.tips = 2340;
    // GOLDEN BROTH is the night-4 draft pick: with SOY GLAZE it puts the
    // BROTH set at 2/3 — the set progress the draft screen reports
    state.ownedRecipes = ['spring-onion', 'five-spice', 'star-anise', 'ginger-snap', 'soy-glaze', 'golden-broth'];
    state.spiritsSlurped = 31;
    state.servedThisNight = 31;
    state.serveTarget = 30;
    state.bestChain = 10;
    state.nightsSurvived = 4;
    state.bossesBeaten = 1; // THE RAVENOUS WOK fell on night 3
  };
  if (name === 'play') {
    startNight(5);
    state.go(SCREENS.PLAYING);
    state.dashboard = true;
    stageRun();
    state.nightTime = -12; // DAWN IN 03:12 — clear of the run TIME 12:41
    // one consistent chain set: CHAIN ×10 → MULT ×6 (1+floor(10/2)) and
    // FEVER 40% (10/25), with NOODLE TORNADO (rung 8) the latest callout
    scoring.chain = 10;
    scoring.multiplier = 6;
    scoring.chainT = 1.6;
    scoring.lastMilestone = 'NOODLE TORNADO';
    scoring.lastMilestoneAt = 8;
    // warm up the market, then freeze a mid-frenzy moment in the band:
    // chef whipping, Ramen holding two spirits, a third slung mid-flight.
    player.x = 300; player.y = 320;
    for (let i = 0; i < 30; i++) updatePlaying(1 / 60, true);
    noodleIdx = 2;
    noodle.setDef(NOODLE_DEFS[2]); // Ramen holds two
    const held1 = new Spirit('wisp', 470, 270, rng, 1.1);
    const held2 = new Spirit('mochi', 520, 320, rng, 1.1);
    held1.state = 'held'; held2.state = 'held';
    held1.bornT = 2; held2.bornT = 2;
    spirits.push(held1, held2);
    noodle.mode = 'whipping';
    noodle.whipT = 0.18;
    noodle.held = [held1, held2];
    noodle.tipX = 520; noodle.tipY = 320;
    const slung = new Spirit('serpent', 720, 260, rng, 1.1);
    slung.state = 'slung';
    slung.vx = 520; slung.vy = -120; slung.slungT = 0.8; slung.spin = 14;
    slung.bornT = 2;
    spirits.push(slung);
    const slung2 = new Spirit('wisp', 640, 210, rng, 1.1);
    slung2.state = 'slung';
    slung2.vx = 460; slung2.vy = 90; slung2.slungT = 0.8; slung2.spin = 14;
    slung2.bornT = 2;
    spirits.push(slung2);
    // the +2,400 floater is pushed after the freeze steps, under the
    // NOODLE TORNADO callout
    const chili = new Spirit('chili', 950, 320, rng, 1.1);
    chili.radius = 50; // 100px demon at the right edge
    chili.bornT = 2;
    spirits.push(chili);
    const rowSpirits = ['bao', 'serpent', 'phantom', 'soda', 'teapot', 'wisp', 'soda'].map((t, i) => {
      // first spirit sits up-left, clear of Auntie Tam's quote box
      // (bottom-left above the NOODLE RACK band)
      const s = i === 0
        ? new Spirit(t, 150, 300, rng, 1.1)
        : new Spirit(t, 180 + i * 95, 400 + (i % 2) * 30, rng, 1.1);
      s.bornT = 2;
      spirits.push(s);
      return s;
    });
    const brute = new Spirit('brute', 940, 470, rng, 1.1);
    brute.bornT = 2;
    spirits.push(brute);
    // night 5 is a boss night: THE STALE FEAST mid-fight, phase 2 —
    // hp 56/85 keeps hpFrac under the 0.66 phase line (SECOND HEAT)
    boss = new Boss('feast', 800, 390);
    boss.hp = 56;
    boss.phase = 1;
    broth.value = 62;
    waveSpawned = 16; waveTotal = nightTotalSpirits(5);
    for (let i = 0; i < 14; i++) particles.sparks(520, 320, 3, rng);
    for (let i = 0; i < 8; i++) particles.sparks(720 - i * 14, 260 + i * 4, 2, rng, '#FFB35C');
    for (let i = 0; i < 5; i++) updatePlaying(1 / 60, true);
    stageRun();
    // mid-night-5 score for the gameplay shot (the run ends at 128,450)
    state.score = 106700;
    // the draft pick before this night was GOLDEN BROTH (RARE, 380):
    // the tin reads 2,340 in the draft shot, 1,960 once it is bought
    state.tips = 1960;
    scoring.chain = 10;
    scoring.multiplier = 6;
    scoring.lastMilestone = 'NOODLE TORNADO';
    scoring.lastMilestoneAt = 8;
    // exact HUD vitals for the staged frame
    broth.value = 62;
    player.hp = 28; // current lantern at 28% — the hearts bar runs low
    state.hitThisNight = true; // hp 28 — the NO HIT goal is already lost
    player.dashCd = 0.75; // dash mid-recharge — the feet bar shows it
    waveTotal = 30; // SERVED 31/30
    state.nightTime = -12;
    // re-pin the staged crowd after the freeze steps so the frozen
    // frame is exact: 2 held + 2 slung around the chef at 300,320
    rowSpirits.forEach((s, i) => {
      if (i === 0) { s.x = 150; s.y = 300; }
      else { s.x = 180 + i * 95; s.y = 400 + (i % 2) * 30; }
    });
    brute.x = 940; brute.y = 470;
    chili.x = 950; chili.y = 320;
    boss.hp = 56; boss.phase = 1;
    // park the held pair right of the callout's sky band, rope held
    // steady (not mid-whip) so the frozen frame is exact: the callout
    // owns x135–565, y165–200 in open sky above the chef's head
    noodle.mode = 'held';
    noodle.tipX = 630; noodle.tipY = 320;
    held1.x = 630; held1.y = 320;
    held2.x = 600; held2.y = 352;
    // the one big juice callout, frozen mid-pop under the ribbon, left
    // of centre in open sky — the same NOODLE TORNADO rung the chain
    // just crossed, with its +2,400 right underneath
    feel.callouts.push({ text: 'NOODLE TORNADO!', sub: '', color: '#FFB347', outline: '#E63946', size: 48, rot: -0.07, x: 350, y: 200, life: 1.15, maxLife: 1.15 });
    feel.floater(350, 234, '+2,400', '#FFC24A', 22);
  } else if (name === 'fever') {
    // second gameplay phase: night 7 under FEVER with THE LAST ORDER
    // in its gravity phase — a different night, a different boss, a
    // different noodle and the fever vignette shot 1 never shows
    startNight(7);
    state.go(SCREENS.PLAYING);
    state.dashboard = true;
    stageRun();
    state.nightTime = 96; // DAWN IN 01:24
    // MIDNIGHT FRENZY: chain 25 → MULT ×10 (cap) and FEVER lit
    scoring.chain = 25;
    scoring.multiplier = 10;
    scoring.chainT = 1.9;
    scoring.feverT = 5.2;
    scoring.lastMilestone = 'MIDNIGHT FRENZY';
    scoring.lastMilestoneAt = 25;
    player.x = 640; player.y = 380;
    for (let i = 0; i < 30; i++) updatePlaying(1 / 60, true);
    noodleIdx = 3;
    noodle.setDef(NOODLE_DEFS[3]); // CELLOPHANE chains lightning
    const held = new Spirit('wisp', 560, 330, rng, 1.35);
    held.state = 'held'; held.bornT = 2;
    spirits.push(held);
    noodle.mode = 'held';
    noodle.held = [held];
    noodle.tipX = 560; noodle.tipY = 330;
    // THE LAST ORDER in phase 3 (NO DESSERT, gravity): hp 30/120,
    // parked low-left so the FRENZY callout never covers it
    boss = new Boss('order', 280, 340);
    boss.hp = 30;
    boss.phase = 2;
    // phantom mid-aim at the chef — the charge telegraph on screen
    const phantom = new Spirit('phantom', 470, 290, rng, 1.35);
    phantom.bornT = 2;
    phantom.chargeState = 'aim';
    phantom.chargeT = 0.18;
    const pdx = player.x - phantom.x, pdy = player.y - phantom.y;
    const pd = Math.hypot(pdx, pdy) || 1;
    phantom.chargeVX = pdx / pd; phantom.chargeVY = pdy / pd;
    spirits.push(phantom);
    // night-7 roster crowd + chili ground fire burning on the street
    const crowdPos = [[180, 440], [820, 300], [900, 430], [780, 470], [200, 230], [880, 240]];
    const crowd = [['bao'], ['serpent'], ['chili'], ['brute'], ['serpent'], ['bao']].map(([t], i) => {
      const s = new Spirit(t, crowdPos[i][0], crowdPos[i][1], rng, 1.35);
      s.bornT = 2;
      spirits.push(s);
      return s;
    });
    projectiles.push(
      { x: 700, y: 470, vx: 0, vy: 0, r: 12, kind: 'fire', life: 6, ground: true },
      { x: 760, y: 455, vx: 0, vy: 0, r: 12, kind: 'fire', life: 6, ground: true },
      { x: 820, y: 480, vx: 0, vy: 0, r: 12, kind: 'fire', life: 6, ground: true },
    );
    broth.value = 88;
    broth.splashT = 0.3; broth.splashR = 130; // broth ring mid-splash
    waveSpawned = 15; waveTotal = nightTotalSpirits(7);
    for (let i = 0; i < 12; i++) particles.sparks(560, 330, 3, rng, '#C48CFF');
    for (let i = 0; i < 5; i++) updatePlaying(1 / 60, true);
    stageRun();
    // night-7 run numbers: six nights survived, one lantern lost, the
    // score on its way to the 128,450 finish of the game-over shot
    state.score = 119300;
    state.tips = 2540;
    state.nightsSurvived = 6;
    state.lives = 2;
    state.servedThisNight = 11;
    state.serveTarget = 12; // ceil(19 × 0.6)
    state.spiritsSlurped = 58;
    state.bestChain = 25;
    state.bossesBeaten = 2;
    scoring.chain = 25;
    scoring.multiplier = 10;
    scoring.feverT = 5.2;
    scoring.lastMilestone = 'MIDNIGHT FRENZY';
    scoring.lastMilestoneAt = 25;
    broth.value = 88;
    broth.splashT = 0.3; broth.splashR = 130;
    player.hp = 46; // current lantern at 46% — the hearts bar runs low
    state.hitThisNight = true;
    // re-pin the staged crowd after the freeze steps
    player.x = 640; player.y = 380;
    held.x = 560; held.y = 330;
    noodle.mode = 'held';
    noodle.tipX = 560; noodle.tipY = 330;
    boss.x = 280; boss.y = 340; boss.hp = 30; boss.phase = 2;
    phantom.x = 470; phantom.y = 290;
    phantom.chargeState = 'aim'; phantom.chargeT = 0.18;
    crowd.forEach((s, i) => { s.x = crowdPos[i][0]; s.y = crowdPos[i][1]; });
    state.nightTime = 96;
    feel.callouts.push({ text: 'MIDNIGHT FRENZY!', sub: '', color: '#FFD166', outline: '#E63946', size: 54, rot: -0.06, x: 545, y: 228, life: 1.15, maxLife: 1.15 });
    feel.floater(545, 264, '+3,600', '#FFC24A', 22);
  } else if (name === 'title') {
    state.menuSel = 0; // NEW RUN
    state.bestScore = 96200;
    // one staged run through all four shots: a run in progress at
    // night 5, three finished runs pinned behind it — run 2 reached
    // night 7 at dawn, so all seven title lanterns burn (last one jade)
    state.runActive = true;
    state.night = 5;
    state.nightsSurvived = 4;
    // staged bookkeeping for the title shot only — real play starts empty
    state.recentRuns = [
      { pct: 14, result: 'GAME OVER', score: 41120, time: '05:12', night: 2 },
      { pct: 100, result: 'DAWN!', score: 96200, time: '18:52', night: 7 },
      { pct: 43, result: 'GAME OVER', score: 86400, time: '09:37', night: 4 },
    ];
    // seed the attract demo behind the title
    spawnQueue = ['bao', 'serpent', 'wisp', 'mochi', 'serpent', 'bao'];
    waveTotal = spawnQueue.length;
    waveSpawned = 0;
    spawnT = 0.4;
    for (let i = 0; i < 50; i++) { autopilot(1 / 60); updatePlaying(1 / 60, true); }
    // park the demo chef in open sky, clear of the menu panels
    player.x = 740; player.y = 170;
    state.go(SCREENS.TITLE);
  } else if (name === 'draft') {
    state.night = 4; // draft after clearing night 4, before night 5
    state.rerollsLeft = 1;
    stageRun();
    // five recipes cooked — this pick makes six (COOKBOOK 5/18 → 6/18)
    state.ownedRecipes = state.ownedRecipes.slice(0, 5);
    const wanted = ['chili-oil', 'golden-broth', 'sesame-armor'];
    state.draftChoices = wanted.map((id) => recipeById(id));
    state.go(SCREENS.DRAFT);
  } else if (name === 'map') {
    state.night = 5;
    stageRun();
    state.mapHunger = 68;
    state.mapClock = '23:12';
    state.go(SCREENS.MAP);
  } else if (name === 'boss') {
    startNight(5);
    state.go(SCREENS.PLAYING);
    boss = new Boss('feast', 560, 300);
    boss.hp = Math.round(boss.maxHp * 0.5); // phase 2: SECOND HEAT
    boss.phase = 1;
    state.score = 96400;
    scoring.chain = 4;
    scoring.multiplier = 3;
    player.x = 380; player.y = 460;
    ['mochi', 'wisp', 'chili', 'serpent'].forEach((t, i) => {
      spirits.push(new Spirit(t, 300 + i * 120, 380 + (i % 2) * 60, rng, 1.1));
    });
    waveSpawned = 18; waveTotal = nightTotalSpirits(5);
    feel.callouts.push({ text: 'SECOND HEAT', sub: 'THE STALE FEAST', color: '#FF5A3C', size: 60, life: 1.15, maxLife: 1.15 });
    for (let i = 0; i < 20; i++) updatePlaying(1 / 60, true);
    state.score = 96400;
  } else if (name === 'end') {
    stageRun();
    state.night = 5;
    state.bestScore = 100000; // this run beats it → NEW RECORD badge
    state.lives = 0;
    state.bestChain = 24;
    state.spiritsSlurped = 1284;
    state.runTips = 12340;
    state.frenzies = 4;
    state.whips = 418;
    // SCORE BY NIGHT: four banked nights + night 5's partial = 128,450.
    // The chart derives bars from night-start scores (cumulative starts).
    state.nightScores = [12100, 18400, 24900, 31200];
    state.nightStartScores = [0, 12100, 30500, 55400, 86600];
    state.slurpedTypes = ['bao', 'serpent', 'wisp', 'mochi', 'teapot', 'chili'];
    state.runTime = 761; // 12:41
    state.nightTime = -12;
    state.go(SCREENS.GAMEOVER);
  }
}



// ---------------- render ----------------

// Letterbox bars: dark bands with a string of lantern dots, drawn in
// device pixels under the uniformly-scaled scene. Only outside shot
// mode — screenshots always render the exact 1024×640 frame.
function drawLetterbox() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#07071A';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const dot = (x, y, i) => {
    const pulse = 0.75 + 0.25 * Math.sin(time * 2 + i * 1.7);
    const g = ctx.createRadialGradient(x, y, 1, x, y, 16);
    const col = i % 3 === 2 ? '87,230,196' : '255,179,71';
    g.addColorStop(0, `rgba(${col},${0.5 * pulse})`);
    g.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, 16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = i % 3 === 2 ? '#57E6C4' : '#FFB347';
    ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
  };
  if (viewOffX > 8) {
    for (let y = 40, i = 0; y < canvas.height; y += 92, i++) {
      dot(viewOffX / 2, y, i);
      dot(canvas.width - viewOffX / 2, y + 46, i + 1);
    }
  }
  if (viewOffY > 8) {
    for (let x = 40, i = 0; x < canvas.width; x += 92, i++) {
      dot(x, viewOffY / 2, i);
      dot(x + 46, canvas.height - viewOffY / 2, i + 1);
    }
  }
}

function render() {
  setInkTime(time); // hand-drawn boil phase for every inked outline
  if (!SHOT && (viewOffX > 0.5 || viewOffY > 0.5)) drawLetterbox();
  ctx.setTransform(viewScale, 0, 0, viewScale, viewOffX, viewOffY);
  ctx.save();
  market.drawSky(ctx, W, H, scoring.fever, time);
  market.drawSkyline(ctx, H);
  lanterns.draw(ctx, time);
  market.drawStalls(ctx);
  market.drawGround(ctx, W, H);
  market.drawLightPools(ctx, lanterns.positions(time), player.x, player.y);
  stains.draw(ctx);
  market.drawProps(ctx, time);
  // the chef's stall sits at y548 — with the dashboard on, the band
  // covers that strip, so the stall is drawn only in the full-height
  // HUD layout
  if (!state.dashboard) market.drawChefStall(ctx, 512, 548);

  camera.apply(ctx, feel.shakeX, feel.shakeY);
  // Entities belong to the fight screens only. Panels (GAME OVER, STATS,
  // GUIDE, draft, map…) draw over the market backdrop with nothing
  // peeking out from behind them.
  const showEntities = [SCREENS.PLAYING, SCREENS.PAUSED, SCREENS.NIGHT_INTRO, SCREENS.BOSS_INTRO].includes(state.screen);
  if (showEntities) {
    // projectiles under entities
    projectiles.forEach((p, pi) => {
      if (p.kind === 'steam') {
        ctx.fillStyle = 'rgba(255,243,224,0.75)';
        traceRoughCircle(ctx, p.x, p.y, p.r, { salt: 360 + pi });
        ctx.fill();
      } else {
        watercolor(ctx, (s) => traceRoughCircle(ctx, p.x, p.y, p.r, { salt: s }), '#FF7A5C', { cx: p.x, cy: p.y, r: p.r * 1.2, salt: 361 + pi, alpha: p.ground ? 0.6 : 1 });
        ctx.fillStyle = '#FFD166';
        traceRoughCircle(ctx, p.x, p.y, p.r * 0.5, { salt: 362 + pi });
        ctx.fill();
      }
    });
    // counter badges are rationed to 4: spirits being targeted (just
    // resisted, or slung mid-flight) first, then the nearest spirits the
    // equipped noodle can actually catch. Everyone else wears a ground
    // ring — jade for catchable, grey for resist.
    const curNoodleId = NOODLE_DEFS[noodleIdx].id;
    const badgeSet = new Set();
    const badgeCandidates = [
      ...spirits.filter((s) => s.hp > 0 && s.state !== 'held' && s.resistT > 0),
      ...spirits.filter((s) => s.hp > 0 && s.state === 'slung'),
      ...spirits
        .filter((s) => s.hp > 0 && s.state === 'free' && s.def.weakTo === curNoodleId)
        .sort((a, b) => Math.hypot(a.x - player.x, a.y - player.y) - Math.hypot(b.x - player.x, b.y - player.y)),
    ];
    for (const s of badgeCandidates) {
      if (badgeSet.size >= 4) break;
      badgeSet.add(s.id);
    }
    for (const s of spirits) {
      const badge = badgeSet.has(s.id);
      const ring = !badge && s.def.weakTo && s.state !== 'held'
        ? (s.def.weakTo === curNoodleId ? 'jade' : 'grey') : null;
      s.draw(ctx, time, { badge, ring });
    }
    if (boss && boss.alive) boss.draw(ctx, time);
    player.draw(ctx, time, scoring.fever);
    noodle.draw(ctx, scoring.fever, time);
    broth.draw(ctx, player.x, player.y);
    particles.draw(ctx);
  }
  if (showEntities) feel.drawFloaters(ctx);
  ctx.restore();

  if (scoring.fever) drawFeverVignette(ctx, W, H, time);

  // vignette 14% — the stage light that pushes the eye to the centre,
  // under all text
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.14)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);

  // paper grain over the scene but UNDER every panel and label, so the
  // drawing feels printed on paper while text stays perfectly crisp
  paperGrain(ctx, W, H);

  const inGame = [SCREENS.PLAYING, SCREENS.PAUSED, SCREENS.NIGHT_INTRO, SCREENS.BOSS_INTRO].includes(state.screen);
  if (inGame && state.dashboard) {
    drawDashboard(ctx, { state, scoring, style, broth, noodleIdx, boss, waveSpawned, waveTotal, spirits, player, noodle, W, nightEvent }, time);
  } else if (inGame) {
    drawHud(ctx, { state, scoring, broth, noodleIdx, boss, waveSpawned, waveTotal, W }, time);
  }
  // callouts are the juice layer — they play over the dashboard too,
  // in the open scene band between the boss bar and the stalls
  feel.drawCallouts(ctx, W, H);
  feel.drawFlash(ctx, W, H);

  // (the old animated grain overlay is replaced by the static paper
  // grain laid under the UI above — same texture, no text shimmer)

  switch (state.screen) {
    case SCREENS.TITLE: drawTitle(ctx, W, H, time, state); break;
    case SCREENS.HOWTO: drawHowTo(ctx, W, H); break;
    case SCREENS.GUIDE: drawGuide(ctx, W, H); break;
    case SCREENS.PAUSED: drawPause(ctx, W, H, state); break;
    case SCREENS.NIGHT_INTRO: drawNightIntro(ctx, W, H, state.night, state.screenT, state.introNote); break;
    case SCREENS.BOSS_INTRO: drawBossIntro(ctx, W, H, boss ? boss.id : 'wok', state.screenT); break;
    case SCREENS.DRAFT: {
      const hover = draftPickAt(state.draftChoices, W, H, input.mouseX, input.mouseY);
      drawDraft(ctx, state, W, H, hover, time);
      break;
    }
    case SCREENS.MAP: drawMap(ctx, W, H, state, time); break;
    case SCREENS.INFO: drawInfo(ctx, W, H, state); break;
    case SCREENS.GAMEOVER: drawGameOver(ctx, W, H, state, time); break;
    case SCREENS.VICTORY: drawVictory(ctx, W, H, state, time); break;
  }
  // draft floaters (NOT ENOUGH TIPS, REROLLED!) draw over the cards and
  // the COOKBOOK row — never buried under them
  if (state.screen === SCREENS.DRAFT) feel.drawFloaters(ctx);

  // pause screen reads volume/mute off state (kept in sync here)
  state.audioVolume = audio.volume;
  state.audioMuted = audio.muted;
  // speaker icon: always reachable in live play (click or [0]); staged
  // screenshots stay clean of it
  if (!SHOT) {
    const r = MUTE_RECT;
    ctx.fillStyle = 'rgba(8,6,18,0.85)';
    ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 8); ctx.fill();
    ctx.strokeStyle = audio.muted ? '#FF5A3C' : '#FFB347';
    ctx.lineWidth = 2; ctx.stroke();
    const cx = r.x + 13, cy = r.y + r.h / 2;
    ctx.fillStyle = '#FFF3E0';
    ctx.beginPath();
    ctx.moveTo(cx - 6, cy - 4); ctx.lineTo(cx - 1, cy - 4); ctx.lineTo(cx + 5, cy - 9);
    ctx.lineTo(cx + 5, cy + 9); ctx.lineTo(cx - 1, cy + 4); ctx.lineTo(cx - 6, cy + 4);
    ctx.closePath(); ctx.fill();
    if (audio.muted) {
      ctx.strokeStyle = '#FF5A3C'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx + 9, cy - 6); ctx.lineTo(cx + 18, cy + 6);
      ctx.moveTo(cx + 18, cy - 6); ctx.lineTo(cx + 9, cy + 6);
      ctx.stroke();
    } else {
      ctx.strokeStyle = '#57E6C4'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(cx + 7, cy, 6, -0.9, 0.9); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx + 7, cy, 11, -0.9, 0.9); ctx.stroke();
    }
  }
}

// ---------------- main loop ----------------

let last = performance.now();
let acc = 0;
const STEP = 1 / 60;

function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  acc += dt;
  while (acc >= STEP) {
    step(STEP);
    acc -= STEP;
  }
  render();
}

function step(dt) {
  time += dt;
  state.tick(dt);
  // the aria-live status follows the screen — a stale "Night 1 failed…"
  // must never linger across title/draft/game-over. Combat screens
  // announce themselves (startNight, hurtPlayer, finishRun paths), so
  // only the quiet screens get a generic line here.
  if (state.screen !== lastAnnouncedScreen) {
    lastAnnouncedScreen = state.screen;
    const screenMsg = {
      [SCREENS.TITLE]: 'Midnight Slurp — title screen',
      [SCREENS.HOWTO]: 'How to play',
      [SCREENS.GUIDE]: 'Guide — noodles and spirits',
      [SCREENS.MAP]: 'Night market map',
      [SCREENS.PAUSED]: 'Paused',
      [SCREENS.DRAFT]: 'Choose a recipe',
      [SCREENS.INFO]: state.info?.title || 'Info',
    }[state.screen];
    if (screenMsg) announce(screenMsg);
  }
  feel.update(dt, rng);
  particles.update(dt);
  camera.update(dt, player.x, player.y);
  audio.update(rng);
  const sdt = dt * feel.timeScale * nightEvent.timeFactor;
  // total run time counts the whole run (play, intros, drafting) — not
  // just combat seconds — so GAME OVER TIME matches the clock.
  if (state.runActive && [SCREENS.PLAYING, SCREENS.NIGHT_INTRO, SCREENS.BOSS_INTRO, SCREENS.DRAFT].includes(state.screen)) {
    state.runTime += sdt;
  }

  // global mute: [0] anywhere, or a click on the speaker icon (drawn
  // bottom-right in live play; staged shots never show it)
  if (!SHOT && input.takeKey('0')) audio.toggleMute();
  if (!SHOT && input.mousePressed &&
      input.mouseX >= MUTE_RECT.x && input.mouseX <= MUTE_RECT.x + MUTE_RECT.w &&
      input.mouseY >= MUTE_RECT.y && input.mouseY <= MUTE_RECT.y + MUTE_RECT.h) {
    input.takeMousePressed();
    audio.toggleMute();
  }

  switch (state.screen) {
    case SCREENS.TITLE: {
      if (!SHOT) {
        if (input.takeKey('[')) cycleSkin(-1);
        if (input.takeKey(']')) cycleSkin(1);
        // difficulty modifiers: [D] drowner, [P] pacifist broth
        if (input.takeKey('d')) { state.modifiers.drowner = !state.modifiers.drowner; audio.snag(); }
        if (input.takeKey('p')) { state.modifiers.pacifist = !state.modifiers.pacifist; audio.snag(); }
        menuInput();
      }
      if (state.screen !== SCREENS.TITLE) break;
      if (!spirits.length && !spawnQueue.length) {
        // seed the attract demo
        spawnQueue = ['bao', 'serpent', 'wisp', 'mochi', 'serpent', 'bao'];
        waveTotal = spawnQueue.length;
        waveSpawned = 0;
        spawnT = 0.4;
      }
      // The demo steers the shared Input object; snapshot the real player's
      // input first and restore it after, or menu hover/clicks read demo
      // coordinates (clicks then miss or activate the wrong item). The
      // demo also runs the full sim, so snapshot the run bookkeeping too —
      // demo KOs must never inflate the real run's score/tips/slurped.
      const snap = input.snapshot();
      const book = {
        score: state.score, tips: state.tips, spiritsSlurped: state.spiritsSlurped,
        servedThisNight: state.servedThisNight, runTips: state.runTips,
        frenzies: state.frenzies, whips: state.whips,
        slurpedTypes: [...state.slurpedTypes],
        bestChain: state.bestChain, koCount: state.koCount, broth: broth.value,
        chain: scoring.chain, mult: scoring.multiplier,
        stylePoints: style.points, styleRank: style.rankIdx, styleBest: state.styleBest,
        heat: scoring.heat, heatT: scoring.heatT, feverT: scoring.feverT,
        evId: nightEvent.id, evT: nightEvent.t, evFired: nightEvent.fired, evTide: nightEvent.tideSpawned,
        lifeSlurped: state.lifeSlurped, lifeBestChain: state.lifeBestChain, lifeTips: state.lifeTips,
        // the demo fights the real run's leftover spirits and boss — it
        // must never cost a life, end the run, bank a night or change
        // the screen, or CONTINUE dies and phantom runs appear
        lives: state.lives, hp: player.hp, runActive: state.runActive,
        recentRuns: [...state.recentRuns], bestScore: state.bestScore,
        lastFinishedEntry: state.lastFinishedEntry,
        nightsSurvived: state.nightsSurvived, bossesBeaten: state.bossesBeaten,
        nightScores: [...state.nightScores], nightStartScores: [...state.nightStartScores],
        serveTarget: state.serveTarget, screen: state.screen, boss,
      };
      autopilot(sdt);
      updatePlaying(sdt, true);
      input.restore(snap);
      state.score = book.score; state.tips = book.tips;
      state.spiritsSlurped = book.spiritsSlurped; state.servedThisNight = book.servedThisNight;
      state.runTips = book.runTips; state.frenzies = book.frenzies; state.whips = book.whips;
      state.slurpedTypes = book.slurpedTypes;
      state.bestChain = book.bestChain;
      state.koCount = book.koCount; broth.value = book.broth;
      scoring.chain = book.chain; scoring.multiplier = book.mult;
      style.points = book.stylePoints; style.rankIdx = book.styleRank; state.styleBest = book.styleBest;
      scoring.heat = book.heat; scoring.heatT = book.heatT; scoring.feverT = book.feverT;
      nightEvent.id = book.evId; nightEvent.t = book.evT; nightEvent.fired = book.evFired; nightEvent.tideSpawned = book.evTide;
      state.lifeSlurped = book.lifeSlurped; state.lifeBestChain = book.lifeBestChain;
      state.lifeTips = book.lifeTips;
      state.lives = book.lives; player.hp = book.hp; state.runActive = book.runActive;
      state.recentRuns = book.recentRuns; state.bestScore = book.bestScore;
      state.lastFinishedEntry = book.lastFinishedEntry;
      state.nightsSurvived = book.nightsSurvived; state.bossesBeaten = book.bossesBeaten;
      state.nightScores = book.nightScores; state.nightStartScores = book.nightStartScores;
      state.serveTarget = book.serveTarget; state.screen = book.screen; boss = book.boss;
      break;
    }
    case SCREENS.HOWTO:
    case SCREENS.GUIDE:
      input.discardClicks(); // keyboard-only screen: drop stray clicks
      if (input.takeKey('enter') || input.takeKey('escape')) state.go(SCREENS.TITLE);
      break;
    case SCREENS.PAUSED: {
      // ESC or Enter resumes; Q quits to the title keeping the run alive
      // (CONTINUE picks it back up). Progress is never lost here.
      // Audio: ←/→ or a click on the bar sets volume, M (or the button)
      // toggles mute — the same rects drawPause renders.
      if (input.takeKey('arrowleft')) audio.setVolume(audio.volume - 0.1);
      if (input.takeKey('arrowright')) audio.setVolume(audio.volume + 0.1);
      if (input.takeKey('m')) audio.toggleMute();
      if (input.takeMousePressed()) {
        const vr = pauseVolumeRect(W), mr = pauseMuteRect(W);
        if (input.mouseX >= vr.x && input.mouseX <= vr.x + vr.w && input.mouseY >= vr.y - 6 && input.mouseY <= vr.y + vr.h + 6) {
          audio.setVolume((input.mouseX - vr.x) / vr.w);
          if (audio.muted && audio.volume > 0) audio.toggleMute();
        } else if (input.mouseX >= mr.x && input.mouseX <= mr.x + mr.w && input.mouseY >= mr.y && input.mouseY <= mr.y + mr.h) {
          audio.toggleMute();
        }
      }
      input.takeMouseReleased(); input.takeRightPressed();
      if (input.takeKey('escape') || input.takeKey('enter')) state.go(SCREENS.PLAYING);
      else if (input.takeKey('q')) state.go(SCREENS.TITLE);
      break;
    }
    case SCREENS.MAP:
      input.discardClicks();
      // ESC/M returns to wherever the map was opened from — title stays
      // title even while a paused run is still alive behind it
      if (input.takeKey('m') || input.takeKey('escape')) state.go(state.mapReturn || (state.runActive ? SCREENS.PLAYING : SCREENS.TITLE));
      if (input.takeKey('enter') && !state.runActive) startRun();
      break;
    case SCREENS.INFO:
      input.discardClicks();
      if (input.takeKey('enter') || input.takeKey('escape')) state.go(SCREENS.TITLE);
      break;
    case SCREENS.NIGHT_INTRO:
      // Clicks latch through the intro and fire on the first PLAYING step.
      if (state.screenT > 2.2 || input.takeKey('enter')) state.go(SCREENS.PLAYING);
      break;
    case SCREENS.BOSS_INTRO:
      if (state.screenT > 2.4 || input.takeKey('enter')) state.go(SCREENS.PLAYING);
      break;
    case SCREENS.PLAYING:
      if (input.takeKey('tab')) { state.dashboard = !state.dashboard; setDashboardArena(state.dashboard); }
      if (input.takeKey('m')) { pressBufferT = 0; input.discardClicks(); state.mapReturn = SCREENS.PLAYING; state.go(SCREENS.MAP); break; }
      if (input.takeKey('escape')) { pressBufferT = 0; input.discardClicks(); state.go(SCREENS.PAUSED); break; }
      updatePlaying(sdt, !!SHOT);
      break;
    case SCREENS.DRAFT: {
      input.takeRightPressed(); // right-clicks never leak into the next night
      if (input.takeKey('x') && state.rerollsLeft > 0) {
        // a reroll costs 200 tips from the tin — no free re-deals
        if (state.tips < 200) {
          feel.floater(W / 2, 440, 'REROLL NEEDS 200 TIPS', '#FF5A3C', 24);
          audio.hurt();
          break;
        }
        state.tips -= 200;
        state.rerollsLeft -= 1;
        // reroll draws from the rest of the book — three new cards, always
        state.draftChoices = draftThree(rng, state.ownedRecipes, state.draftChoices.map((c) => c.id));
        feel.floater(W / 2, 440, 'REROLLED! −200', '#57E6C4', 24);
        audio.fanfare();
        break;
      }
      // SKIP: take 50 tips instead of a recipe — the way forward when
      // every card costs more than the purse holds.
      if (input.takeKey('s')) {
        state.tips += 50;
        state.runTips += 50;
        state.lifeTips += 50;
        audio.fanfare();
        startNight(state.night + 1);
        break;
      }
      let pick = -1;
      for (let i = 0; i < 3; i++) if (input.takeKey(String(i + 1))) pick = i;
      if (input.takeMousePressed()) {
        const p = draftPickAt(state.draftChoices, W, H, input.mouseX, input.mouseY);
        if (p >= 0) pick = p;
        else if (input.mouseY >= 578 && input.mouseY <= 606 && input.mouseX >= W / 2 - 150 && input.mouseX <= W / 2 + 150) {
          state.tips += 50;
          state.runTips += 50;
          state.lifeTips += 50;
          audio.fanfare();
          startNight(state.night + 1);
          break;
        }
      }
      if (pick >= 0 && state.draftChoices[pick]) {
        const choice = state.draftChoices[pick];
        // Real prices, scaled by nights cleared: not enough tips, no
        // recipe. The card is locked in the UI and the refusal is
        // announced, never silent.
        const cost = draftCost(choice, state.nightsSurvived);
        if (state.tips < cost) {
          feel.floater(W / 2, 440, 'NOT ENOUGH TIPS', '#FF5A3C', 24);
          audio.hurt();
          break;
        }
        state.tips -= cost;
        const setsBefore = new Set(state.setsDone || []);
        const synsBefore = new Set(state.synergiesDone || []);
        state.applyRecipe(choice);
        audio.fanfare();
        startNight(state.night + 1);
        // a synergy completed by this pick announces itself on the intro
        for (const id of state.synergiesDone || []) {
          if (synsBefore.has(id)) continue;
          const syn = SYNERGIES.find((x) => x.id === id);
          if (syn) {
            feel.callout('SYNERGY UNLOCKED', `${syn.name} — ${syn.desc}`, '#FFD166', 44);
            feel.flash('#FFD166', 0.18);
          }
        }
        // a set milestone reached by this pick announces itself on the
        // next night's intro (startNight clears floaters, so announce after)
        for (const id of state.setsDone || []) {
          if (setsBefore.has(id)) continue;
          const set = RECIPE_SETS.find((x) => id === `${x.id}2` || id === `${x.id}3`);
          if (set) {
            const three = id.endsWith('3');
            feel.floater(W / 2, 210, `SET BONUS — ${set.name} ${three ? '3PC' : '2PC'}: ${three ? set.bonus : set.bonus2}`, '#FFD166', 22);
          }
        }
      }
      break;
    }
    case SCREENS.GAMEOVER:
    case SCREENS.VICTORY: {
      // Grace period: for the first second the panel only shows — fight
      // inputs still in flight can never skip the FINAL SCORE.
      if (state.screenT < 1.0) { input.clearLatches(); break; }
      const toTitle = () => {
        state.lastFinishedEntry = null; // the finished run stays in SAVED RUNS
        state.resetRun();
        scoring.reset(); style.reset();
        stains.clear();
        spirits = [];
        boss = null;
        noodleIdx = 0;
        state.go(SCREENS.TITLE);
      };
      // [C] copies the one-line run summary for bragging elsewhere
      if (state.screen === SCREENS.GAMEOVER && input.takeKey('c')) {
        const line = `MIDNIGHT SLURP — NIGHT ${state.night} · STYLE ${state.styleBest || 'C'} · ${state.score.toLocaleString('en-US')}`;
        try { globalThis.navigator?.clipboard?.writeText?.(line); } catch { /* clipboard is a bonus, never a crash */ }
        feel.floater(W / 2, 560, 'SUMMARY COPIED', '#57E6C4', 20);
      }
      // A click restarts the run, same as Enter; release/right latches are
      // dropped so they cannot leak into the new run.
      const clicked = input.takeMousePressed();
      input.takeMouseReleased(); input.takeRightPressed();
      // VICTORY with a live endless run: ENTER drafts into night 8+,
      // ESC banks the dawn win and returns to title
      if (state.screen === SCREENS.VICTORY && state.endless && state.runActive) {
        if (input.takeKey('enter') || clicked) {
          state.draftChoices = draftThree(rng, state.ownedRecipes);
          state.rerollsLeft = 1;
          feel.clear();
          state.go(SCREENS.DRAFT);
          announce('Endless Midnight — choose a recipe');
        } else if (input.takeKey('escape')) {
          state.finishRun(true);
          toTitle();
        }
        break;
      }
      if (input.takeKey('enter') || clicked) {
        state.lastFinishedEntry = null;
        state.resetRun();
        scoring.reset(); style.reset();
        stains.clear();
        noodleIdx = 0;
        startNight(1);
      } else if (state.screen === SCREENS.GAMEOVER && input.takeKey('r')) {
        // Retry the night from its exact start snapshot: score, tips,
        // recipes and lanterns all rewind — no farming a failed night.
        // The run is alive again, so the GAME OVER entry finishRun just
        // pinned is taken back off the SAVED RUNS panel. The noodle
        // resets to UDON, like any fresh start.
        if (state.lastFinishedEntry) {
          const i = state.recentRuns.indexOf(state.lastFinishedEntry);
          if (i >= 0) state.recentRuns.splice(i, 1);
          state.lastFinishedEntry = null;
        }
        if (state.mode === 'bossrush' && state.night === 3 && state.bossesBeaten === 0) {
          startBossRush();
        } else {
          state.restoreNightStart();
          state.runActive = true;
          scoring.reset(); style.reset();
          stains.clear();
          noodleIdx = 0;
          startNight(state.night);
        }
      } else if (input.takeKey('escape')) {
        toTitle();
      }
      break;
    }
  }
  input.tick(dt);
}

// AudioContext unlock: first gesture builds it, every later gesture
// resumes it if the browser suspended it — no silent game, ever.
window.addEventListener('pointerdown', () => audio.unlock());
window.addEventListener('keydown', () => audio.unlock());

// alt-tab / tab switch mid-fight pauses the run instead of letting the
// market play on without the chef (ESC/Enter resumes from PAUSED)
document.addEventListener('visibilitychange', () => {
  if (document.hidden && state.screen === SCREENS.PLAYING) state.go(SCREENS.PAUSED);
});

// live balance knobs + boot invariants. Staged shots skip the tuning
// fetch so every screenshot renders at shipped balance, deterministically.
// The console hook is a playtest tool only — it never ships to players.
if (params.get('debug') === '1') installTuningHook();
if (!SHOT) loadTuning();
const selfTests = runSelfTests();
console.log('[selftest]', Object.entries(selfTests).map(([k, v]) => `${k}: ${v.pass ? 'PASS' : 'FAIL — ' + v.detail}`).join(' · '));

// debug/test hook: lets automated playtests read live state and drive the
// same event paths a player triggers (no effect on gameplay or output).
window.__slurp = {
  state, scoring, broth, player, events,
  runSelfTests,
  tuning: TUNING,
  step, startRun,
  get spirits() { return spirits; },
  get boss() { return boss; },
  get noodle() { return noodle; },
  get queue() { return spawnQueue; },
  spawn(type, x, y) { const s = new Spirit(type, x, y, rng, 1); s.bornT = 2; spirits.push(s); return s; },
};

if (SHOT) {
  // staged deterministic screenshot: explicitly load the embedded fonts
  // first (fonts.ready alone resolves before any face is requested), so
  // the frozen frame always renders with them — then fixed steps, render.
  Promise.all([
    document.fonts.load('400 32px BebasNeue'),
    document.fonts.load('700 16px Baloo2'),
    document.fonts.load('700 16px SlurpSans'),
    document.fonts.load('700 14px SlurpVN'),
  ]).then(() => {
    stageShot(SHOT);
    for (let i = 0; i < 8; i++) step(STEP);
    render();
    document.title = 'MIDNIGHT SLURP — shot ready';
  });
} else {
  requestAnimationFrame(frame);
}
