// ui/map.js — the night-market map: danger gradient, seven zone cards,
// run stats and the night timeline. Opened with M or from the title menu.

import { PALETTE } from '../engine/palette.js';
import { outlinedText, labelText, panelChrome, formatScore } from '../engine/text.js';
import { NIGHTS } from '../content/nights.js';

export function drawMap(ctx, W, H, state, time) {
  ctx.fillStyle = 'rgba(2,4,16,0.85)';
  ctx.fillRect(0, 0, W, H);
  outlinedText(ctx, 'NIGHT MARKET MAP', W / 2, 58, 36, PALETTE.amber, 'center');
  labelText(ctx, 'Seven streets of the Hungry Ghost festival — clear them all before dawn', W / 2, 84, 18, PALETTE.cream, 'center');

  // danger gradient bar (32,108,960,40): jade → amber → vermillion
  const g = ctx.createLinearGradient(32, 0, 992, 0);
  g.addColorStop(0, PALETTE.jade);
  g.addColorStop(0.5, PALETTE.amber);
  g.addColorStop(1, PALETTE.vermillion);
  ctx.fillStyle = g;
  ctx.fillRect(32, 108, 960, 40);
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 3;
  ctx.strokeRect(32, 108, 960, 40);
  // before a run starts the marker sits at zero — hunger only grows
  // with real run progress (nights cleared + time into this night)
  const hunger = state.mapHunger ?? (state.runActive
    ? Math.min(100, Math.round((((state.night - 1) * 180 + state.nightTime) / (7 * 180)) * 100))
    : 0);
  const mx = 32 + (hunger / 100) * 960;
  ctx.fillStyle = PALETTE.cream;
  ctx.beginPath();
  ctx.moveTo(mx, 148);
  ctx.lineTo(mx - 9, 164);
  ctx.lineTo(mx + 9, 164);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 2;
  ctx.stroke();
  const clock = state.mapClock ?? `${String(Math.floor(state.nightTime / 60)).padStart(2, '0')}:${String(Math.floor(state.nightTime % 60)).padStart(2, '0')}`;
  // the label sits beside the marker triangle, never under it — centred
  // text put the triangle's tip through the clock digits
  const hereText = `YOU ARE HERE — ${clock} · HUNGER ${hunger}%`;
  if (mx < W / 2) labelText(ctx, hereText, mx + 16, 168, 17, PALETTE.cream, 'left');
  else labelText(ctx, hereText, mx - 16, 168, 17, PALETTE.cream, 'right');

  // 7 zone cards y176–288, w132
  NIGHTS.forEach((nd, i) => {
    const x = 32 + i * 138;
    const cleared = nd.n <= state.nightsSurvived;
    const current = nd.n === state.night;
    // boss rush jumps straight to the night-3 boss — nights before it
    // were bypassed, not locked behind the current one
    const skipped = state.mode === 'bossrush' && nd.n < state.night && !cleared;
    const accent = current ? PALETTE.amber : cleared || skipped ? PALETTE.jade : 'rgba(255,243,224,0.4)';
    panelChrome(ctx, x, 176, 132, 112, accent);
    labelText(ctx, `NIGHT ${nd.n}`, x + 66, 202, 14, accent, 'center');
    // zone name, two lines max at 22px Bebas
    const words = nd.name.split(' ');
    const lines = words.length > 2 ? [words.slice(0, 2).join(' '), words.slice(2).join(' ')] : [nd.name];
    lines.forEach((ln, li) => outlinedText(ctx, ln, x + 66, 228 + li * 22, 22, PALETTE.cream, 'center'));
    labelText(ctx, nd.resource, x + 66, 262, 13, PALETTE.jade, 'center');
    const badge = cleared && nd.boss ? 'BOSS ✓' : cleared ? 'CLEARED' : skipped ? 'SKIPPED' : current ? (nd.n === 7 ? 'FINAL BOSS' : 'CURRENT') : 'LOCKED';
    ctx.fillStyle = badge === 'CLEARED' || badge === 'BOSS ✓' ? PALETTE.jade : badge === 'SKIPPED' ? 'rgba(87,230,196,0.45)' : badge === 'CURRENT' ? PALETTE.amber : badge === 'FINAL BOSS' ? PALETTE.vermillion : 'rgba(255,243,224,0.25)';
    ctx.fillRect(x + 16, 266, 100, 16);
    labelText(ctx, badge, x + 66, 279, 12, badge === 'LOCKED' ? PALETTE.cream : '#14142B', 'center');
  });

  // 6 stat boxes y316–388
  const last = state.recentRuns[0];
  const stats = [
    ['SCORE', formatScore(state.score)],
    ['TIPS', formatScore(state.tips)],
    ['RECIPES', `${state.ownedRecipes.length}/18`],
    ['BEST CHAIN', String(state.bestChain)],
    ['SPIRITS SLURPED', String(state.spiritsSlurped)],
    ['LAST RUN', last ? `${last.result} ${formatScore(last.score)}` : '—'],
  ];
  stats.forEach(([k, v], i) => {
    const x = 32 + i * 162;
    panelChrome(ctx, x, 316, 152, 72, PALETTE.jade);
    labelText(ctx, k, x + 76, 342, 16, PALETTE.jade, 'center');
    outlinedText(ctx, v, x + 76, 372, v.length > 9 ? 19 : 24, PALETTE.cream, 'center');
  });

  // timeline y412–500: seven nodes, dawn at the end (its own spot, clear
  // of the N7 node and its BOSS label)
  panelChrome(ctx, 32, 412, 960, 88, PALETTE.amber, 'NIGHT TIMELINE');
  ctx.strokeStyle = 'rgba(255,243,224,0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(72, 466);
  ctx.lineTo(944, 466);
  ctx.stroke();
  NIGHTS.forEach((nd, i) => {
    const x = 72 + i * 136;
    const done = nd.n <= state.nightsSurvived;
    const skipped = state.mode === 'bossrush' && nd.n < state.night && !done;
    const cur = nd.n === state.night && !done;
    ctx.fillStyle = done ? PALETTE.jade : skipped ? 'rgba(87,230,196,0.45)' : cur ? PALETTE.amber : '#2A2A55';
    ctx.beginPath();
    ctx.arc(x, 466, cur ? 13 : 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    labelText(ctx, `N${nd.n}`, x, 492, 14, PALETTE.cream, 'center');
    if (nd.boss) labelText(ctx, 'BOSS', x, 454, 12, PALETTE.vermillion, 'center');
  });
  // dawn sun at the line's end, label below the line like the N labels
  ctx.fillStyle = PALETTE.amber;
  ctx.beginPath();
  ctx.arc(944, 466, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  labelText(ctx, 'DAWN', 944, 492, 14, PALETTE.amber, 'center');

  labelText(ctx, 'M / ESC — back · ENTER — start run', W / 2, 556, 17, 'rgba(255,243,224,0.9)', 'center');
}
