// ui/screens.js — title, how-to-play, guide, pause, night intro, boss
// intro, victory and game-over screens. The title runs over the
// attract-mode demo and follows the Screenshot Director layout: title
// block, menu, recent runs, stat row, hint bar.

import { PALETTE } from '../engine/palette.js';
import { outlinedText, labelText, formatScore, panelChrome, barMeter } from '../engine/text.js';
import { nightDef, NIGHTS } from '../content/nights.js';
import { RECIPES } from '../content/recipes.js';
import { bossDef } from '../content/bosses.js';
import { NOODLE_DEFS, noodleById } from '../content/noodles-def.js';
import { SPIRIT_TYPES } from '../content/spirits.js';

export const MENU_ITEMS = [
  { label: 'CONTINUE', key: 'C' },
  { label: 'NEW RUN', key: 'N' },
  { label: 'BOSS RUSH', key: 'B' },
  { label: 'CHALLENGES', key: 'G' },
  { label: 'GUIDE', key: 'R' },
  { label: 'MAP', key: 'M' },
  { label: 'ACHIEVEMENTS', key: 'A' },
  { label: 'STATS', key: 'T' },
  { label: 'HOW TO PLAY', key: 'H' },
];

export function menuItemRect(i) {
  return { x: 64, y: 366 + i * 20, w: 352, h: 19 };
}

export function drawTitle(ctx, W, H, time, state) {
  ctx.fillStyle = 'rgba(2,4,16,0.5)';
  ctx.fillRect(0, 0, W, H);
  // title block (48,64,520,200)
  outlinedText(ctx, 'MIDNIGHT', 48, 150, 96, PALETTE.cream, 'left', 8);
  outlinedText(ctx, 'SLURP', 48, 244, 96, PALETTE.amber, 'left', 8);
  labelText(ctx, 'Sling living noodles. Snag, whip and sling the hungry ghosts.', 48, 268, 20, PALETTE.cream, 'left');
  labelText(ctx, 'HUNGRY GHOST NIGHT MARKET — ONE STALL, SEVEN NIGHTS, ONE DAWN', 48, 292, 16, PALETTE.jade, 'left');
  // MENU panel (48,312,384,228)
  panelChrome(ctx, 48, 312, 384, 228, PALETTE.amber, 'MENU');
  MENU_ITEMS.forEach((item, i) => {
    const r = menuItemRect(i);
    const selected = state.menuSel === i;
    const disabled = item.label === 'CONTINUE' && !state.runActive;
    if (selected) {
      ctx.fillStyle = PALETTE.vermillion;
      ctx.fillRect(r.x, r.y - 15, r.w, r.h);
      ctx.strokeStyle = PALETTE.cream;
      ctx.lineWidth = 2;
      ctx.strokeRect(r.x, r.y - 15, r.w, r.h);
    }
    labelText(ctx, item.label, r.x + 12, r.y, 18, disabled ? 'rgba(255,243,224,0.62)' : PALETTE.cream, 'left');
    labelText(ctx, `[${item.key}]`, r.x + r.w - 12, r.y, 18, selected ? PALETTE.cream : PALETTE.amber, 'right');
  });
  // RECENT RUNS (456,312,520,228)
  panelChrome(ctx, 456, 312, 520, 228, PALETTE.jade, 'RECENT RUNS');
  if (!state.recentRuns.length) {
    labelText(ctx, 'NO RUNS YET — press NEW RUN', 716, 400, 20, PALETTE.cream, 'center');
    labelText(ctx, 'Your finished runs will be listed here.', 716, 432, 16, PALETTE.amber, 'center');
  }
  state.recentRuns.forEach((run, i) => {
    const y = 368 + i * 58;
    labelText(ctx, `RUN ${i + 1}`, 476, y, 18, PALETTE.cream, 'left');
    barMeter(ctx, 476, y + 6, 280, 10, run.pct / 100, run.result === 'DAWN!' ? PALETTE.jade : PALETTE.amber);
    labelText(ctx, `${run.pct}%`, 766, y + 16, 18, PALETTE.amber, 'left');
    labelText(ctx, `SCORE ${formatScore(run.score)} · ${run.time}`, 476, y + 34, 15, PALETTE.amber, 'left');
    const badge = run.result;
    const bw = badge === 'DAWN!' ? 92 : 128;
    ctx.fillStyle = badge === 'DAWN!' ? PALETTE.jade : PALETTE.vermillion;
    ctx.fillRect(956 - bw, y - 14, bw, 24);
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 2;
    ctx.strokeRect(956 - bw, y - 14, bw, 24);
    labelText(ctx, badge, 956 - bw / 2, y + 4, 16, badge === 'DAWN!' ? '#08231C' : PALETTE.cream, 'center');
  });
  // stat row: 8 boxes (48,540,928,72), hint bar clear below at y628.
  // Number and label both sit inside the box with room to spare.
  const stats = [['7', 'NIGHTS'], ['4', 'NOODLES'], ['9', 'SPIRITS'], ['18', 'RECIPES'], ['3', 'BOSSES'], ['32', 'CALLS'], ['27', 'MEDALS'], ['5', 'TASKS']];
  stats.forEach(([num, tag], i) => {
    const x = 48 + i * 117;
    panelChrome(ctx, x, 540, 109, 72, PALETTE.amber);
    outlinedText(ctx, num, x + 54, 582, 32, PALETTE.amber, 'center');
    labelText(ctx, tag, x + 54, 602, 15, PALETTE.cream, 'center');
  });
  // Hint shrinks to fit its slot (48..788) so it never reaches BEST,
  // whatever font metrics are active.
  const hint = 'WASD move · CLICK throw · CLICK AGAIN whip · HOLD+RELEASE sling · 1-4 noodle · SPACE splash · SHIFT dash';
  let hintSize = 15;
  ctx.font = `700 ${hintSize}px Baloo2, sans-serif`;
  while (ctx.measureText(hint).width > 740 && hintSize > 11) {
    hintSize -= 1;
    ctx.font = `700 ${hintSize}px Baloo2, sans-serif`;
  }
  labelText(ctx, hint, 48, 628, hintSize, 'rgba(255,243,224,0.9)', 'left');
  labelText(ctx, `BEST ${formatScore(state.bestScore)}`, 908, 628, 15, PALETTE.amber, 'right');
  labelText(ctx, 'v1.0', 976, 628, 15, PALETTE.cream, 'right');
}

