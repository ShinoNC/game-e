// ui/dashboard.js — the minimal gameplay HUD: one thin top strip
// (night · dawn timer · score · chain), a fever sliver, a boss ribbon,
// contextual warnings, and one bottom band (noodle rack · broth ·
// served · tips · hearts — lives counted in the bottom-right corner).
// Depth lives in the mechanics, not in a wall
// of numbers: secondary stats (goals, rerolls, set progress, cookbook)
// live on the draft / pause / game-over screens where they belong.
// TAB toggles to the alternate HUD in hud.js.

import { PALETTE } from '../engine/palette.js';
import { outlinedText, labelText, formatScore, panelChrome, barMeter } from '../engine/text.js';
import { drawLanternLife } from './hud.js';
import { NOODLE_DEFS } from '../content/noodles-def.js';
import { nightDef } from '../content/nights.js';
import { ARENA } from '../core/player.js';

// A threat this close to the chef earns an edge arrow + a marker over
// the spirit itself — direction and urgency, no metre readouts.
const THREAT_RANGE = 280;

function nearestThreat(spirits, chef, type) {
  let best = null, bd = 1e9;
  for (const s of spirits) {
    if (s.type !== type || s.hp <= 0 || s.state === 'held') continue;
    const d = Math.hypot(s.x - chef.x, s.y - chef.y);
    if (d < bd) { bd = d; best = s; }
  }
  return best && bd <= THREAT_RANGE ? { s: best, d: bd } : null;
}

// Blinking arrow pinned to the arena edge on the chef→threat line,
// pointing at the threat. Drawn in world coords (the dashboard draws
// after the camera restore, in logical 1024×640 space).
function edgeArrow(ctx, from, to, color, time) {
  const dx = to.x - from.x, dy = to.y - from.y;
  const d = Math.hypot(dx, dy) || 1;
  const ux = dx / d, uy = dy / d;
  let t = 1e9;
  if (ux > 0) t = Math.min(t, (ARENA.right - from.x) / ux);
  if (ux < 0) t = Math.min(t, (ARENA.left - from.x) / ux);
  if (uy > 0) t = Math.min(t, (ARENA.bottom - from.y) / uy);
  if (uy < 0) t = Math.min(t, (ARENA.top - from.y) / uy);
  const ex = from.x + ux * Math.max(0, t - 8), ey = from.y + uy * Math.max(0, t - 8);
  ctx.save();
  ctx.globalAlpha = 0.55 + 0.45 * Math.sin(time * 10);
  ctx.translate(ex, ey);
  ctx.rotate(Math.atan2(uy, ux));
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(15, 0); ctx.lineTo(-9, -10); ctx.lineTo(-9, 10); ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
  // marker over the threat itself
  const bob = Math.sin(time * 8) * 3;
  outlinedText(ctx, '!', to.x, to.y - to.radius - 14 + bob, 26, color, 'center', 5);
}

