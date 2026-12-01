// ui/screens.js — title, how-to-play, night intro, boss intro, victory
// and game-over screens. The title runs over the attract-mode demo.

import { PALETTE } from '../engine/palette.js';
import { outlinedText, labelText, drawVectorNumber, formatScore } from '../engine/text.js';
import { nightDef } from '../content/nights.js';
import { bossDef } from '../content/bosses.js';

export function drawTitle(ctx, W, H, time, state) {
  ctx.fillStyle = 'rgba(18,18,42,0.45)';
  ctx.fillRect(0, 0, W, H);
  const pulse = 1 + Math.sin(time * 2.2) * 0.02;
  ctx.save();
  ctx.translate(W / 2, 168);
  ctx.scale(pulse, pulse);
  outlinedText(ctx, 'MIDNIGHT SLURP', 0, 0, 84, PALETTE.lanternHot, 'center', 10);
  ctx.restore();
  outlinedText(ctx, 'HUNGRY GHOST NIGHT MARKET', W / 2, 214, 30, PALETTE.spirit, 'center', 5);
  labelText(ctx, 'Sling living noodles. Snag, whip and sling the hungry ghosts.', W / 2, 248, 19, PALETTE.cream, 'center');
  labelText(ctx, '7 nights · 4 noodles · 9 spirits · 18 recipes · 3 bosses · one dawn', W / 2, 276, 17, PALETTE.lantern, 'center');
  if (Math.floor(time * 1.6) % 2 === 0) {
    outlinedText(ctx, 'PRESS ENTER TO OPEN THE STALL', W / 2, 470, 30, PALETTE.cream, 'center', 5);
  }
  labelText(ctx, 'H — how to play', W / 2, 506, 18, PALETTE.lanternHot, 'center');
  labelText(ctx, 'WASD move · CLICK throw · CLICK whip · HOLD+RELEASE sling · 1-4 noodle · SPACE broth splash · SHIFT dash', W / 2, 606, 15, 'rgba(255,243,224,0.85)', 'center');
}

export function drawHowTo(ctx, W, H) {
  ctx.fillStyle = 'rgba(18,18,42,0.88)';
  ctx.fillRect(0, 0, W, H);
  outlinedText(ctx, 'HOW TO SLURP', W / 2, 84, 48, PALETTE.lanternHot, 'center', 6);
  const rows = [
    ['WASD', 'Move the chef around the market'],
    ['CLICK', 'Throw the living noodle — it snags the first ghost it touches'],
    ['CLICK again', 'WHIP the caught ghost through the crowd'],
    ['HOLD + RELEASE', 'SLING the ghost like a pinball — chain KOs for SPIRIT PINBALL'],
    ['RIGHT-CLICK', 'REEL a heavy ghost toward you (risky, rewarding)'],
    ['1 – 4', 'Swap noodle: Udon · Somen · Ramen · Cellophane'],
    ['SPACE', 'BROTH SPLASH — golden ring that slows and scalds'],
    ['SHIFT', 'Steam dash — brief invulnerability'],
  ];
  rows.forEach(([k, v], i) => {
    const y = 140 + i * 44;
    ctx.fillStyle = 'rgba(255,158,74,0.16)';
    ctx.beginPath();
    ctx.roundRect(150, y - 26, 724, 36, 8);
    ctx.fill();
    labelText(ctx, k, 170, y, 19, PALETTE.lanternHot, 'left');
    labelText(ctx, v, 360, y, 18, PALETTE.cream, 'left');
  });
  labelText(ctx, 'Survive 7 nights. Draft a recipe after each night. Bosses on nights 3, 5 and 7.', W / 2, 528, 19, PALETTE.spirit, 'center');
  labelText(ctx, 'If a ghost touches you, a lantern goes out. Lose all three and the stall closes.', W / 2, 556, 17, PALETTE.cream, 'center');
  outlinedText(ctx, 'ENTER — back to title', W / 2, 604, 20, PALETTE.lanternHot, 'center', 4);
}