export function drawInfo(ctx, W, H, state) {
  ctx.fillStyle = 'rgba(2,4,16,0.88)';
  ctx.fillRect(0, 0, W, H);
  const info = state.info || { title: 'INFO', lines: [] };
  panelChrome(ctx, 162, 110, 700, 420, PALETTE.jade, info.title);
  info.lines.forEach((line, i) => {
    labelText(ctx, line, 192, 190 + i * 34, 19, PALETTE.cream, 'left');
  });
  outlinedText(ctx, 'ENTER / ESC — BACK', W / 2, 500, 24, PALETTE.amber, 'center');
}

export function drawHowTo(ctx, W, H) {
  ctx.fillStyle = 'rgba(18,18,42,0.94)';
  ctx.fillRect(0, 0, W, H);
  outlinedText(ctx, 'HOW TO SLURP', W / 2, 84, 48, PALETTE.lanternHot, 'center', 6);
  const rows = [
    ['WASD', 'Move the chef around the market'],
    ['CLICK', 'Throw the living noodle — it snags the first ghost it touches'],
    ['CLICK AGAIN', 'WHIP the caught ghost through the crowd'],
    ['HOLD + RELEASE', 'SLING the ghost like a pinball — chain KOs for SPIRIT PINBALL'],
    ['RIGHT-CLICK', 'REEL a heavy ghost toward you (risky, rewarding)'],
    ['1 – 4', 'Swap noodle: Udon · Somen · Ramen · Cellophane (see GUIDE)'],
    ['SPACE', 'BROTH SPLASH — golden ring that slows and scalds'],
    ['SHIFT', 'Steam dash — brief invulnerability'],
    ['ESC', 'Pause menu (progress is kept)'],
  ];
  rows.forEach(([k, v], i) => {
    const y = 134 + i * 40;
    ctx.fillStyle = 'rgba(255,158,74,0.16)';
    ctx.beginPath();
    ctx.roundRect(150, y - 25, 724, 34, 8);
    ctx.fill();
    labelText(ctx, k, 170, y, 18, PALETTE.lanternHot, 'left');
    labelText(ctx, v, 360, y, 17, PALETTE.cream, 'left');
  });
  labelText(ctx, 'Survive 7 nights. Draft a recipe after each night. Bosses on nights 3, 5 and 7.', W / 2, 520, 19, PALETTE.spirit, 'center');
  labelText(ctx, 'If a ghost touches you, a lantern goes out. Lose all three and the stall closes.', W / 2, 548, 17, PALETTE.cream, 'center');
  outlinedText(ctx, 'ENTER — back to title', W / 2, 604, 20, PALETTE.lanternHot, 'center', 4);
}

