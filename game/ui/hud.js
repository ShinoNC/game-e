// ui/hud.js — the arcade HUD: score at the top, lives (lanterns) in the
// corner, night/wave number, wave progress, segmented boss bar, noodle
// slots and the fever meter. Text sizes calibrated at 1024x640.

import { PALETTE, withAlpha } from '../engine/palette.js';
import { outlinedText, labelText, formatScore } from '../engine/text.js';
import { NOODLE_DEFS } from '../content/noodles-def.js';
import { nightDef } from '../content/nights.js';

export function drawLanternLife(ctx, x, y, lit) {
  ctx.save();
  ctx.translate(x, y);
  if (lit) {
    ctx.fillStyle = 'rgba(255,158,74,0.25)';
    ctx.beginPath(); ctx.arc(0, 0, 17, 0, Math.PI * 2); ctx.fill();
  }
  const g = ctx.createRadialGradient(0, -2, 1, 0, 0, 12);
  if (lit) { g.addColorStop(0, '#FFD166'); g.addColorStop(1, '#FF9E4A'); }
  else { g.addColorStop(0, '#4A4A6E'); g.addColorStop(1, '#2A2A44'); }
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, 0, 9, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7A2E1D';
  ctx.fillRect(-4, -14, 8, 3.5);
  ctx.fillRect(-4, 10.5, 8, 3.5);
  ctx.restore();
}

