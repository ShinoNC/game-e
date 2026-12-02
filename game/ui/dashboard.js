// ui/dashboard.js — the Screenshot Director dashboard HUD: four live
// panels (VITALS / OBJECTIVES / SYSTEM / THREATS), a drama chip for the
// latest chain milestone, a warning pill, supplies and a controls bar.
// On by default in gameplay; TAB toggles it.

import { PALETTE } from '../engine/palette.js';
import { outlinedText, labelText, formatScore, panelChrome, barMeter } from '../engine/text.js';
import { drawLanternLife } from './hud.js';
import { NOODLE_DEFS } from '../content/noodles-def.js';
import { nightDef } from '../content/nights.js';
import { recipeById, setProgress } from '../content/recipes.js';
import { drawIcon } from './cards.js';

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
  // dawn countdown carries the wordmark so every shot is branded
  const dawnText = `DAWN IN ${state.dawnIn()}`;
  labelText(ctx, dawnText, 330, 30, 18, PALETTE.jade, 'left');
  ctx.font = '700 18px Baloo2, sans-serif';
  labelText(ctx, ' · MIDNIGHT SLURP', 330 + ctx.measureText(dawnText).width, 30, 16, PALETTE.cream, 'left');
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
  const served = state.servedThisNight;
  const serveTarget = state.serveTarget;
  const hearts = Math.max(0, Math.min(1, ((state.lives - 1) * 100 + player.hp) / 300));
  const goals = [state.nightsSurvived >= 1, state.bestChain >= 10, (state.bossesBeaten || 0) >= 1, state.night >= 7, !state.hitThisNight].filter(Boolean).length;
  // closest unfinished recipe set — the draft depth SYSTEM now reports
  // instead of repeating THE TIN / COOKBOOK numbers from the bottom band
  const nextSet = setProgress(state.ownedRecipes).filter((s) => !s.complete)
    .sort((a, b) => b.have - a.have)[0];
  const chili = nearest(alive, player, 'chili');
  const brute = nearest(alive, player, 'brute');
  const anger = Math.min(100, scoring.chain * 8 + alive.length * 4 + (boss ? 25 : 0));

  // Four 236px panels with 16px gutters: 16 + 4*236 + 3*16 = 1008,
  // leaving a 16px margin on both sides of the 1024 frame.
  const panels = [
    { x: 16, title: 'VITALS', accent: PALETTE.jade, rows: [
      ['HEARTS', `${Math.round(hearts * 100)}%`, hearts, PALETTE.vermillion],
      ['BROTH', `${Math.round(broth.frac * 100)}%`, broth.frac, PALETTE.broth],
      ['STAMINA', `${Math.round(stamina * 100)}%`, stamina, PALETTE.jade],
      ['LASSO', `${Math.round(lasso * 100)}%`, lasso, PALETTE.amber],
    ] },
    { x: 268, title: 'OBJECTIVES', accent: PALETTE.amber, rows: [
      ['GOALS', `${goals}/5`, null, PALETTE.amber],
      ['CHAIN', `${state.bestChain >= 10 ? '✓ ' : ''}×${scoring.chain}`, null, PALETTE.jade],
      // SERVED sits in the bottom row so an over-target "+N BONUS" line
      // fits under the value; the value itself never exceeds the target
      ['SERVED', serveTarget > 0 ? `${Math.min(served, serveTarget)}/${serveTarget}${served >= serveTarget ? ' ✓' : ''}` : `${served}`, serveTarget > 0 ? served / serveTarget : 0, PALETTE.amber],
      ['STALLS', `${state.lives}/3`, null, PALETTE.amber],
    ] },
    { x: 520, title: 'SYSTEM', accent: PALETTE.jade, rows: [
      ['MULT', `×${scoring.multiplier}`, null, PALETTE.vermillion],
      ['FEVER', `${Math.round(scoring.feverFrac * 100)}%`, scoring.feverFrac, PALETTE.feverRed],
      ['REROLL [X]', String(state.rerollsLeft), null, PALETTE.amber],
      ['NEXT SET', nextSet ? `${nextSet.have}/3` : '★ SET', null, PALETTE.amber],
    ] },
    { x: 772, title: 'THREATS', accent: PALETTE.vermillion, rows: [
      ['SPIRITS', String(alive.length), null, PALETTE.cream],
      ['CHILI', chili ? `${chili.m}m ${chili.dir}` : '—', null, PALETTE.feverRed],
      ['BRUTE', brute ? `${brute.m}m ${brute.dir}` : '—', null, PALETTE.feverRed],
      ['ANGER', `${anger}%`, anger / 100, PALETTE.vermillion],
    ] },
  ];
  for (const p of panels) {
    panelChrome(ctx, p.x, 48, 236, 92, p.accent, p.title);
    // 2×2 grid: label + value on one line, thin meter under the value.
    // Rows sit 20px apart (text at 100/120, meters at 104..108 and
    // 124..128) so a meter never crosses the next row's glyphs — the
    // panel is 92 tall (48..140), inset bottom edge at 135.
    p.rows.forEach(([label, value, frac, color], i) => {
      const col = i % 2, rowI = Math.floor(i / 2);
      const rx = p.x + 12 + col * 110, ry = 100 + rowI * 20;
      labelText(ctx, label, rx, ry, 13, 'rgba(255,243,224,0.75)', 'left');
      labelText(ctx, value, rx + 102, ry, 15, color, 'right');
      const servedBonus = label === 'SERVED' && serveTarget > 0 && served > serveTarget;
      if (servedBonus) {
        // over-target serves read as a bonus under the value, not as a
        // broken fraction; the progress meter is full, so it gives way
        labelText(ctx, `+${served - serveTarget} BONUS`, rx + 102, ry + 12, 10, PALETTE.amber, 'right');
      } else if (frac !== null) {
        barMeter(ctx, rx + 58, ry + 4, 44, 4, frac, color);
      }
    });
  }

  // event banner (y144–184, below the 92px panels): a live boss owns
  // the banner with its phase name; otherwise the latest chain milestone
  const bossLive = boss && boss.alive;
  const banner = bossLive ? `${boss.def.name} · ${boss.phaseDef.name}`
    : scoring.lastMilestone ? `${scoring.lastMilestone} ×${scoring.lastMilestoneAt}!` : null;
  if (banner) {
    ctx.font = '44px BebasNeue, sans-serif';
    const tw = ctx.measureText(banner).width + 44;
    const cx = (W - tw) / 2;
    panelChrome(ctx, cx, 144, tw, 40, bossLive ? PALETTE.vermillion : PALETTE.amber);
    outlinedText(ctx, banner, W / 2, 178, 44, bossLive ? PALETTE.cream : PALETTE.amber, 'center');
  }

  // status chips under the boss banner: spirits on the rope / slung and
  // free spirits closing on the chef (the multiplier already lives in
  // SYSTEM, so no third chip repeats it)
  if (bossLive) {
    const spooked = spirits.filter((s) => s.hp > 0 && (s.state === 'held' || s.state === 'slung')).length;
    const panic = spirits.filter((s) => s.hp > 0 && s.state === 'free' && Math.hypot(s.x - player.x, s.y - player.y) < 130).length;
    const chips = [`SPOOKED ×${spooked}`, `PANIC ×${panic}`];
    ctx.font = '700 16px Baloo2, sans-serif';
    const widths = chips.map((c) => Math.ceil(ctx.measureText(c).width) + 24);
    const totalW = widths.reduce((a, b) => a + b, 0) + (chips.length - 1) * 8;
    let chipX = (W - totalW) / 2;
    chips.forEach((c, i) => {
      ctx.fillStyle = 'rgba(8,6,18,0.92)';
      ctx.beginPath(); ctx.roundRect(chipX, 188, widths[i], 24, 12); ctx.fill();
      ctx.strokeStyle = PALETTE.amber; ctx.lineWidth = 1.5; ctx.stroke();
      labelText(ctx, c, chipX + widths[i] / 2, 205, 16, PALETTE.cream, 'center');
      chipX += widths[i] + 8;
    });
  }

  // warning pill (y188–212) — only when no boss owns the banner row
  const warn = bossLive ? null
    : chili && chili.m <= 12 ? '⚠ CHILI DEMON INBOUND'
    : alive.length >= 7 ? '⚠ THE MARKET IS SWARMING' : null;
  if (warn) {
    ctx.font = '700 24px Baloo2, sans-serif';
    const tw = ctx.measureText(warn).width + 36;
    const cx = (W - tw) / 2;
    ctx.fillStyle = PALETTE.vermillion;
    ctx.beginPath();
    ctx.roundRect(cx, 188, tw, 24, 12);
    ctx.fill();
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 2;
    ctx.stroke();
    labelText(ctx, warn, W / 2, 208, 20, PALETTE.cream, 'center');
  }

  // boss bar: thin segmented strip under the warning pill
  if (boss && boss.alive) {
    const bx = 232, bw = 560, by = 216;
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

  // Auntie Tam's quote box — the lantern keeper's warning for this boss,
  // pinned to the bottom-left above the NOODLE RACK band during boss
  // fights, clear of the chef and the noodle action
  if (bossLive && boss.def.tip) {
    // taller box, lifted so its bottom (454) still clears the NOODLE
    // RACK band at 460 — three wrapped tip lines fit with margin
    const qx = 16, qy = 352, qw = 264, qh = 102;
    panelChrome(ctx, qx, qy, qw, qh, PALETTE.jade);
    ctx.font = '700 13px SlurpVN, sans-serif';
    ctx.fillStyle = PALETTE.amber;
    ctx.textAlign = 'left';
    ctx.fillText('AUNTIE TAM · LANTERN KEEPER', qx + 14, qy + 24);
    ctx.font = '700 14px SlurpVN, sans-serif';
    ctx.fillStyle = PALETTE.cream;
    const words = `“${boss.def.tip}”`.split(' ');
    let line = '', ly = qy + 44;
    for (const w of words) {
      const test = line ? line + ' ' + w : w;
      if (ctx.measureText(test).width > qw - 28 && line) { ctx.fillText(line, qx + 14, ly); line = w; ly += 17; }
      else line = test;
    }
    if (line) ctx.fillText(line, qx + 14, ly);
  }

  // bottom band (16,460,992,72): four labelled boxes — NOODLE RACK,
  // METERS, COOKBOOK icon strip, THE TIN
  panelChrome(ctx, 16, 460, 992, 72, PALETTE.amber);
  ctx.strokeStyle = 'rgba(255,243,224,0.18)';
  ctx.lineWidth = 1.5;
  for (const dx of [584, 776, 896]) {
    ctx.beginPath(); ctx.moveTo(dx, 466); ctx.lineTo(dx, 526); ctx.stroke();
  }
  labelText(ctx, 'NOODLE RACK', 28, 480, 13, PALETTE.amber, 'left');
  NOODLE_DEFS.forEach((n, i) => {
    const x = 28 + i * 138, y = 486;
    const active = i === noodleIdx;
    ctx.fillStyle = active ? PALETTE.amber : 'rgba(255,243,224,0.08)';
    ctx.fillRect(x, y, 130, 38);
    ctx.strokeStyle = active ? PALETTE.cream : '#000000';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, 130, 38);
    labelText(ctx, `${i + 1} ${n.name}`, x + 65, y + 18, 15, active ? '#14142B' : PALETTE.cream, 'center');
    labelText(ctx, n.tag, x + 65, y + 32, 11, active ? '#14142B' : n.glow, 'center');
  });
  labelText(ctx, 'METERS', 592, 480, 13, PALETTE.amber, 'left');
  labelText(ctx, 'BROTH', 592, 502, 13, PALETTE.cream, 'left');
  barMeter(ctx, 648, 492, 120, 10, broth.frac, PALETTE.broth);
  labelText(ctx, 'FEVER', 592, 522, 13, PALETTE.cream, 'left');
  barMeter(ctx, 648, 512, 120, 10, scoring.feverFrac, PALETTE.feverRed);
  labelText(ctx, 'COOKBOOK', 784, 480, 13, PALETTE.amber, 'left');
  state.ownedRecipes.slice(0, 6).forEach((id, i) => {
    drawIcon(ctx, recipeById(id).icon, 794 + i * 17, 498, 7);
  });
  labelText(ctx, `${state.ownedRecipes.length}/18`, 784, 524, 14, PALETTE.cream, 'left');
  labelText(ctx, 'THE TIN', 952, 480, 13, PALETTE.amber, 'center');
  outlinedText(ctx, formatScore(state.tips), 952, 508, 24, PALETTE.amber, 'center');
  labelText(ctx, 'TIPS IN THE TIN', 952, 524, 10, PALETTE.cream, 'center');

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
    ctx.fillRect(x, 564, 108, 24);
    ctx.strokeStyle = PALETTE.amber;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, 564, 108, 24);
    labelText(ctx, k, x + 54, 582, 16, PALETTE.cream, 'center');
    labelText(ctx, v, x + 54, 604, 15, PALETTE.jade, 'center');
  });
  // one merged hint line: counter rule + panel keys. A resisted whip
  // lights it up in the counter noodle's colour.
  const hintHot = state.counterHintT > 0;
  ctx.font = '700 14px SlurpVN, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = hintHot ? state.counterHintColor : 'rgba(255,243,224,0.85)';
  if (hintHot) { ctx.shadowColor = state.counterHintColor; ctx.shadowBlur = 9; }
  ctx.fillText("①–④ counter noodle · TAB board · M map · ESC pause", 24, 626);
  ctx.shadowBlur = 0;
  labelText(ctx, `SEED ${state.seed ?? 20261202}`, W - 16, 626, 13, 'rgba(255,179,71,0.85)', 'right');
}