// GUIDE: the noodle/spirit counter chart. Every spirit is weak to exactly
// one noodle — the badge above a spirit shows that noodle's key number.
export function drawGuide(ctx, W, H) {
  ctx.fillStyle = 'rgba(2,4,16,0.94)';
  ctx.fillRect(0, 0, W, H);
  outlinedText(ctx, 'GUIDE — NOODLES & SPIRITS', W / 2, 62, 40, PALETTE.lanternHot, 'center', 6);
  // left: the four noodles
  panelChrome(ctx, 32, 86, 452, 240, PALETTE.amber, 'THE FOUR NOODLES (KEYS 1–4)');
  NOODLE_DEFS.forEach((n, i) => {
    const y = 146 + i * 44;
    ctx.fillStyle = n.glow;
    ctx.beginPath(); ctx.arc(62, y - 6, 11, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#000000'; ctx.lineWidth = 2.5; ctx.stroke();
    labelText(ctx, n.key, 62, y, 15, '#14142B', 'center');
    labelText(ctx, `${n.name} — ${n.tag}`, 86, y - 4, 17, PALETTE.cream, 'left');
    labelText(ctx, n.desc, 86, y + 15, 14, PALETTE.amber, 'left');
  });
  labelText(ctx, 'Wrong noodle = whip damage −1 (RESIST). Slings always hit.', 52, 314, 14, PALETTE.jade, 'left');
  // right: the nine spirits and their counters
  panelChrome(ctx, 504, 86, 488, 240, PALETTE.jade, 'THE NINE SPIRITS — COUNTER NOODLE');
  Object.values(SPIRIT_TYPES).forEach((s, i) => {
    const col = i % 3, row = Math.floor(i / 3);
    const x = 524 + col * 156, y = 138 + row * 64;
    const counter = noodleById(s.weakTo);
    labelText(ctx, s.name.toUpperCase(), x, y, 14, PALETTE.cream, 'left');
    labelText(ctx, `HP ${s.hp} · ${s.score} PTS`, x, y + 17, 12, PALETTE.amber, 'left');
    ctx.fillStyle = counter.glow;
    ctx.beginPath(); ctx.arc(x + 8, y + 30, 8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#000000'; ctx.lineWidth = 2; ctx.stroke();
    labelText(ctx, counter.key, x + 8, y + 34, 12, '#14142B', 'center');
    labelText(ctx, counter.name, x + 22, y + 34, 13, counter.glow, 'left');
  });
  // bottom: how counters play
  panelChrome(ctx, 32, 342, 960, 210, PALETTE.amber, 'HOW COUNTERS PLAY');
  const lines = [
    '• The badge above a spirit shows its counter noodle key — switch with 1–4 before you whip.',
    '• UDON (1): slow and short, but DMG 3 and a huge knockback. The only whip that cracks the Bun Brute.',
    '• SOMEN (2): the longest, fastest throw. Fast spirits (Serpent, Soda) are hard to catch without it.',
    '• RAMEN (3): wide catch, holds TWO spirits. The only grip the slippery Soda Spirit cannot slide off.',
    '• CELLOPHANE (4): every snag and whip arcs lightning to nearby spirits — made for crowds and Wisps.',
    '• Broth splash (SPACE) and pinball slings damage everything — your fallback when the counter is out of reach.',
  ];
  lines.forEach((line, i) => {
    labelText(ctx, line, 52, 392 + i * 26, 15, PALETTE.cream, 'left');
  });
  outlinedText(ctx, 'ENTER — back to title', W / 2, 604, 20, PALETTE.lanternHot, 'center', 4);
}

export function drawPause(ctx, W, H, state) {
  ctx.fillStyle = 'rgba(2,4,16,0.72)';
  ctx.fillRect(0, 0, W, H);
  outlinedText(ctx, 'PAUSED', W / 2, 240, 64, PALETTE.cream, 'center', 8);
  labelText(ctx, `NIGHT ${state.night} · ${nightDef(state.night).name} — your run is safe`, W / 2, 282, 20, PALETTE.spirit, 'center');
  labelText(ctx, '[ESC] / [ENTER] — resume', W / 2, 340, 22, PALETTE.amber, 'center');
  labelText(ctx, '[Q] — quit to title (CONTINUE resumes this run)', W / 2, 378, 22, PALETTE.amber, 'center');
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
  ctx.fillStyle = 'rgba(2,4,16,0.85)';
  ctx.fillRect(0, 0, W, H);
  outlinedText(ctx, 'THE STALL CLOSES', W / 2, 100, 72, PALETTE.vermillion, 'center');
  labelText(ctx, `GAME OVER · NIGHT ${state.night} · ${nightDef(state.night).name}`, W / 2, 136, 20, PALETTE.cream, 'center');
  labelText(ctx, 'FINAL SCORE', W / 2, 176, 22, PALETTE.amber, 'center');
  outlinedText(ctx, formatScore(state.score), W / 2, 262, 88, PALETTE.amber, 'center');
  if (state.score >= state.bestScore && state.score > 0) {
    ctx.fillStyle = PALETTE.vermillion;
    ctx.fillRect(W / 2 - 92, 288, 184, 30);
    ctx.strokeStyle = PALETTE.cream;
    ctx.lineWidth = 2;
    ctx.strokeRect(W / 2 - 92, 288, 184, 30);
    labelText(ctx, '★ NEW RECORD!', W / 2, 310, 19, PALETTE.cream, 'center');
  }
  // NIGHTS SURVIVED strip — the 7-night map folded into the game-over screen
  const total = NIGHTS.length;
  const pct = Math.round(((state.night - 1) / total) * 100 + 14);
  const px = W / 2 - 380, py = 336, pw = 760, ph = 78;
  panelChrome(ctx, px, py, pw, ph, PALETTE.amber, 'NIGHTS SURVIVED');
  const cellW = 72, gap = 8, cellsW = total * cellW + (total - 1) * gap;
  const cx0 = px + (pw - cellsW - 150) / 2;
  for (let i = 0; i < total; i++) {
    const cx = cx0 + i * (cellW + gap), cy = py + 34;
    const cleared = i < state.night - 1, failed = i === state.night - 1;
    ctx.fillStyle = cleared ? 'rgba(87,230,196,0.18)' : failed ? 'rgba(230,57,70,0.25)' : 'rgba(255,243,224,0.06)';
    ctx.fillRect(cx, cy, cellW, 34);
    ctx.strokeStyle = cleared ? PALETTE.jade : failed ? PALETTE.vermillion : 'rgba(255,243,224,0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(cx, cy, cellW, 34);
    labelText(ctx, `${cleared ? '✓' : failed ? '✕' : '░'} N${i + 1}`, cx + cellW / 2, cy + 23, 17,
      cleared ? PALETTE.jade : failed ? PALETTE.vermillion : PALETTE.cream, 'center');
  }
  outlinedText(ctx, `${state.night}/${total} · ${pct}%`, px + pw - 75, py + 60, 24, PALETTE.amber, 'center');
  const mm = String(Math.floor(state.runTime / 60)).padStart(2, '0');
  const ss = String(Math.floor(state.runTime % 60)).padStart(2, '0');
  const stats = [
    ['BEST CHAIN', String(state.bestChain)],
    ['SLURPED', formatScore(state.spiritsSlurped)],
    ['RECIPES', `${state.ownedRecipes.length}/${RECIPES.length}`],
    ['TIME', `${mm}:${ss}`],
  ];
  stats.forEach(([k, v], i) => {
    const x = W / 2 - 380 + i * 194, y = 430;
    panelChrome(ctx, x, y, 182, 72, PALETTE.amber);
    labelText(ctx, k, x + 91, y + 26, 15, PALETTE.amber, 'center');
    outlinedText(ctx, v, x + 91, y + 60, 30, PALETTE.cream, 'center');
  });
  if (Math.floor(time * 1.6) % 2 === 0) {
    outlinedText(ctx, 'PRESS ENTER TO RESTART', W / 2, 552, 24, PALETTE.jade, 'center');
  }
  labelText(ctx, '[R] Retry night · [Esc] Title', W / 2, 588, 16, PALETTE.cream, 'center');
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
  outlinedText(ctx, formatScore(state.score), W / 2, 332, 64, PALETTE.cream, 'center');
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
