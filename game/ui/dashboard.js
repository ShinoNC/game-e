// ui/dashboard.js — the Screenshot Director dashboard HUD: four live
// panels (VITALS / OBJECTIVES / SYSTEM / THREATS), a drama chip for the
// latest chain milestone, a warning pill, supplies and a controls bar.
// On by default in gameplay; TAB toggles it.

import { PALETTE } from '../engine/palette.js';
import { outlinedText, labelText, formatScore, panelChrome, barMeter } from '../engine/text.js';
import { drawLanternLife } from './hud.js';
import { NOODLE_DEFS } from '../content/noodles-def.js';
import { nightDef } from '../content/nights.js';

const COMPASS = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];

function compass(dx, dy) {
  const a = Math.atan2(dy, dx);
  return COMPASS[Math.round(((a + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 4)) % 8];
}

function nearest(spirits, chef, type) {
  let best = null, bd = 1e9;
  for (const s of spirits) {
    if (s.type !== type || s.hp <= 0) continue;
    const d = Math.hypot(s.x - chef.x, s.y - chef.y);
    if (d < bd) { bd = d; best = s; }
  }
  return best ? { s: best, m: Math.max(1, Math.round(bd / 22)), dir: compass(best.x - chef.x, best.y - chef.y) } : null;
}

function row(ctx, x, y, label, value, frac, color) {
  labelText(ctx, label, x, y, 15, PALETTE.cream, 'left');
  labelText(ctx, value, x + 212, y, 15, color, 'right');
  if (frac !== null) barMeter(ctx, x, y + 4, 212, 6, frac, color);
}

export function drawDashboard(ctx, view, time) {
  const { state, scoring, broth, noodleIdx, boss, waveSpawned, waveTotal, spirits, player, noodle, W } = view;
  const nd = nightDef(state.night);

  // top strip: night · dawn countdown · score · lantern lives corner
  ctx.fillStyle = 'rgba(8,6,18,0.92)';
  ctx.fillRect(0, 0, W, 44);
  ctx.fillStyle = PALETTE.amber;
  ctx.fillRect(0, 44, W, 2);
  outlinedText(ctx, `NIGHT ${state.night}/7 · ${nd.name}`, 16, 34, 26, PALETTE.cream, 'left');
  labelText(ctx, `DAWN IN ${state.dawnIn()}`, 380, 30, 18, PALETTE.jade, 'left');
  ctx.font = '26px BebasNeue, sans-serif';
  const scoreText = formatScore(state.score);
  const scoreW = ctx.measureText(scoreText).width;
  outlinedText(ctx, scoreText, 680, 36, 26, PALETTE.cream, 'center');
  labelText(ctx, 'SCORE', 680 - scoreW / 2 - 10, 34, 16, PALETTE.amber, 'right');
  labelText(ctx, `LIVES ×${state.lives}`, 900, 31, 16, PALETTE.cream, 'right');
  for (let i = 0; i < Math.min(4, Math.max(3, state.lives)); i++) drawLanternLife(ctx, 912 + i * 36, 22, i < state.lives);

  const alive = spirits.filter((s) => s.hp > 0);
  const stamina = player.dashCd > 0 ? Math.max(0, 1 - player.dashCd / 1.1) : 1;
  const lasso = noodle.mode === 'idle' ? 1 : noodle.mode === 'flying' ? 0.6 : 0.92;
  const served = state.spiritsSlurped;
  const hearts = Math.max(0, Math.min(1, ((state.lives - 1) * 100 + player.hp) / 300));
  const goals = [state.nightsSurvived >= 1, state.bestChain >= 10, (state.bossesBeaten || 0) >= 1, state.night >= 7].filter(Boolean).length;
  const chili = nearest(alive, player, 'chili');
  const brute = nearest(alive, player, 'brute');
  const anger = Math.min(100, scoring.chain * 8 + alive.length * 4 + (boss ? 25 : 0));

  // Four 236px panels with 16px gutters: 16 + 4*236 + 3*16 = 1008,
  // leaving a 16px margin on both sides of the 1024 frame.
  const panels = [
    { x: 16, title: 'VITALS', accent: PALETTE.jade, rows: [
      ['HEARTS', `${Math.round(hearts * 100)}%`, hearts, PALETTE.vermillion],
      ['BROTH', `${Math.round(broth.value)}%`, broth.value / 100, PALETTE.broth],
      ['STAMINA', `${Math.round(stamina * 100)}%`, stamina, PALETTE.jade],
      ['LASSO', `${Math.round(lasso * 100)}%`, lasso, PALETTE.amber],
    ] },
    { x: 268, title: 'OBJECTIVES', accent: PALETTE.amber, rows: [
      ['GOALS', `${goals}/4`, null, PALETTE.amber],
      ['SERVED', `${served}/${waveTotal}${waveTotal && served >= waveTotal ? ' ✓' : ''}`, waveTotal ? served / waveTotal : 0, PALETTE.amber],
      ['STALLS', `${state.lives}/3`, null, PALETTE.amber],
      ['CHAIN', `×${scoring.chain}`, null, PALETTE.jade],
    ] },
    { x: 520, title: 'SYSTEM', accent: PALETTE.jade, rows: [
      ['MULT', `×${scoring.multiplier}`, null, PALETTE.vermillion],
      ['FEVER', `${Math.round(scoring.feverFrac * 100)}%`, scoring.feverFrac, PALETTE.feverRed],
      ['TIPS', formatScore(state.tips), null, PALETTE.amber],
      ['RECIPES', `${state.ownedRecipes.length}/18`, null, PALETTE.amber],
    ] },
    { x: 772, title: 'THREATS', accent: PALETTE.vermillion, rows: [
      ['SPIRITS', String(alive.length), null, PALETTE.cream],
      ['CHILI', chili ? `${chili.m}m ${chili.dir}` : '—', null, PALETTE.feverRed],
      ['BRUTE', brute ? `${brute.m}m ${brute.dir}` : '—', null, PALETTE.feverRed],
      ['ANGER', `${anger}%`, anger / 100, PALETTE.vermillion],
    ] },
  ];
  for (const p of panels) {
    panelChrome(ctx, p.x, 48, 236, 80, p.accent, p.title);
    // 2×2 grid: label + value on one line, thin meter under the value.
    // Panel is 80 tall (48..128) so row-2 meters (117..121) stay inside
    // the chrome inset (bottom edge 123) with margin.
    p.rows.forEach(([label, value, frac, color], i) => {
      const col = i % 2, rowI = Math.floor(i / 2);
      const rx = p.x + 12 + col * 110, ry = 98 + rowI * 16;
      labelText(ctx, label, rx, ry, 13, 'rgba(255,243,224,0.75)', 'left');
      labelText(ctx, value, rx + 102, ry, 15, color, 'right');
      if (frac !== null) barMeter(ctx, rx + 58, ry + 4, 44, 4, frac, color);
    });
  }

  // drama chip: latest chain milestone (y134–174)
  if (scoring.lastMilestone) {
    const text = `${scoring.lastMilestone} ×${scoring.lastMilestoneAt}!`;
    ctx.font = '44px BebasNeue, sans-serif';
    const tw = ctx.measureText(text).width + 44;
    const cx = (W - tw) / 2;
    panelChrome(ctx, cx, 134, tw, 40, PALETTE.amber);
    outlinedText(ctx, text, W / 2, 168, 44, PALETTE.amber, 'center');
  }

  // warning pill (y178–202)
  const warn = boss && boss.alive ? `⚠ ${boss.def.name} — ${boss.phaseDef.name}`
    : chili && chili.m <= 12 ? '⚠ CHILI DEMON INBOUND'
    : alive.length >= 7 ? '⚠ THE MARKET IS SWARMING' : null;
  if (warn) {
    ctx.font = '700 24px Baloo2, sans-serif';
    const tw = ctx.measureText(warn).width + 36;
    const cx = (W - tw) / 2;
    ctx.fillStyle = PALETTE.vermillion;
    ctx.beginPath();
    ctx.roundRect(cx, 178, tw, 24, 12);
    ctx.fill();
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 2;
    ctx.stroke();
    labelText(ctx, warn, W / 2, 198, 20, PALETTE.cream, 'center');
  }

  // boss bar: thin segmented strip under the warning pill
  if (boss && boss.alive) {
    const bx = 232, bw = 560, by = 206;
    panelChrome(ctx, bx, by, bw, 28, PALETTE.vermillion);
    labelText(ctx, `BOSS — ${boss.def.name}`, bx + 12, by + 20, 16, PALETTE.cream, 'left');
    const segX = bx + 252, segW = 176;
    for (let i = 0; i < 3; i++) {
      const segFrac = Math.max(0, Math.min(1, boss.hpFrac * 3 - i));
      ctx.fillStyle = 'rgba(255,243,224,0.14)';
      ctx.fillRect(segX + i * (segW / 3) + 1, by + 8, segW / 3 - 2, 12);
      ctx.fillStyle = ['#E63946', '#FF9E4A', '#FFD166'][i];
      ctx.fillRect(segX + i * (segW / 3) + 1, by + 8, (segW / 3 - 2) * segFrac, 12);
    }
    labelText(ctx, `PHASE ${boss.phase + 1}`, bx + bw - 12, by + 20, 16, PALETTE.amber, 'right');
  }

  // SUPPLIES (16,460,992,72) + noodle slots with each noodle's short tag
  panelChrome(ctx, 16, 460, 992, 72, PALETTE.amber, 'SUPPLIES');
  NOODLE_DEFS.forEach((n, i) => {
    const x = 28 + i * 150, y = 490;
    const active = i === noodleIdx;
    ctx.fillStyle = active ? PALETTE.amber : 'rgba(255,243,224,0.08)';
    ctx.fillRect(x, y, 140, 36);
    ctx.strokeStyle = active ? PALETTE.cream : '#000000';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, 140, 36);
    labelText(ctx, `${i + 1} ${n.name}`, x + 70, y + 17, 16, active ? '#14142B' : PALETTE.cream, 'center');
    labelText(ctx, n.tag, x + 70, y + 31, 11, active ? '#14142B' : n.glow, 'center');
  });
  labelText(ctx, 'BROTH', 656, 504, 16, PALETTE.cream, 'left');
  barMeter(ctx, 720, 492, 180, 12, broth.value / 100, PALETTE.broth);
  labelText(ctx, 'FEVER', 656, 524, 16, PALETTE.cream, 'left');
  barMeter(ctx, 720, 512, 180, 12, scoring.feverFrac, PALETTE.feverRed);
  labelText(ctx, `TIPS ${formatScore(state.tips)}`, 992, 504, 16, PALETTE.amber, 'right');
  labelText(ctx, `RECIPES ${state.ownedRecipes.length}/18`, 992, 524, 16, PALETTE.cream, 'right');

  // controls bar (0,552,1024,80)
  ctx.fillStyle = 'rgba(8,6,18,0.95)';
  ctx.fillRect(0, 552, W, 88);
  ctx.fillStyle = PALETTE.amber;
  ctx.fillRect(0, 552, W, 2);
  const keys = [
    ['WASD', 'MOVE'], ['CLICK', 'THROW'], ['CLICK AGAIN', 'WHIP'], ['HOLD+REL', 'SLING'],
    ['R-CLICK', 'REEL'], ['1–4', 'NOODLE'], ['SPACE', 'SPLASH'], ['SHIFT', 'DASH'],
  ];
  keys.forEach(([k, v], i) => {
    const x = 24 + i * 124;
    ctx.fillStyle = 'rgba(255,243,224,0.1)';
    ctx.fillRect(x, 566, 108, 26);
    ctx.strokeStyle = PALETTE.amber;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, 566, 108, 26);
    labelText(ctx, k, x + 54, 585, 16, PALETTE.cream, 'center');
    labelText(ctx, v, x + 54, 612, 16, PALETTE.jade, 'center');
  });
  labelText(ctx, 'TAB — dashboard · M — map · ESC — pause', W / 2, 628, 16, 'rgba(255,243,224,0.7)', 'center');
}