export function drawHud(ctx, g, time) {
  const { state, scoring, broth, noodleIdx, boss, waveSpawned, waveTotal, W } = g;
  // top bar backdrop
  ctx.fillStyle = 'rgba(18,18,42,0.78)';
  ctx.fillRect(0, 0, W, 64);
  ctx.fillStyle = PALETTE.lantern;
  ctx.fillRect(0, 64, W, 2.5);

  // left: night + wave
  const nd = nightDef(state.night);
  outlinedText(ctx, `NIGHT ${state.night}/7 · ${nd.name}`, 18, 30, 24, PALETTE.cream, 'left', 4);
  labelText(ctx, `WAVE ${Math.min(waveSpawned, waveTotal)}/${waveTotal}`, 18, 54, 17, PALETTE.lanternHot, 'left');
  // wave progress bar
  ctx.fillStyle = 'rgba(255,243,224,0.18)';
  ctx.fillRect(150, 43, 150, 9);
  ctx.fillStyle = PALETTE.spirit;
  ctx.fillRect(150, 43, 150 * Math.min(1, waveSpawned / Math.max(1, waveTotal)), 9);

  // centre: SCORE in clear Bebas numerals + multiplier — label left of it
  ctx.font = '30px BebasNeue, sans-serif';
  const scoreText = formatScore(state.score);
  const scoreW = ctx.measureText(scoreText).width;
  outlinedText(ctx, scoreText, W / 2, 50, 30, scoring.fever ? PALETTE.feverGold : PALETTE.cream, 'center');
  labelText(ctx, 'SCORE', W / 2 - scoreW / 2 - 10, 46, 16, PALETTE.lanternHot, 'right');
  if (scoring.multiplier > 1) {
    outlinedText(ctx, `x${scoring.multiplier}`, W / 2 + 262, 50, 30, PALETTE.vermillion, 'left', 5);
  }
  if (scoring.chain > 1) {
    outlinedText(ctx, `CHAIN ${scoring.chain}`, W / 2 + 128, 28, 22, PALETTE.spirit, 'left', 4);
    // chain timer sliver
    ctx.fillStyle = 'rgba(87,230,196,0.25)';
    ctx.fillRect(W / 2 + 128, 34, 110, 5);
    ctx.fillStyle = PALETTE.spirit;
    ctx.fillRect(W / 2 + 128, 34, 110 * Math.min(1, scoring.chainT / 2), 5);
  }

  // right: lives as lanterns
  for (let i = 0; i < Math.max(3, state.lives); i++) {
    drawLanternLife(ctx, W - 34 - i * 34, 26, i < state.lives);
  }
  labelText(ctx, `LIVES ×${state.lives}`, W - 16, 58, 16, PALETTE.lanternHot, 'right');

  // boss bar (segmented by phase)
  if (boss && boss.alive) {
    const bw = 520, bx = (W - bw) / 2, by = 88;
    outlinedText(ctx, boss.def.name, W / 2, by + 2, 22, PALETTE.cream, 'center', 4);
    ctx.fillStyle = 'rgba(18,18,42,0.85)';
    ctx.fillRect(bx - 3, by + 8, bw + 6, 20);
    const segW = bw / 3;
    for (let i = 0; i < 3; i++) {
      const segFrac = Math.max(0, Math.min(1, boss.hpFrac * 3 - i));
      ctx.fillStyle = ['#E63946', '#FF9E4A', '#FFD166'][i];
      ctx.fillRect(bx + i * segW + 2, by + 11, (segW - 4) * segFrac, 14);
      ctx.strokeStyle = 'rgba(255,243,224,0.5)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bx + i * segW + 2, by + 11, segW - 4, 14);
    }
    outlinedText(ctx, boss.phaseDef.name, W / 2, by + 46, 17, PALETTE.lanternHot, 'center', 3.5);
  }

  // bottom-left: noodle slots 1-4
  NOODLE_DEFS.forEach((n, i) => {
    const x = 16 + i * 118, y = 640 - 52;
    const active = i === noodleIdx;
    ctx.fillStyle = active ? 'rgba(255,158,74,0.92)' : 'rgba(18,18,42,0.82)';
    ctx.beginPath();
    ctx.roundRect(x, y, 110, 40, 8);
    ctx.fill();
    ctx.strokeStyle = active ? PALETTE.lanternHot : 'rgba(255,243,224,0.35)';
    ctx.lineWidth = active ? 3 : 1.5;
    ctx.stroke();
    // noodle swatch
    ctx.strokeStyle = n.color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x + 10, y + 26);
    ctx.quadraticCurveTo(x + 22, y + 10, x + 34, y + 24);
    ctx.stroke();
    labelText(ctx, `${n.key} ${n.name}`, x + 42, y + 26, n.name.length > 7 ? 13 : 16, active ? '#14142B' : PALETTE.cream, 'left');
  });

  // bottom-right: broth + fever meters
  const mx = W - 236, my = 640 - 52;
  ctx.fillStyle = 'rgba(18,18,42,0.82)';
  ctx.beginPath();
  ctx.roundRect(mx, my, 220, 40, 8);
  ctx.fill();
  labelText(ctx, 'BROTH', mx + 8, my + 17, 16, PALETTE.brothLight, 'left');
  ctx.fillStyle = 'rgba(255,243,224,0.16)';
  ctx.fillRect(mx + 66, my + 8, 140, 10);
  ctx.fillStyle = broth.canSplash ? PALETTE.broth : '#8A6A3A';
  ctx.fillRect(mx + 66, my + 8, 140 * broth.frac, 10);
  labelText(ctx, 'FEVER', mx + 8, my + 34, 16, scoring.fever ? PALETTE.feverRed : PALETTE.lanternHot, 'left');
  ctx.fillStyle = 'rgba(255,243,224,0.16)';
  ctx.fillRect(mx + 66, my + 25, 140, 10);
  const feverFrac = scoring.fever ? scoring.feverT / (scoring.feverDur * 1) : Math.min(1, scoring.chain / 25);
  ctx.fillStyle = scoring.fever ? PALETTE.feverRed : '#B23A48';
  ctx.fillRect(mx + 66, my + 25, 140 * Math.min(1, feverFrac), 10);
  // MIDNIGHT HEAT gauge under the fever bar
  ctx.fillStyle = 'rgba(255,243,224,0.10)';
  ctx.fillRect(mx + 66, my + 37, 140, 4);
  ctx.fillStyle = scoring.heatActive ? '#FF7A3C' : '#C85A2A';
  ctx.fillRect(mx + 66, my + 37, 140 * Math.min(1, scoring.heatFrac), 4);

  // the one counter hint: badge numbers on spirits are noodle keys.
  // A resisted whip lights it up in the counter noodle's colour. Both
  // hint lines sit on a dark backing pill — in this layout the chef's
  // stall (sign + broth pot at y526–590) is right behind them.
  const hintHot = state.counterHintT > 0;
  const hintLine = "①–④ = counter noodle — wrong noodle can't catch";
  const ctrlLine = 'CLICK throw · CLICK AGAIN whip · HOLD+RELEASE sling · SPACE splash · SHIFT dash';
  ctx.font = '700 14px SlurpVN, sans-serif';
  const hintW = ctx.measureText(hintLine).width;
  ctx.font = '700 16px Baloo2, sans-serif';
  const ctrlW = ctx.measureText(ctrlLine).width;
  const pillW = Math.max(hintW, ctrlW) + 36;
  ctx.fillStyle = 'rgba(8,6,18,0.88)';
  ctx.beginPath();
  ctx.roundRect(W / 2 - pillW / 2, 540, pillW, 44, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,179,71,0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.font = '700 14px SlurpVN, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = hintHot ? state.counterHintColor : 'rgba(255,243,224,0.9)';
  if (hintHot) { ctx.shadowColor = state.counterHintColor; ctx.shadowBlur = 9; }
  ctx.fillText(hintLine, W / 2, 558);
  ctx.shadowBlur = 0;
  // control hint, small, above the bottom bars
  ctx.globalAlpha = 0.9;
  labelText(ctx, ctrlLine, W / 2, 578, 16, PALETTE.cream, 'center');
  ctx.globalAlpha = 1;
}

export function drawFeverVignette(ctx, W, H, time) {
  const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.34, W / 2, H / 2, H * 0.78);
  g.addColorStop(0, 'rgba(255,90,60,0)');
  g.addColorStop(1, `rgba(255,90,60,${0.24 + 0.07 * Math.sin(time * 6)})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}
