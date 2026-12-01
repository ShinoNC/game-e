// MIDNIGHT SLURP — main loop and game orchestration.
// Fixed 60Hz timestep, seeded RNG: the same seed + inputs replay exactly.
// ?shot=play|draft|boss|end&seed=N stages deterministic screenshots.

import { Rng, clamp, dist } from './engine/rng.js';
import { Input } from './engine/input.js';
import { ParticleField, spawnChainBurst } from './engine/particles.js';
import { Feel } from './engine/feel.js';
import { MusicEngine } from './engine/audio.js';
import { Camera } from './engine/camera.js';
import { GameState, SCREENS } from './core/state.js';
import { Player, ARENA } from './core/player.js';
import { NoodleLasso } from './core/noodles.js';
import { BrothMeter } from './core/broth.js';
import { Scoring } from './core/scoring.js';
import { Spirit, spawnSpirit } from './core/spirits.js';
import { Boss } from './core/boss.js';
import { NOODLE_DEFS } from './content/noodles-def.js';
import { nightDef, nightTotalSpirits } from './content/nights.js';
import { bossDef } from './content/bosses.js';
import { draftThree, recipeById } from './content/recipes.js';
import { Market } from './world/market.js';
import { LanternStrings } from './world/lanterns.js';
import { FloorStains } from './world/stains.js';
import { drawHud, drawFeverVignette } from './ui/hud.js';
import { drawTitle, drawHowTo, drawNightIntro, drawBossIntro, drawGameOver, drawVictory } from './ui/screens.js';
import { drawDraft, draftPickAt } from './ui/cards.js';
import { PALETTE } from './engine/palette.js';

const W = 1024, H = 640;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const SEED = parseInt(params.get('seed') || '20261202', 10);

const rng = new Rng(SEED);
const input = new Input(canvas);
const state = new GameState();
const player = new Player();
const scoring = new Scoring();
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

const statusEl = document.getElementById('status');
function announce(msg) { if (statusEl) statusEl.textContent = msg; }

// ---------------- night flow ----------------

function startNight(n) {
  state.night = n;
  const nd = nightDef(n);
  spawnQueue = [];
  for (const [type, count] of nd.roster) for (let i = 0; i < count; i++) spawnQueue.push(type);
  // deterministic shuffle
  for (let i = spawnQueue.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    [spawnQueue[i], spawnQueue[j]] = [spawnQueue[j], spawnQueue[i]];
  }
  waveTotal = spawnQueue.length;
  waveSpawned = 0;
  spawnT = 0.8;
  spirits = [];
  projectiles = [];
  boss = null;
  gravityFlip = false;
  noodle = new NoodleLasso(NOODLE_DEFS[noodleIdx]);
  player.x = 512; player.y = 430;
  state.go(SCREENS.NIGHT_INTRO);
  announce(`Night ${n}: ${nd.name}`);
}

function startBoss() {
  const nd = nightDef(state.night);
  boss = new Boss(nd.boss, 512, 220);
  state.go(SCREENS.BOSS_INTRO);
  audio.fanfare();
  announce(`Boss: ${bossDef(nd.boss).name}`);
}

function nightCleared() {
  state.nightsSurvived = state.night;
  scoring.reset();
  if (state.night >= 7) {
    state.go(SCREENS.VICTORY);
    audio.fanfare();
    announce('Dawn breaks. You win.');
    return;
  }
  state.draftChoices = draftThree(rng, state.ownedRecipes);
  state.go(SCREENS.DRAFT);
  announce('Choose a recipe');
}

// ---------------- combat events ----------------