export function drawNightIntro(ctx, W, H, night, t) {
  const nd = nightDef(night);
  const a = Math.min(1, t * 2);
  ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(18,18,42,0.55)';
  ctx.fillRect(0, 0, W, H);
  outlinedText(ctx, `NIGHT ${nd.n}`, W / 2, 258, 40, PALETTE.lantern, 'center', 5);
  outlinedText(ctx, nd.name, W / 2, 330, 72, PALETTE.cream, 'center', 8);
  labelText(ctx, nd.intro, W / 2, 376, 21, PALETTE.spirit, 'center');
  if (nd.boss) {
    outlinedText(ctx, `BOSS: ${bossDef(nd.boss).name}`, W / 2, 430, 26, PALETTE.vermillion, 'center', 4);
  }
  ctx.globalAlpha = 1;
}

export function drawBossIntro(ctx, W, H, bossId, t) {
  const def = bossDef(bossId);
  ctx.fillStyle = 'rgba(30,10,16,0.62)';
  ctx.fillRect(0, 0, W, H);
  const shake = t < 0.4 ? (0.4 - t) * 14 : 0;
  const sx = Math.sin(t * 60) * shake;
  outlinedText(ctx, '⚠ BOSS ⚠', W / 2 + sx, 240, 30, PALETTE.vermillion, 'center', 5);
  outlinedText(ctx, def.name, W / 2 + sx, 316, 64, PALETTE.cream, 'center', 8);
  labelText(ctx, def.desc, W / 2, 362, 20, PALETTE.lanternHot, 'center');
  labelText(ctx, def.phases.map((p) => p.name).join('  →  '), W / 2, 404, 18, PALETTE.spirit, 'center');
}

export function drawGameOver(ctx, W, H, state, time) {
  ctx.fillStyle = 'rgba(18,18,42,0.82)';
  ctx.fillRect(0, 0, W, H);
  outlinedText(ctx, 'THE STALL CLOSES', W / 2, 150, 64, PALETTE.vermillion, 'center', 8);
  labelText(ctx, 'The last lantern gutters out. The ghosts eat well tonight.', W / 2, 192, 19, PALETTE.cream, 'center');
  labelText(ctx, 'FINAL SCORE', W / 2, 252, 22, PALETTE.lanternHot, 'center');
  drawVectorNumber(ctx, formatScore(state.score), W / 2, 330, 64, PALETTE.cream, 'center');
  const stats = [
    ['NIGHTS SURVIVED', String(state.nightsSurvived)],
    ['BEST CHAIN', String(state.bestChain)],
    ['SPIRITS SLURPED', String(state.spiritsSlurped)],
    ['RECIPES DRAFTED', String(state.ownedRecipes.length)],
  ];
  stats.forEach(([k, v], i) => {
    const x = W / 2 - 270 + i * 180;
    labelText(ctx, k, x, 400, 14, PALETTE.lanternHot, 'center');
    outlinedText(ctx, v, x, 436, 34, PALETTE.cream, 'center', 4);
  });
  if (Math.floor(time * 1.6) % 2 === 0) {
    outlinedText(ctx, 'PRESS ENTER TO RESTART', W / 2, 540, 30, PALETTE.spirit, 'center', 5);
  }
}

export function drawVictory(ctx, W, H, state, time) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(255,158,74,0.35)');
  g.addColorStop(1, 'rgba(18,18,42,0.75)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  outlinedText(ctx, 'DAWN BREAKS', W / 2, 160, 72, PALETTE.lanternHot, 'center', 8);
  labelText(ctx, 'Seven nights survived. The market is yours, chef.', W / 2, 204, 20, PALETTE.cream, 'center');
  labelText(ctx, 'FINAL SCORE', W / 2, 262, 22, PALETTE.lanternHot, 'center');
  drawVectorNumber(ctx, formatScore(state.score), W / 2, 340, 64, PALETTE.cream, 'center');
  const stats = [
    ['BEST CHAIN', String(state.bestChain)],
    ['SPIRITS SLURPED', String(state.spiritsSlurped)],
    ['RECIPES DRAFTED', String(state.ownedRecipes.length)],
    ['LANTERNS LEFT', String(state.lives)],
  ];
  stats.forEach(([k, v], i) => {
    const x = W / 2 - 270 + i * 180;
    labelText(ctx, k, x, 410, 14, PALETTE.lanternHot, 'center');
    outlinedText(ctx, v, x, 446, 34, PALETTE.cream, 'center', 4);
  });
  if (Math.floor(time * 1.6) % 2 === 0) {
    outlinedText(ctx, 'PRESS ENTER TO PLAY AGAIN', W / 2, 540, 30, PALETTE.spirit, 'center', 5);
  }
}