export function drawDashboard(ctx, view, time) {
  const { state, scoring, style, broth, noodleIdx, boss, spirits, player, W, nightEvent } = view;
  const nd = nightDef(state.night);
  const alive = spirits.filter((s) => s.hp > 0);
  const anger = Math.min(100, scoring.chain * 5 + alive.length * 2 + (boss ? 6 : 0));
  const chiliNear = nearestThreat(alive, player, 'chili');
  const bruteNear = nearestThreat(alive, player, 'brute');
  const teapotNear = nearestThreat(alive, player, 'teapot');

  // ---- top strip: night · dawn · score · chain -------------------
  ctx.fillStyle = 'rgba(8,6,18,0.92)';
  ctx.fillRect(0, 0, W, 46);
  ctx.fillStyle = PALETTE.amber;
  ctx.fillRect(0, 46, W, 2);
  const nightText = `NIGHT ${state.night}/7 · ${nd.name}`;
  outlinedText(ctx, nightText, 16, 34, 22, PALETTE.cream, 'left');
  // dawn countdown; its x follows the measured night label so the 24px
  // timer never collides. No wordmark here — at 13px it was under the
  // readability floor, and the title / draft / game-over screens carry
  // the MIDNIGHT SLURP branding at full size.
  const dawnText = `DAWN IN ${state.dawnIn()}`;
  ctx.font = '22px BebasNeue, sans-serif';
  const dawnX = 16 + ctx.measureText(nightText).width + 16;
  labelText(ctx, dawnText, dawnX, 34, 24, PALETTE.jade, 'left');
  // score, big and centred on its own anchor
  ctx.font = '28px BebasNeue, sans-serif';
  const scoreText = formatScore(state.score);
  const scoreW = ctx.measureText(scoreText).width;
  outlinedText(ctx, scoreText, 660, 37, 28, scoring.fever ? PALETTE.feverGold : PALETTE.cream, 'center');
  labelText(ctx, 'SCORE', 660 - scoreW / 2 - 10, 35, 15, PALETTE.amber, 'right');
  // chain + multiplier on one line — the only combo readout
  if (scoring.chain > 1) {
    const chainText = `CHAIN ×${scoring.chain}`;
    ctx.font = '22px BebasNeue, sans-serif';
    const chainW = ctx.measureText(chainText).width;
    outlinedText(ctx, chainText, 700, 34, 22, PALETTE.jade, 'left');
    outlinedText(ctx, ` · ×${scoring.multiplier}`, 700 + chainW, 34, 22, PALETTE.vermillion, 'left');
    // chain timer sliver under the line
    ctx.fillStyle = 'rgba(87,230,196,0.25)';
    ctx.fillRect(700, 39, chainW + 52, 4);
    ctx.fillStyle = PALETTE.jade;
    ctx.fillRect(700, 39, (chainW + 52) * Math.min(1, scoring.chainT / 2), 4);
  }

  // ---- fever sliver: one thin full-width bar under the strip ------
  ctx.fillStyle = 'rgba(255,243,224,0.10)';
  ctx.fillRect(0, 48, W, 7);
  const feverPulse = scoring.fever ? 0.75 + 0.25 * Math.sin(time * 8) : 1;
  ctx.save();
  ctx.globalAlpha = feverPulse;
  ctx.fillStyle = scoring.fever ? PALETTE.feverRed : '#B23A48';
  ctx.fillRect(0, 48, W * Math.min(1, scoring.feverFrac), 7);
  ctx.restore();
  labelText(ctx, scoring.fever ? 'FEVER!' : 'FEVER', 8, 54, 11, scoring.fever ? PALETTE.feverRed : PALETTE.cream, 'left');
  // MIDNIGHT HEAT sliver under the fever bar: orange gauge that fills
  // on skill shots and burns down during the 6s ×2 window
  ctx.fillStyle = 'rgba(255,243,224,0.08)';
  ctx.fillRect(0, 55, W, 4);
  ctx.fillStyle = scoring.heatActive ? '#FF7A3C' : '#C85A2A';
  ctx.fillRect(0, 55, W * Math.min(1, scoring.heatFrac), 4);
  if (scoring.heatActive) labelText(ctx, 'HEAT ×2', W - 8, 54, 11, '#FF7A3C', 'right');

  // ---- STYLE rank: the showmanship grade, bottom-right above the
  // band — big letter, progress to the next rank, live multiplier.
  // Skill reads at a glance; the rank is the night's score engine.
  if (style) {
    const r = style.rank;
    const bx = W - 132, by = 468;
    panelChrome(ctx, bx, by, 116, 64, r.color);
    labelText(ctx, 'STYLE', bx + 10, by + 18, 12, PALETTE.amber, 'left');
    outlinedText(ctx, r.rank, bx + 58, by + 52, 40, r.color, 'center');
    labelText(ctx, `×${r.mult.toFixed(2).replace(/0$/, '')}`, bx + 106, by + 18, 13, PALETTE.cream, 'right');
    ctx.fillStyle = 'rgba(255,243,224,0.14)';
    ctx.fillRect(bx + 10, by + 56, 96, 5);
    ctx.fillStyle = r.color;
    ctx.fillRect(bx + 10, by + 56, 96 * style.frac, 5);
  }

  // ---- boss ribbon / milestone banner (one band, nothing else) ----
  const bossLive = boss && boss.alive;
  if (bossLive) {
    const nameText = `${boss.def.name} · PHASE ${boss.phase + 1}`;
    const swarmText = anger > 70 ? '⚠ SWARMING' : '';
    ctx.font = '30px BebasNeue, sans-serif';
    const nameW = ctx.measureText(nameText).width;
    ctx.font = '700 16px Baloo2, sans-serif';
    const swarmW = swarmText ? ctx.measureText(swarmText).width : 0;
    const segW = 3 * 30 + 2 * 3;
    const tw = 16 + nameW + 12 + segW + (swarmText ? 14 + swarmW : 0) + 16;
    const cx = (W - tw) / 2, cy = 60;
    panelChrome(ctx, cx, cy, tw, 38, PALETTE.vermillion);
    outlinedText(ctx, nameText, cx + 16, cy + 29, 30, PALETTE.cream, 'left');
    const segX = cx + 16 + nameW + 12;
    for (let i = 0; i < 3; i++) {
      const segFrac = Math.max(0, Math.min(1, boss.hpFrac * 3 - i));
      ctx.fillStyle = 'rgba(255,243,224,0.14)';
      ctx.fillRect(segX + i * 33, cy + 13, 30, 12);
      ctx.fillStyle = ['#E63946', '#FF9E4A', '#FFD166'][i];
      ctx.fillRect(segX + i * 33, cy + 13, 30 * segFrac, 12);
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(segX + i * 33, cy + 13, 30, 12);
    }
    if (swarmText) labelText(ctx, swarmText, segX + segW + 14, cy + 25, 16, PALETTE.feverRed, 'left');
  } else if (scoring.lastMilestone) {
    const banner = `${scoring.lastMilestone} ×${scoring.lastMilestoneAt}!`;
    ctx.font = '44px BebasNeue, sans-serif';
    const tw = ctx.measureText(banner).width + 44;
    const cx = (W - tw) / 2;
    panelChrome(ctx, cx, 60, tw, 40, PALETTE.amber);
    outlinedText(ctx, banner, W / 2, 94, 44, PALETTE.amber, 'center');
  }

  // ---- mid-night event banner: name + countdown, one band ---------
  if (nightEvent && nightEvent.active) {
    const def = nightEvent.def;
    const secs = Math.max(0, Math.ceil(nightEvent.t));
    const label = `${def.name} · ${secs}s`;
    ctx.font = '700 20px Baloo2, sans-serif';
    const tw = ctx.measureText(label).width + 36;
    const by = bossLive ? 104 : 60;
    panelChrome(ctx, (W - tw) / 2, by, tw, 32, def.color);
    labelText(ctx, label, W / 2, by + 23, 20, def.color, 'center');
  }

  // ---- warning pill: only real danger, one at a time --------------
  const warn = chiliNear ? '⚠ CHILI DEMON INBOUND'
    : anger > 70 ? '⚠ THE MARKET IS SWARMING' : null;
  if (warn) {
    ctx.font = '700 20px Baloo2, sans-serif';
    const tw = ctx.measureText(warn).width + 36;
    const cx = (W - tw) / 2;
    ctx.fillStyle = PALETTE.vermillion;
    ctx.beginPath();
    ctx.roundRect(cx, 104, tw, 24, 12);
    ctx.fill();
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 2;
    ctx.stroke();
    labelText(ctx, warn, W / 2, 124, 20, PALETTE.cream, 'center');
  }

  // ---- contextual warnings: edge arrows + dash recharge -----------
  if (chiliNear) edgeArrow(ctx, player, chiliNear.s, PALETTE.feverRed, time);
  if (bruteNear) edgeArrow(ctx, player, bruteNear.s, PALETTE.vermillion, time);
  // the teapot shoots from range — amber caution, not red danger
  if (teapotNear) edgeArrow(ctx, player, teapotNear.s, PALETTE.amber, time);
  // stamina only speaks while the dash is recharging: a small bar
  // under the chef's feet, gone the moment the dash is ready again
  if (player.dashCd > 0) {
    const frac = Math.max(0, 1 - player.dashCd / 1.1);
    ctx.fillStyle = 'rgba(8,6,18,0.75)';
    ctx.fillRect(player.x - 20, player.y + 44, 40, 6);
    ctx.fillStyle = PALETTE.jade;
    ctx.fillRect(player.x - 19, player.y + 45, 38 * frac, 4);
  }

  // Auntie Tam's quote box — the lantern keeper's warning for this boss,
  // one name line + one dialogue line, pinned bottom-left above the
  // bottom band so it stops biting into the action
  if (bossLive && boss.def.tip) {
    const qx = 16, qy = 482, qw = 264, qh = 44;
    panelChrome(ctx, qx, qy, qw, qh, PALETTE.jade);
    ctx.font = '700 13px SlurpVN, sans-serif';
    ctx.fillStyle = PALETTE.amber;
    ctx.textAlign = 'left';
    ctx.fillText('AUNTIE TAM · LANTERN KEEPER', qx + 14, qy + 19);
    ctx.font = '700 14px SlurpVN, sans-serif';
    ctx.fillStyle = PALETTE.cream;
    let tip = `“${boss.def.tip}”`;
    while (ctx.measureText(tip).width > qw - 28 && tip.length > 4) {
      const cut = tip.lastIndexOf(' ', tip.length - 3);
      tip = (cut > 4 ? tip.slice(0, cut) : tip.slice(0, -3)) + '…”';
    }
    ctx.fillText(tip, qx + 14, qy + 37);
  }

  // ---- bottom band: noodle rack · broth · served · tips · hearts --
  // hearts sit in the bottom-right corner (lives counted in a corner),
  // lanterns + HP bar together at the band's right edge
  panelChrome(ctx, 16, 540, 992, 72, PALETTE.amber);
  ctx.strokeStyle = 'rgba(255,243,224,0.18)';
  ctx.lineWidth = 1.5;
  for (const dx of [472, 628, 772, 888]) {
    ctx.beginPath(); ctx.moveTo(dx, 546); ctx.lineTo(dx, 606); ctx.stroke();
  }
  // noodle rack — a control, not a stat: which noodle is in hand.
  // Seven slots (4 base + 3 medal unlocks); locked slots stay dim and
  // carry their medal price instead of a tag.
  labelText(ctx, 'NOODLE RACK', 28, 560, 13, PALETTE.amber, 'left');
  NOODLE_DEFS.forEach((n, i) => {
    const x = 28 + i * 62, y = 566;
    const active = i === noodleIdx;
    const locked = (state.lifeMedals || 0) < (n.medals || 0);
    ctx.globalAlpha = locked ? 0.45 : 1;
    ctx.fillStyle = active ? PALETTE.amber : 'rgba(255,243,224,0.08)';
    ctx.fillRect(x, y, 58, 38);
    ctx.strokeStyle = active ? PALETTE.cream : '#000000';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, 58, 38);
    const short = n.name === 'CELLOPHANE' ? 'CELLO' : n.name;
    labelText(ctx, `${i + 1} ${short}`, x + 29, y + 17, 11, active ? '#14142B' : PALETTE.cream, 'center');
    labelText(ctx, locked ? `${n.medals} MEDALS` : n.tag, x + 29, y + 31, 8, active ? '#14142B' : n.glow, 'center');
    ctx.globalAlpha = 1;
  });
  // broth: the splash resource
  labelText(ctx, 'BROTH', 484, 560, 13, PALETTE.amber, 'left');
  labelText(ctx, `${Math.round(broth.frac * 100)}%`, 616, 560, 13, PALETTE.broth, 'right');
  barMeter(ctx, 484, 572, 132, 14, broth.frac, broth.canSplash ? PALETTE.broth : '#8A6A3A');
  labelText(ctx, broth.canSplash ? 'SPACE — SPLASH READY' : 'SPACE — CHARGING', 484, 604, 11, PALETTE.cream, 'left');
  // served: the night's goal, one big number
  const served = state.servedThisNight;
  const serveTarget = state.serveTarget;
  labelText(ctx, 'SERVED', 640, 560, 13, PALETTE.amber, 'left');
  const servedText = serveTarget > 0 ? `${served}/${serveTarget}` : `${served}`;
  outlinedText(ctx, servedText, 640, 596, 30, serveTarget > 0 && served >= serveTarget ? PALETTE.jade : PALETTE.cream, 'left');
  if (serveTarget > 0 && served >= serveTarget) {
    ctx.font = '30px BebasNeue, sans-serif';
    labelText(ctx, '✓', 640 + ctx.measureText(servedText).width + 6, 594, 22, PALETTE.jade, 'left');
  }
  // tips: the money
  labelText(ctx, 'TIPS', 784, 560, 13, PALETTE.amber, 'left');
  outlinedText(ctx, formatScore(state.tips), 784, 596, 30, PALETTE.amber, 'left');
  // hearts: lantern lives counted in the corner + the current
  // lantern's health bar under them
  labelText(ctx, `HEARTS ×${state.lives}`, 900, 560, 13, PALETTE.amber, 'left');
  for (let i = 0; i < Math.min(4, Math.max(3, state.lives)); i++) {
    drawLanternLife(ctx, 912 + i * 24, 580, i < state.lives);
  }
  const hpFrac = Math.max(0, Math.min(1, player.hp / 100));
  ctx.save();
  if (hpFrac < 0.35) ctx.globalAlpha = 0.6 + 0.4 * Math.sin(time * 8);
  barMeter(ctx, 900, 596, 96, 9, hpFrac, PALETTE.vermillion);
  ctx.restore();

  // hint strip (0,614,1024,26): one merged hint line — counter rule +
  // panel keys. A resisted whip lights it up in the counter noodle's
  // colour. No keycap row: the scene keeps the space.
  ctx.fillStyle = 'rgba(8,6,18,0.92)';
  ctx.fillRect(0, 614, W, 26);
  ctx.fillStyle = PALETTE.amber;
  ctx.fillRect(0, 614, W, 2);
  const hintHot = state.counterHintT > 0;
  ctx.font = '700 14px SlurpVN, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = hintHot ? state.counterHintColor : 'rgba(255,243,224,0.85)';
  if (hintHot) { ctx.shadowColor = state.counterHintColor; ctx.shadowBlur = 9; }
  ctx.fillText("①–④ counter noodle · TAB board · M map · B broth · V sharp · ESC pause", 24, 632);
  ctx.shadowBlur = 0;
  labelText(ctx, `SEED ${state.seed ?? 20261202}`, W - 16, 632, 13, 'rgba(255,179,71,0.85)', 'right');
}