const events = {
  onSnag(s) {
    audio.snag();
    particles.sparks(s.x, s.y, 8, rng);
    if (noodle.def.special === 'lightning' && noodle.held.length > 1) {
      const [a, b] = noodle.held;
      damageSpirit(b, 1, 'lightning');
      damageSpirit(a, 1, 'lightning');
    }
  },
  onWhipHit(s) {
    audio.whip();
    damageSpirit(s, noodle.def.whipDamage + state.mods.whipDamage, 'whip');
    const kb = noodle.def.knockback * state.mods.knockback;
    const d = dist(player.x, player.y, s.x, s.y) || 1;
    s.x += ((s.x - player.x) / d) * kb * 0.06;
    s.y += ((s.y - player.y) / d) * kb * 0.06;
    feel.hitStop(0.03);
  },
  onKO(s, source) {
    state.spiritsSlurped += 1;
    state.koCount += 1;
    const gained = scoring.onKO(s.def.score, state.mods, feel, audio, s.x, s.y);
    state.score += gained;
    state.bestChain = Math.max(state.bestChain, scoring.bestChain);
    broth.gain(7);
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
    if (scoring.chain >= 5) camera.punch(0.03);
    audio.slap();
  },
  onArmorClang(s) {
    particles.sparks(s.x, s.y, 5, rng, '#FFD166');
    feel.floater(s.x, s.y - 30, 'ARMORED!', '#FFD166', 17);
  },
  onWallBounce(s) {
    particles.sparks(s.x, s.y, 6, rng);
    if (s.def.behaviour === 'armored') damageSpirit(s, 2, 'wall');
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
  onBossPhase(b, ph) {
    feel.callout(ph.name, b.def.name, '#FF5A3C', 56);
    feel.addShake(8);
    particles.burst(b.x, b.y, 40, '#FFD166', 300, 0.7, 3, rng);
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
    feel.addShake(4);
    particles.steam(b.x, b.y + 20, 6, rng);
  },
  onBossKO(b) {
    state.score += Math.round(b.def.score * state.mods.scoreMult);
    feel.callout('BOSS SLURPED!', b.def.name, '#FFD166', 68);
    feel.hitStop(0.18);
    feel.addShake(16);
    particles.burst(b.x, b.y, 90, '#FFD166', 420, 1, 3.4, rng);
    particles.burst(b.x, b.y, 50, '#57E6C4', 320, 0.8, 3, rng);
    stains.spirit(b.x, b.y, rng);
    audio.fanfare();
    boss = null;
    gravityFlip = false;
    if (spawnQueue.length === 0 && spirits.every((s) => s.hp <= 0)) nightCleared();
  },
};

function damageSpirit(s, amount, source) {
  if (s.hp <= 0) return;
  s.damage(amount, events, source);
}

// ---------------- update ----------------

function updatePlaying(dt, demo = false) {
  const mods = state.mods;
  const nd = nightDef(state.night);

  // noodle switch
  for (let i = 0; i < 4; i++) {
    if (input.takeKey(String(i + 1))) {
      noodleIdx = i;
      noodle.setDef(NOODLE_DEFS[i]);
      feel.floater(player.x, player.y - 44, NOODLE_DEFS[i].name, NOODLE_DEFS[i].glow, 18);
    }
  }

  player.update(dt, input, mods, feel, particles, rng);

  // gravity flip in THE LAST ORDER's final phase pulls the chef upward
  if (gravityFlip) player.y = clamp(player.y - 46 * dt, ARENA.top + player.radius, ARENA.bottom - player.radius);

  // --- noodle actions
  const pressed = input.takeMousePressed();
  const released = input.takeMouseReleased();
  const right = input.takeRightPressed();
  if (pressed && noodle.mode === 'idle') {
    if (noodle.throwAt(player.handX, player.handY, input.mouseX, input.mouseY, mods)) audio.throwNoodle();
  } else if (pressed && noodle.holding && noodle.mode !== 'whipping') {
    if (noodle.startWhip(player.x, player.y)) audio.whip();
  }
  if (released && noodle.holding && input.holdTime > 0.22) {
    const slung = noodle.sling(player.x, player.y, input.mouseX, input.mouseY, mods);
    if (slung.length) audio.sling();
  }
  if (right) {
    if (noodle.holding) {
      // reel the held spirit in close for a point-blank whip
      noodle.tipX = player.x + (noodle.tipX - player.x) * 0.35;
      noodle.tipY = player.y + (noodle.tipY - player.y) * 0.35;
    } else {
      // reel the nearest free spirit toward the chef
      let best = null, bd = 1e9;
      for (const s of spirits) {
        if (s.state !== 'free' || s.hp <= 0) continue;
        const d = dist(player.x, player.y, s.x, s.y);
        if (d < bd) { bd = d; best = s; }
      }
      if (best && bd < 420) {
        best.x += (player.x - best.x) * 0.45 * mods.reel;
        best.y += (player.y - best.y) * 0.45 * mods.reel;
        particles.sparks(best.x, best.y, 6, rng, '#FFD166');
      }
    }
  }
  if (input.takeKey(' ') && broth.trySplash(mods)) {
    audio.splash();
    particles.droplets(player.x, player.y, 26, rng);
    feel.addShake(3);
  }
  noodle.update(dt, player.handX, player.handY, player.x, player.y, spirits, mods, events);
  broth.update(dt, player.x, player.y, spirits, events);
  scoring.update(dt);

  // --- spawning
  const aliveCount = spirits.filter((s) => s.hp > 0).length;
  if (spawnQueue.length && aliveCount < nd.maxAlive) {
    spawnT -= dt;
    if (spawnT <= 0) {
      spawnT = nd.spawnEvery * rng.range(0.75, 1.25);
      spirits.push(spawnSpirit(spawnQueue.shift(), rng, nd.speedScale));
      waveSpawned++;
    }
  }

  // --- spirits
  for (const s of spirits) s.update(dt, player, rng, events, mods);
  // slung pinball collisions
  for (const s of spirits) {
    if (s.state !== 'slung' || s.hp <= 0) continue;
    for (const t of spirits) {
      if (t === s || t.state !== 'free' || t.hp <= 0) continue;
      if (dist(s.x, s.y, t.x, t.y) < s.radius + t.radius) {
        damageSpirit(t, 2, 'slung-hit');
        damageSpirit(s, 1, 'slung-hit');
        particles.sparks(t.x, t.y, 10, rng);
        feel.hitStop(0.04);
        const d = dist(s.x, s.y, t.x, t.y) || 1;
        s.vx = ((s.x - t.x) / d) * 420;
        s.vy = ((s.y - t.y) / d) * 420;
      }
    }
    if (boss && boss.alive && dist(s.x, s.y, boss.x, boss.y) < s.radius + boss.radius) {
      boss.damage(3, mods, events);
      damageSpirit(s, 1, 'slung-hit');
      particles.sparks(boss.x, boss.y, 12, rng, '#FFD166');
      audio.bossHit();
    }
  }
  // whip can strike the boss
  if (boss && boss.alive && noodle.mode === 'whipping' && dist(noodle.tipX, noodle.tipY, boss.x, boss.y) < boss.radius + 36) {
    if (!boss.whipHitT || boss.whipHitT <= 0) {
      boss.whipHitT = 0.35;
      boss.damage(noodle.def.whipDamage + mods.whipDamage, mods, events);
      audio.bossHit();
      feel.hitStop(0.05);
    }
  }
  if (boss && boss.whipHitT > 0) boss.whipHitT -= dt;

  // feast aura slows the chef
  if (boss && boss.id === 'feast' && boss.alive && dist(player.x, player.y, boss.x, boss.y) < 150) {
    player.slowT = Math.max(player.slowT, 0.2);
  }

  // --- boss
  if (boss && boss.alive) {
    boss.update(dt, player, rng, events, mods);
    gravityFlip = boss.gravityFlip;
  }

  // --- projectiles
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.life <= 0) { projectiles.splice(i, 1); continue; }
    if (!p.ground && !player.invulnerable && dist(p.x, p.y, player.x, player.y) < p.r + player.radius) {
      hurtPlayer(p.kind === 'fire' ? 'burned by fire' : 'hit by steam');
      projectiles.splice(i, 1);
    } else if (p.ground && !player.invulnerable && dist(p.x, p.y, player.x, player.y) < p.r + player.radius * 0.7) {
      hurtPlayer('stood in the burning trail');
    }
  }

  // --- spirit touches chef
  if (!demo) {
    for (const s of spirits) {
      if (s.state !== 'free' || s.hp <= 0) continue;
      if (s.bornT > 0.6 && dist(s.x, s.y, player.x, player.y) < s.radius + player.radius * 0.8) {
        if (s.def.behaviour === 'sticky') player.slowT = Math.max(player.slowT, 1.1);
        if (!player.invulnerable) {
          hurtPlayer(`touched by ${s.def.name}`);
          damageSpirit(s, 99, 'touch');
        }
      }
    }
    if (boss && boss.alive && !player.invulnerable && dist(boss.x, boss.y, player.x, player.y) < boss.radius * 0.8 + player.radius) {
      hurtPlayer(`crushed by ${boss.def.name}`);
    }
  }

  // cleanup + night end
  spirits = spirits.filter((s) => s.hp > 0);
  if (!demo && spawnQueue.length === 0 && spirits.length === 0) {
    if (nd.boss && !boss && !state.bossDone) {
      state.bossDone = true;
      startBoss();
    } else if (!nd.boss || state.bossDone) {
      state.bossDone = false;
      nightCleared();
    }
  }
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
  state.lives -= 1;
  player.hurt(feel);
  audio.hurt();
  scoring.reset();
  noodle.release();
  announce(`Hurt: ${reason}. Lanterns left: ${state.lives}`);
  if (state.lives <= 0) {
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

// ---------------- staged shots ----------------

function stageShot(name) {
  audio.enabled = false;
  if (name === 'play') {
    startNight(5);
    state.go(SCREENS.PLAYING);
    state.score = 128450;
    scoring.chain = 5;
    scoring.multiplier = 3;
    scoring.chainT = 1.6;
    // warm up the market first, then stage a frozen mid-frenzy moment:
    // held spirit on the rope, a slung spirit mid-flight, crowd around.
    player.x = 470; player.y = 440;
    for (let i = 0; i < 30; i++) updatePlaying(1 / 60, true);
    const types = ['bao', 'serpent', 'wisp', 'phantom', 'chili', 'mochi', 'soda', 'teapot'];
    types.forEach((t, i) => {
      const s = new Spirit(t, 230 + i * 82, 300 + (i % 3) * 58, rng, 1.1);
      s.bornT = 2;
      spirits.push(s);
    });
    const held = new Spirit('wisp', 620, 330, rng, 1.1);
    held.state = 'held';
    held.bornT = 2;
    spirits.push(held);
    const slung = new Spirit('serpent', 760, 250, rng, 1.1);
    slung.state = 'slung';
    slung.vx = 520; slung.vy = -140; slung.slungT = 0.8; slung.spin = 14;
    slung.bornT = 2;
    spirits.push(slung);
    noodle.mode = 'held';
    noodle.held = [held];
    noodle.tipX = 620; noodle.tipY = 330;
    broth.value = 72;
    broth.splashT = 0.3;
    broth.splashR = 120;
    broth.splashDamage = 0; // visual ring only in the staged shot
    // extra crowd on the left so the frame reads busy
    ['bao', 'mochi', 'serpent', 'chili'].forEach((t, i) => {
      const s = new Spirit(t, 150 + i * 62, 380 + (i % 2) * 66, rng, 1.1);
      s.bornT = 2;
      spirits.push(s);
    });
    waveSpawned = 14; waveTotal = nightTotalSpirits(5);
    feel.callouts.push({ text: 'SPIRIT PINBALL x5', sub: 'they bounce, they fall', color: '#FFD166', size: 64, life: 1.15, maxLife: 1.15 });
    for (let i = 0; i < 14; i++) particles.sparks(620, 330, 3, rng);
    for (let i = 0; i < 8; i++) particles.sparks(760 - i * 14, 250 + i * 4, 2, rng, '#FFB35C');
    particles.droplets(player.x, player.y, 18, rng);
    for (let i = 0; i < 5; i++) updatePlaying(1 / 60, true);
    state.score = 128450;
    scoring.chain = 5;
    scoring.multiplier = 3;
  } else if (name === 'draft') {
    state.night = 3;
    state.score = 64200;
    state.ownedRecipes = ['star-anise'];
    const wanted = ['chili-oil', 'golden-broth', 'sesame-armor'];
    state.draftChoices = wanted.map((id) => recipeById(id));
    state.go(SCREENS.DRAFT);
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
    state.score = 128450;
    state.nightsSurvived = 5;
    state.bestChain = 17;
    state.spiritsSlurped = 96;
    state.ownedRecipes = ['chili-oil', 'golden-broth', 'spring-onion', 'star-anise'];
    state.lives = 0;
    state.go(SCREENS.GAMEOVER);
  }
}



// ---------------- render ----------------

function render() {
  ctx.save();
  market.drawSky(ctx, W, H, scoring.fever, time);
  market.drawSkyline(ctx, H);
  lanterns.draw(ctx, time);
  market.drawStalls(ctx);
  market.drawGround(ctx, W, H);
  stains.draw(ctx);
  market.drawChefStall(ctx, 512, 548);

  camera.apply(ctx, feel.shakeX, feel.shakeY);
  // projectiles under entities
  for (const p of projectiles) {
    if (p.kind === 'steam') {
      ctx.fillStyle = 'rgba(255,243,224,0.75)';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = p.ground ? 'rgba(255,90,60,0.5)' : '#FF7A5C';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#FFD166';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 0.5, 0, Math.PI * 2); ctx.fill();
    }
  }
  for (const s of spirits) s.draw(ctx, time);
  if (boss && boss.alive) boss.draw(ctx, time);
  const hideActors = [SCREENS.GAMEOVER, SCREENS.VICTORY, SCREENS.DRAFT].includes(state.screen);
  if (!hideActors) {
    player.draw(ctx, time, scoring.fever);
    noodle.draw(ctx, scoring.fever, time);
  }
  broth.draw(ctx, player.x, player.y);
  particles.draw(ctx);
  feel.drawFloaters(ctx);
  ctx.restore();

  if (scoring.fever) drawFeverVignette(ctx, W, H, time);

  const inGame = [SCREENS.PLAYING, SCREENS.NIGHT_INTRO, SCREENS.BOSS_INTRO].includes(state.screen);
  if (inGame) {
    drawHud(ctx, { state, scoring, broth, noodleIdx, boss, waveSpawned, waveTotal, W }, time);
  }
  feel.drawCallouts(ctx, W, H);
  feel.drawFlash(ctx, W, H);

  // grain overlay
  ctx.globalAlpha = 0.05;
  ctx.fillStyle = '#FFF3E0';
  for (let i = 0; i < 90; i++) {
    const gx = (i * 265.3 + Math.floor(time * 8) * 37) % W;
    const gy = (i * 173.9 + Math.floor(time * 8) * 61) % H;
    ctx.fillRect(gx, gy, 1.6, 1.6);
  }
  ctx.globalAlpha = 1;

  switch (state.screen) {
    case SCREENS.TITLE: drawTitle(ctx, W, H, time, state); break;
    case SCREENS.HOWTO: drawHowTo(ctx, W, H); break;
    case SCREENS.NIGHT_INTRO: drawNightIntro(ctx, W, H, state.night, state.screenT); break;
    case SCREENS.BOSS_INTRO: drawBossIntro(ctx, W, H, boss ? boss.id : 'wok', state.screenT); break;
    case SCREENS.DRAFT: {
      const hover = draftPickAt(state.draftChoices, W, H, input.mouseX, input.mouseY);
      drawDraft(ctx, state.draftChoices, W, H, hover, time);
      break;
    }
    case SCREENS.GAMEOVER: drawGameOver(ctx, W, H, state, time); break;
    case SCREENS.VICTORY: drawVictory(ctx, W, H, state, time); break;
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
  feel.update(dt, rng);
  particles.update(dt);
  camera.update(dt, player.x, player.y);
  audio.update(rng);
  if (feel.frozen) { input.tick(dt); return; }
  const sdt = dt * feel.timeScale;

  switch (state.screen) {
    case SCREENS.TITLE: {
      if (!spirits.length && !spawnQueue.length) {
        // seed the attract demo
        const nd = nightDef(2);
        spawnQueue = ['bao', 'serpent', 'wisp', 'mochi', 'serpent', 'bao'];
        waveTotal = spawnQueue.length;
        waveSpawned = 0;
        spawnT = 0.4;
      }
      autopilot(sdt);
      updatePlaying(sdt, true);
      if (input.takeKey('enter')) {
        audio.ensure();
        state.resetRun();
        scoring.reset();
        stains.clear();
        startNight(1);
      }
      if (input.takeKey('h')) state.go(SCREENS.HOWTO);
      break;
    }
    case SCREENS.HOWTO:
      if (input.takeKey('enter') || input.takeKey('escape')) state.go(SCREENS.TITLE);
      break;
    case SCREENS.NIGHT_INTRO:
      if (state.screenT > 2.2 || input.takeKey('enter')) state.go(SCREENS.PLAYING);
      break;
    case SCREENS.BOSS_INTRO:
      if (state.screenT > 2.4 || input.takeKey('enter')) state.go(SCREENS.PLAYING);
      break;
    case SCREENS.PLAYING:
      updatePlaying(sdt, !!SHOT);
      break;
    case SCREENS.DRAFT: {
      let pick = -1;
      for (let i = 0; i < 3; i++) if (input.takeKey(String(i + 1))) pick = i;
      if (input.takeMousePressed()) {
        const p = draftPickAt(state.draftChoices, W, H, input.mouseX, input.mouseY);
        if (p >= 0) pick = p;
      }
      if (pick >= 0 && state.draftChoices[pick]) {
        state.applyRecipe(state.draftChoices[pick]);
        audio.fanfare();
        startNight(state.night + 1);
      }
      break;
    }
    case SCREENS.GAMEOVER:
    case SCREENS.VICTORY:
      if (input.takeKey('enter')) {
        state.resetRun();
        scoring.reset();
        stains.clear();
        spirits = [];
        boss = null;
        state.go(SCREENS.TITLE);
      }
      break;
  }
  input.tick(dt);
}

window.addEventListener('pointerdown', () => audio.ensure(), { once: true });
window.addEventListener('keydown', () => audio.ensure(), { once: true });

if (SHOT) {
  // staged deterministic screenshot: run a few fixed steps, render, freeze
  stageShot(SHOT);
  for (let i = 0; i < 8; i++) step(STEP);
  render();
  document.title = 'MIDNIGHT SLURP — shot ready';
} else {
  requestAnimationFrame(frame);
}
