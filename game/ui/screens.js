// ui/screens.js — title, how-to-play, guide, pause, night intro, boss
// intro, victory and game-over screens. The title is a composed scene:
// sky, crescent moon, lantern strings, rooftops, the chef hero on his
// stall roof slinging a noodle into the giant bowl, the wooden counter
// band with stat boxes, then the UI (title block, menu pills, saved
// runs paper panel), finished with grain and vignette.

import { PALETTE } from '../engine/palette.js';
import { outlinedText, labelText, formatScore, panelChrome, hardShadow } from '../engine/text.js';
import { nightDef, NIGHTS, nightTotalSpirits } from '../content/nights.js';
import { RECIPES } from '../content/recipes.js';
import { bossDef } from '../content/bosses.js';
import { NOODLE_DEFS, noodleById } from '../content/noodles-def.js';
import { SPIRIT_TYPES } from '../content/spirits.js';
import { Player, SKINS } from '../core/player.js';
import { medalCount } from '../core/state.js';

export const MENU_ITEMS = [
  { label: 'NEW RUN', key: 'N' },
  { label: 'CONTINUE', key: 'C' },
  { label: 'BOSS RUSH', key: 'B' },
  { label: 'DAILY RUN', key: 'Y' },
  { label: 'CHALLENGES', key: 'G' },
  { label: 'GUIDE', key: 'R' },
  { label: 'STATS', key: 'T' },
  { label: 'MAP', key: 'M' },
  { label: 'HOW TO PLAY', key: 'H' },
];

// Menu pills: x48–352, y308–524, nine pills of 20px with 4px gaps.
export function menuItemRect(i) {
  return { x: 48, y: 308 + i * 24, w: 304, h: 20 };
}

// The title hero: the same Chef Bun sprite as gameplay, posed on the
// stall roof mid-throw, noodle hand extended toward the giant bowl.
const heroChef = new Player();
heroChef.x = 472;
heroChef.y = 404;
heroChef.facing = 1;
heroChef.walkPhase = 0.9;
heroChef.handX = 536;
heroChef.handY = 370;
heroChef.hurtT = 0;
heroChef.iframes = 0;

// the title hero wears the same medal skin as the gameplay chef
export function setHeroSkin(skin) { heroChef.skin = skin; }

function titleText(ctx, text, x, y, size, fill) {
  ctx.font = `${size}px BebasNeue, sans-serif`;
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillText(text, x + 6, y + 7);
  outlinedText(ctx, text, x, y, size, fill, 'left', 8);
}

function drawLantern(ctx, x, y, r, lit, alpha, fill = PALETTE.amber, glowRgb = '255,179,71') {
  ctx.save();
  ctx.globalAlpha = alpha;
  if (lit) {
    const glow = ctx.createRadialGradient(x, y, 2, x, y, r * 3.2);
    glow.addColorStop(0, `rgba(${glowRgb},0.45)`);
    glow.addColorStop(1, `rgba(${glowRgb},0)`);
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x, y, r * 3.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = lit ? fill : 'rgba(255,243,224,0.10)';
  ctx.beginPath(); ctx.ellipse(x, y, r * 0.82, r, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = lit ? 'rgba(120,60,10,0.65)' : 'rgba(255,243,224,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = lit ? '#7A3E10' : 'rgba(255,243,224,0.3)';
  ctx.fillRect(x - r * 0.4, y - r - 3, r * 0.8, 3);
  ctx.fillRect(x - r * 0.4, y + r, r * 0.8, 3);
  if (lit) {
    ctx.fillStyle = 'rgba(255,243,224,0.85)';
    ctx.beginPath(); ctx.ellipse(x, y, r * 0.34, r * 0.5, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawLanternString(ctx, p0, pc, p1, count, r, alpha) {
  ctx.strokeStyle = 'rgba(255,243,224,0.28)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(p0[0], p0[1]);
  ctx.quadraticCurveTo(pc[0], pc[1], p1[0], p1[1]);
  ctx.stroke();
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const x = (1 - t) * (1 - t) * p0[0] + 2 * (1 - t) * t * pc[0] + t * t * p1[0];
    const y = (1 - t) * (1 - t) * p0[1] + 2 * (1 - t) * t * pc[1] + t * t * p1[1];
    ctx.strokeStyle = 'rgba(255,243,224,0.35)';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 7); ctx.stroke();
    drawLantern(ctx, x, y + 7 + r, r, true, alpha);
  }
}

const TITLE_ROOFTOPS = [
  { x: -10, w: 150, h: 84, roof: true }, { x: 148, w: 110, h: 62, roof: false },
  { x: 266, w: 170, h: 96, roof: true }, { x: 444, w: 120, h: 70, roof: false },
  { x: 572, w: 180, h: 88, roof: true }, { x: 760, w: 130, h: 64, roof: false },
  { x: 898, w: 140, h: 92, roof: true },
];

function drawTitleScene(ctx, W, H, time) {
  // sky
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(1, PALETTE.skyBot);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  // stars
  ctx.fillStyle = 'rgba(255,243,224,0.8)';
  for (let i = 0; i < 42; i++) {
    const sx = (i * 137.5) % W;
    const sy = (i * 53.7) % 170;
    ctx.globalAlpha = 0.2 + (0.5 + 0.5 * Math.sin(time * 1.7 + i * 1.3)) * 0.5;
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;
  // crescent moon at (560, 72)
  const moonGlow = ctx.createRadialGradient(560, 72, 8, 560, 72, 58);
  moonGlow.addColorStop(0, 'rgba(255,209,102,0.20)');
  moonGlow.addColorStop(1, 'rgba(255,209,102,0)');
  ctx.fillStyle = moonGlow;
  ctx.beginPath(); ctx.arc(560, 72, 58, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#FFF3E0';
  ctx.beginPath(); ctx.arc(560, 72, 26, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#04071A';
  ctx.beginPath(); ctx.arc(571, 65, 21, 0, Math.PI * 2); ctx.fill();
  // back lantern string (dim, far)
  drawLanternString(ctx, [-20, 54], [512, 94], [1044, 48], 12, 5, 0.5);
  // horizon glow y380–520
  const horizon = ctx.createLinearGradient(0, 380, 0, 520);
  horizon.addColorStop(0, 'rgba(180,87,58,0)');
  horizon.addColorStop(0.55, 'rgba(180,87,58,0.5)');
  horizon.addColorStop(1, 'rgba(255,158,74,0.72)');
  ctx.fillStyle = horizon;
  ctx.fillRect(0, 380, W, 140);
  const warm = ctx.createRadialGradient(640, 520, 40, 640, 520, 460);
  warm.addColorStop(0, 'rgba(255,158,74,0.30)');
  warm.addColorStop(1, 'rgba(255,158,74,0)');
  ctx.fillStyle = warm;
  ctx.fillRect(120, 120, 904, 400);
  // rooftops silhouette, base at the counter line
  ctx.fillStyle = '#0B0E24';
  for (const b of TITLE_ROOFTOPS) {
    ctx.fillRect(b.x, 520 - b.h, b.w, b.h);
    if (b.roof) {
      ctx.beginPath();
      ctx.moveTo(b.x - 6, 520 - b.h);
      ctx.lineTo(b.x + b.w / 2, 520 - b.h - 18);
      ctx.lineTo(b.x + b.w + 6, 520 - b.h);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.fillStyle = 'rgba(255,209,102,0.45)';
  for (const [wx, wy] of [[70, 470], [320, 452], [620, 466], [950, 458], [180, 486], [820, 482]]) {
    ctx.fillRect(wx, wy, 7, 9);
  }
  // front lantern string (bright, near)
  drawLanternString(ctx, [352, 296], [688, 338], [1024, 300], 8, 8, 0.95);
  // counter band y520–640
  ctx.fillStyle = '#4A2C1A';
  ctx.fillRect(0, 520, W, 120);
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 2;
  for (const py of [560, 600]) {
    ctx.beginPath(); ctx.moveTo(0, py); ctx.lineTo(W, py); ctx.stroke();
  }
  for (let x = 64; x < W; x += 128) {
    ctx.beginPath(); ctx.moveTo(x, 522); ctx.lineTo(x - 10, 640); ctx.stroke();
  }
  ctx.fillStyle = PALETTE.amber;
  ctx.fillRect(0, 520, W, 2);
}

function drawTitleHero(ctx, time) {
  // the chef's stall: roof plank the hero stands on, striped awning,
  // poles and counter front down to the counter band
  ctx.fillStyle = '#5A3A28';
  ctx.fillRect(380, 438, 300, 10);
  ctx.fillStyle = '#7A4E33';
  ctx.fillRect(380, 438, 300, 3);
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 === 0 ? PALETTE.awningRed : PALETTE.awningTeal;
    const ax = 384 + i * 49;
    ctx.beginPath();
    ctx.moveTo(ax, 448);
    ctx.lineTo(ax + 49, 448);
    ctx.lineTo(ax + 43, 468);
    ctx.lineTo(ax + 6, 468);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#2E1D14';
  ctx.fillRect(392, 468, 7, 52);
  ctx.fillRect(661, 468, 7, 52);
  ctx.fillStyle = '#3E281C';
  ctx.fillRect(384, 494, 292, 26);
  ctx.fillStyle = '#5A3A28';
  ctx.fillRect(380, 488, 300, 8);
  // painted sign board hanging under the awning — the stall's name,
  // spot-lit, the same board the market stall carries in gameplay
  const signGlow = ctx.createRadialGradient(530, 477, 4, 530, 477, 110);
  signGlow.addColorStop(0, 'rgba(255,179,71,0.30)');
  signGlow.addColorStop(1, 'rgba(255,179,71,0)');
  ctx.fillStyle = signGlow;
  ctx.beginPath(); ctx.arc(530, 477, 110, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2A1B12';
  ctx.fillRect(425, 466, 210, 22);
  ctx.strokeStyle = PALETTE.lantern;
  ctx.lineWidth = 2;
  ctx.strokeRect(425, 466, 210, 22);
  ctx.fillStyle = PALETTE.lanternHot;
  ctx.beginPath();
  ctx.arc(441, 462, 3.5, 0, Math.PI * 2);
  ctx.arc(619, 462, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = '700 15px Baloo2, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.cream;
  ctx.fillText('MIDNIGHT SLURP', 530, 482);
  // chef hero mid-throw
  heroChef.draw(ctx, time, false);
  // the living noodle arcing from his hand into the giant bowl
  const p0 = [536, 370], pc = [660, 318], p1 = [742, 490];
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(87,230,196,0.32)';
  ctx.lineWidth = 11;
  ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.quadraticCurveTo(pc[0], pc[1], p1[0], p1[1]); ctx.stroke();
  ctx.strokeStyle = PALETTE.jade;
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.quadraticCurveTo(pc[0], pc[1], p1[0], p1[1]); ctx.stroke();
  // a spirit caught on the noodle, about to be slurped in
  const t = 0.8;
  const sx = (1 - t) * (1 - t) * p0[0] + 2 * (1 - t) * t * pc[0] + t * t * p1[0];
  const sy = (1 - t) * (1 - t) * p0[1] + 2 * (1 - t) * t * pc[1] + t * t * p1[1];
  ctx.fillStyle = '#A8F0E0';
  ctx.beginPath(); ctx.arc(sx, sy, 13, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#000000'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#14142B';
  ctx.beginPath();
  ctx.arc(sx - 4.5, sy - 1, 2.2, 0, Math.PI * 2);
  ctx.arc(sx + 4.5, sy - 1, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath(); ctx.arc(sx, sy + 5, 3, 0, Math.PI); ctx.fill();
  // giant bowl Ø140 on the counter, amber glow, steam, scallions
  const bx = 760, by = 492;
  const bowlGlow = ctx.createRadialGradient(bx, by, 10, bx, by, 120);
  bowlGlow.addColorStop(0, 'rgba(255,179,71,0.38)');
  bowlGlow.addColorStop(1, 'rgba(255,179,71,0)');
  ctx.fillStyle = bowlGlow;
  ctx.beginPath(); ctx.arc(bx, by, 120, 0, Math.PI * 2); ctx.fill();
  hardShadow(ctx, bx, 518, 140, 46);
  ctx.fillStyle = '#2A2A55';
  ctx.beginPath(); ctx.ellipse(bx, by, 70, 30, 0, 0, Math.PI); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#000000'; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = PALETTE.amber;
  ctx.beginPath(); ctx.ellipse(bx, by, 70, 16, 0, 0, Math.PI * 2); ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.broth;
  ctx.beginPath(); ctx.ellipse(bx, by, 62, 13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.brothLight;
  ctx.beginPath(); ctx.ellipse(bx - 16, by - 2, 24, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7BC96F';
  for (const [gx, gy] of [[-38, 2], [-12, -4], [14, 3], [36, -2], [2, 5], [24, -5]]) {
    ctx.beginPath(); ctx.arc(bx + gx, by + gy, 3.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,243,224,0.55)';
  ctx.lineWidth = 4;
  for (let i = 0; i < 3; i++) {
    const wx = bx - 30 + i * 30;
    const sway = Math.sin(time * 1.6 + i * 1.9) * 6;
    ctx.beginPath();
    ctx.moveTo(wx, by - 14);
    ctx.quadraticCurveTo(wx + sway, by - 40, wx - sway, by - 64);
    ctx.stroke();
  }
}

function drawKeycap(ctx, x, y, letter, fill, stroke, color) {
  ctx.font = '700 16px Baloo2, sans-serif';
  const w = Math.ceil(ctx.measureText(letter).width) + 16;
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.roundRect(x, y, w, 20, 5); ctx.fill();
  ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke();
  labelText(ctx, letter, x + w / 2, y + 15, 16, color, 'center');
  return w;
}

export function drawTitle(ctx, W, H, time, state) {
  drawTitleScene(ctx, W, H, time);
  drawTitleHero(ctx, time);
  // title block x48–520 y48–300
  titleText(ctx, 'MIDNIGHT', 48, 150, 96, '#FFF3D6');
  titleText(ctx, 'SLURP', 48, 244, 96, PALETTE.amber);
  const tagline = 'Sling living noodles across the seven-night market.';
  let tagSize = 20;
  ctx.font = `700 ${tagSize}px Baloo2, sans-serif`;
  while (ctx.measureText(tagline).width > 500 && tagSize > 16) {
    tagSize -= 1;
    ctx.font = `700 ${tagSize}px Baloo2, sans-serif`;
  }
  labelText(ctx, tagline, 48, 272, tagSize, PALETTE.cream, 'left');
  // seven lanterns: lit ones count the furthest night reached (live run
  // or any saved run); the seventh burns dawn-jade once a run has seen
  // the dawn, and the label turns into the tagline
  const lit = Math.max(state.maxNightReached || 0, state.runActive ? state.night : 0, state.nightsSurvived,
    ...state.recentRuns.map((r) => r.night || 0), 0);
  for (let i = 0; i < 7; i++) {
    const dawn = i === 6 && lit >= 7;
    drawLantern(ctx, 60 + i * 30, 292, 9, i < lit, 1,
      dawn ? PALETTE.jade : PALETTE.amber, dawn ? '87,230,196' : '255,179,71');
  }
  const runLabel = lit > 0 && lit < 7 ? `${lit}/7 NIGHTS REACHED` : 'SEVEN NIGHTS · ONE DAWN';
  labelText(ctx, runLabel, 282, 298, 16, PALETTE.amber, 'left');
  // menu pills x48–352 y320–524
  MENU_ITEMS.forEach((item, i) => {
    const r = menuItemRect(i);
    const selected = state.menuSel === i;
    const disabled = item.label === 'CONTINUE' && !state.runActive;
    // a disabled pill stays muted even when selected — bright red must
    // always mean "this button works"
    ctx.fillStyle = selected && !disabled ? PALETTE.vermillion : '#0E1130';
    ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 6); ctx.fill();
    ctx.strokeStyle = selected && !disabled ? PALETTE.cream : (disabled ? 'rgba(255,179,71,0.45)' : PALETTE.amber);
    ctx.lineWidth = 2;
    ctx.stroke();
    if (selected) {
      ctx.fillStyle = disabled ? 'rgba(255,243,224,0.55)' : PALETTE.cream;
      ctx.beginPath();
      ctx.moveTo(r.x + 11, r.y + 5);
      ctx.lineTo(r.x + 11, r.y + 15);
      ctx.lineTo(r.x + 19, r.y + 10);
      ctx.closePath();
      ctx.fill();
    }
    // a disabled CONTINUE says why, right on the pill
    labelText(ctx, disabled ? `${item.label} — NO SAVE` : item.label, r.x + 28, r.y + 15, 16,
      disabled ? 'rgba(255,243,224,0.55)' : PALETTE.cream, 'left');
    drawKeycap(ctx, r.x + r.w - 40, r.y, item.key,
      selected && !disabled ? 'rgba(0,0,0,0.30)' : '#1B1B3A',
      selected && !disabled ? PALETTE.cream : (disabled ? 'rgba(255,179,71,0.45)' : PALETTE.amber),
      disabled ? 'rgba(255,243,224,0.55)' : PALETTE.cream);
  });
  // finished runs are recorded in state.recentRuns (the lantern count
  // above reads them) but the title shows no run history panel — the
  // right side stays open sky over the hero stall
  // stat boxes on the counter band
  const stats = [['7', 'NIGHTS'], ['7', 'NOODLES'], ['9', 'SPIRITS'], ['18', 'RECIPES'], ['3', 'BOSSES'], ['32', 'VOICES'], ['27', 'MEDALS'], ['5', 'CHALLENGES']];
  stats.forEach(([num, tag], i) => {
    const x = 48 + i * 117;
    ctx.fillStyle = 'rgba(8,6,18,0.88)';
    ctx.fillRect(x, 530, 109, 56);
    ctx.strokeStyle = PALETTE.amber;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, 531, 107, 54);
    outlinedText(ctx, num, x + 54, 566, 30, PALETTE.amber, 'center');
    labelText(ctx, tag, x + 54, 582, 16, PALETTE.cream, 'center');
  });
  // difficulty modifiers, toggled on the title with [D] / [P]
  const mods = state.modifiers || {};
  labelText(ctx, `MODIFIERS — [D] DROWNER ${mods.drowner ? 'ON' : 'OFF'} · [P] PACIFIST ${mods.pacifist ? 'ON' : 'OFF'}`, 976, 512, 15, PALETTE.lanternHot, 'right');
  // medal unlocks on the title: current chef skin (cycle with [ ]) and
  // the broth charm once 10 medals are banked across finished runs
  const skin = SKINS[state.skinIdx || 0];
  const charm = (state.lifeMedals || 0) >= 10;
  labelText(ctx, `SKIN ${skin.name} [ ] · MEDALS ${state.lifeMedals || 0}/27${charm ? ' · BROTH CHARM +25' : ''}`, 976, 600, 14, PALETTE.jade, 'right');
  // control row
  let cx = 48;
  const controls = [['↑↓', 'CHOOSE'], ['ENTER', 'START'], ['N', 'NEW RUN'], ['M', 'MAP']];
  for (const [key, act] of controls) {
    const kw = drawKeycap(ctx, cx, 602, key, '#0E1130', PALETTE.cream, PALETTE.cream);
    labelText(ctx, act, cx + kw + 8, 617, 16, PALETTE.cream, 'left');
    ctx.font = '700 16px Baloo2, sans-serif';
    cx += kw + 8 + Math.ceil(ctx.measureText(act).width) + 22;
  }
  labelText(ctx, `BEST ${formatScore(state.bestScore)}`, 908, 617, 18, PALETTE.amber, 'right');
  labelText(ctx, 'v1.0', 976, 617, 16, PALETTE.cream, 'right');
  // vignette 8% + grain 2% over everything
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.08)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 0.02;
  ctx.fillStyle = '#FFF3E0';
  for (let i = 0; i < 90; i++) {
    ctx.fillRect((i * 265.3) % W, (i * 173.9) % H, 1.6, 1.6);
  }
  ctx.globalAlpha = 1;
}

export function drawInfo(ctx, W, H, state) {
  ctx.fillStyle = 'rgba(2,4,16,0.88)';
  ctx.fillRect(0, 0, W, H);
  const info = state.info || { title: 'INFO', lines: [] };
  panelChrome(ctx, 162, 110, 700, 420, PALETTE.jade, info.title);
  const many = info.lines.length > 9;
  const gap = many ? 24 : 34;
  const y0 = many ? 182 : 190;
  info.lines.forEach((line, i) => {
    labelText(ctx, line, 192, y0 + i * gap, many ? 17 : 19, PALETTE.cream, 'left');
  });
  outlinedText(ctx, 'ENTER / ESC — BACK', W / 2, 500, 24, PALETTE.amber, 'center');
}

export function drawHowTo(ctx, W, H) {
  ctx.fillStyle = 'rgba(18,18,42,0.94)';
  ctx.fillRect(0, 0, W, H);
  outlinedText(ctx, 'HOW TO SLURP', W / 2, 84, 48, PALETTE.lanternHot, 'center', 6);
  const rows = [
    ['WASD', 'Move the chef around the market'],
    ['CLICK', 'Throw the noodle — only the counter noodle (badge №) catches'],
    ['CLICK AGAIN', 'WHIP the caught ghost — wrong noodle only shoves it'],
    ['HOLD + RELEASE', 'SLING the ghost like a pinball — walls and fire hurt it'],
    ['RIGHT-CLICK', 'REEL a heavy ghost toward you (risky, rewarding)'],
    ['1 – 4', "Swap noodle — wrong noodle can't catch, match the badge №"],
    ['SPACE', 'BROTH SPLASH — golden ring that slows and scalds'],
    ['SHIFT', 'Steam dash — brief invulnerability'],
    ['B / V', 'Mid-night shop: broth refill 100 · sharp noodle +1 DMG 250 (tips)'],
    ['ESC', 'Pause menu — volume + mute inside (progress is kept)'],
  ];
  rows.forEach(([k, v], i) => {
    const y = 130 + i * 38;
    ctx.fillStyle = 'rgba(255,158,74,0.16)';
    ctx.beginPath();
    ctx.roundRect(150, y - 25, 724, 34, 8);
    ctx.fill();
    labelText(ctx, k, 170, y, 18, PALETTE.lanternHot, 'left');
    labelText(ctx, v, 340, y, 16, PALETTE.cream, 'left');
  });
  labelText(ctx, 'Catch a ghost fresh off its spawn or a sharp turn for PERFECT ×1.5 score.', W / 2, 500, 18, PALETTE.amber, 'center');
  labelText(ctx, 'Survive 7 nights, then ENDLESS MIDNIGHT. Draft a recipe after each night.', W / 2, 526, 19, PALETTE.spirit, 'center');
  labelText(ctx, 'If a ghost touches you, a lantern goes out. Lose all three and the stall closes.', W / 2, 552, 17, PALETTE.cream, 'center');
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
    const y = 146 + i * 42;
    ctx.fillStyle = n.glow;
    ctx.beginPath(); ctx.arc(62, y - 6, 11, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#000000'; ctx.lineWidth = 2.5; ctx.stroke();
    labelText(ctx, n.key, 62, y, 15, '#14142B', 'center');
    labelText(ctx, `${n.name} — ${n.tag}`, 86, y - 4, 17, PALETTE.cream, 'left');
    labelText(ctx, n.desc, 86, y + 15, 14, PALETTE.amber, 'left');
  });
  // two short lines inside the panel — the one-liner ran past the
  // panel edge and under the spirits panel
  labelText(ctx, "Wrong noodle can't catch — match the badge №.", 52, 304, 14, PALETTE.jade, 'left');
  labelText(ctx, 'It shudders, the badge pulses, zero damage.', 52, 318, 14, PALETTE.jade, 'left');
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
    '• The badge above a spirit shows its counter noodle key — switch with 1–4 before you throw.',
    '• UDON (1): slow and short, but DMG 3 and a huge knockback. The only whip that cracks the Bun Brute.',
    '• SOMEN (2): the longest, fastest throw — reaches Teapot Imps first and catches the fast Skewer Serpent.',
    '• RAMEN (3): wide catch, holds TWO spirits. The fast, slippery Soda Spirit only stays held in RAMEN curls.',
    '• CELLOPHANE (4): every snag and whip arcs lightning to nearby spirits — made for crowds and Wisps.',
    '• Broth splash (SPACE) slows every spirit; only counter-noodle spirits take damage. Wrong-noodle slings only shove.',
  ];
  lines.forEach((line, i) => {
    labelText(ctx, line, 52, 392 + i * 26, 15, PALETTE.cream, 'left');
  });
  outlinedText(ctx, 'ENTER — back to title', W / 2, 604, 20, PALETTE.lanternHot, 'center', 4);
}

// Pause-screen audio controls: one volume bar + one mute button.
// main.js hit-tests these same rects for clicks and ←/→/M keys.
export function pauseVolumeRect(W) { return { x: W / 2 - 180, y: 428, w: 360, h: 16 }; }
export function pauseMuteRect(W) { return { x: W / 2 - 90, y: 462, w: 180, h: 30 }; }

export function drawPause(ctx, W, H, state) {
  ctx.fillStyle = 'rgba(2,4,16,0.72)';
  ctx.fillRect(0, 0, W, H);
  outlinedText(ctx, 'PAUSED', W / 2, 240, 64, PALETTE.cream, 'center', 8);
  labelText(ctx, `NIGHT ${state.night} · ${nightDef(state.night).name} — your run is safe`, W / 2, 282, 20, PALETTE.spirit, 'center');
  // the run's bookkeeping lives here (and on the draft / game-over
  // screens), not on the gameplay HUD: goals, stalls, recipes, rerolls
  const goals = [state.nightsSurvived >= 1, state.bestChain >= 10, (state.bossesBeaten || 0) >= 1, state.night >= 7, !state.hitThisNight].filter(Boolean).length;
  labelText(ctx, `GOALS ${goals}/5 · STALLS ${state.lives}/3 · RECIPES ${state.ownedRecipes.length}/18 · REROLLS ${state.rerollsLeft} · BEST CHAIN ×${state.bestChain}`, W / 2, 308, 16, PALETTE.amber, 'center');
  labelText(ctx, '[ESC] / [ENTER] — resume', W / 2, 340, 22, PALETTE.amber, 'center');
  labelText(ctx, '[Q] — quit to title (CONTINUE resumes this run)', W / 2, 372, 22, PALETTE.amber, 'center');
  // volume bar: click or ←/→ to set, [M] toggles mute
  const vol = state.audioVolume ?? 1;
  const muted = !!state.audioMuted;
  labelText(ctx, muted ? 'VOLUME — MUTED' : `VOLUME ${Math.round(vol * 100)}%`, W / 2, 418, 17, PALETTE.cream, 'center');
  const vr = pauseVolumeRect(W);
  ctx.fillStyle = 'rgba(255,243,224,0.16)';
  ctx.fillRect(vr.x, vr.y, vr.w, vr.h);
  ctx.fillStyle = muted ? 'rgba(255,90,60,0.5)' : PALETTE.amber;
  ctx.fillRect(vr.x, vr.y, vr.w * vol, vr.h);
  ctx.strokeStyle = PALETTE.cream; ctx.lineWidth = 2;
  ctx.strokeRect(vr.x, vr.y, vr.w, vr.h);
  const mr = pauseMuteRect(W);
  ctx.fillStyle = muted ? PALETTE.vermillion : '#0E1130';
  ctx.beginPath(); ctx.roundRect(mr.x, mr.y, mr.w, mr.h, 7); ctx.fill();
  ctx.strokeStyle = PALETTE.amber; ctx.lineWidth = 2; ctx.stroke();
  labelText(ctx, muted ? '[M] UNMUTE' : '[M] MUTE', W / 2, mr.y + 21, 17, PALETTE.cream, 'center');
  labelText(ctx, '← → volume · click the bar to set', W / 2, 522, 15, 'rgba(255,243,224,0.8)', 'center');
}

export function drawNightIntro(ctx, W, H, night, t, note = null) {
  const nd = nightDef(night);
  const a = Math.min(1, t * 2);
  ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(18,18,42,0.78)';
  ctx.fillRect(0, 0, W, H);
  outlinedText(ctx, `NIGHT ${nd.n}`, W / 2, 258, 40, PALETTE.lantern, 'center', 5);
  outlinedText(ctx, nd.name, W / 2, 330, 72, PALETTE.cream, 'center', 8);
  labelText(ctx, nd.intro, W / 2, 376, 21, PALETTE.spirit, 'center');
  const totalSpirits = nightTotalSpirits(night);
  labelText(ctx, `SERVE ${Math.ceil(totalSpirits * 0.6)} OF ${totalSpirits} SPIRITS (60%) BEFORE DAWN`, W / 2, 406, 19, PALETTE.amber, 'center');
  if (nd.boss) {
    outlinedText(ctx, `BOSS: ${bossDef(nd.boss).name}`, W / 2, 440, 26, PALETTE.vermillion, 'center', 4);
  }
  // a failed night retries through this intro — the reason stays on
  // screen instead of vanishing with the reset
  if (note) labelText(ctx, note, W / 2, nd.boss ? 474 : 440, 19, PALETTE.vermillion, 'center');
  ctx.globalAlpha = 1;
}

export function drawBossIntro(ctx, W, H, bossId, t) {
  const def = bossDef(bossId);
  ctx.fillStyle = 'rgba(30,10,16,0.75)';
  ctx.fillRect(0, 0, W, H);
  const shake = t < 0.4 ? (0.4 - t) * 14 : 0;
  const sx = Math.sin(t * 60) * shake;
  outlinedText(ctx, '⚠ BOSS ⚠', W / 2 + sx, 240, 30, PALETTE.vermillion, 'center', 5);
  outlinedText(ctx, def.name, W / 2 + sx, 316, 64, PALETTE.cream, 'center', 8);
  labelText(ctx, def.desc, W / 2, 362, 20, PALETTE.lanternHot, 'center');
  labelText(ctx, def.phases.map((p) => p.name).join('  →  '), W / 2, 404, 18, PALETTE.spirit, 'center');
}

function drawStamp(ctx, x, y, text, color, angle, size = 22) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.font = `700 ${size}px Baloo2, sans-serif`;
  const w = Math.ceil(ctx.measureText(text).width) + 28, h = size + 16;
  ctx.fillStyle = 'rgba(8,6,18,0.55)';
  ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, 6); ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.fillText(text, 0, size * 0.36);
  ctx.restore();
}

function gradeFor(score) {
  if (score >= 200000) return 'S';
  if (score >= 160000) return 'A';
  if (score >= 100000) return 'B';
  if (score >= 50000) return 'C';
  return 'D';
}

// The 27 medal conditions live in core/state.js (medalCount) — the
// game-over header counts this run's medals from that one source.

export function drawGameOver(ctx, W, H, state, time) {
  ctx.fillStyle = 'rgba(2,4,16,0.85)';
  ctx.fillRect(0, 0, W, H);
  outlinedText(ctx, 'THE STALL CLOSES', W / 2, 88, 64, PALETTE.vermillion, 'center');
  labelText(ctx, `MIDNIGHT SLURP · RUN REPORT · NIGHT ${state.night} · ${nightDef(state.night).name} · SEED ${state.seed ?? 20261202}`, W / 2, 120, 20, PALETTE.cream, 'center');
  labelText(ctx, 'FINAL SCORE', W / 2, 156, 22, PALETTE.amber, 'center');
  outlinedText(ctx, formatScore(state.score), W / 2, 232, 80, PALETTE.amber, 'center');
  if (state.score >= state.bestScore && state.score > 0) {
    drawStamp(ctx, W / 2 - 300, 205, '★ NEW RECORD!', PALETTE.vermillion, -0.14);
  }
  drawStamp(ctx, W / 2 + 300, 205, `GRADE ${gradeFor(state.score)}`, PALETTE.amber, 0.12);
  // NIGHTS SURVIVED strip — the 7-night map folded into the game-over
  // screen. Cleared cells count nights actually cleared this run; a
  // boss-rush run jumps to night 3, so it marks nothing cleared.
  const total = NIGHTS.length;
  const rush = state.mode === 'bossrush';
  const survived = rush ? 0 : state.nightsSurvived;
  const pct = Math.min(100, Math.round((survived / total) * 100)); // endless runs pass 7
  const px = W / 2 - 380, py = 252, pw = 760, ph = 78;
  panelChrome(ctx, px, py, pw, ph, PALETTE.amber, rush ? 'BOSS RUSH' : 'NIGHTS SURVIVED');
  const cellW = 72, gap = 8, cellsW = total * cellW + (total - 1) * gap;
  const cx0 = px + (pw - cellsW - 150) / 2;
  for (let i = 0; i < total; i++) {
    const cx = cx0 + i * (cellW + gap), cy = py + 34;
    const cleared = i < survived, failed = i === state.night - 1 && !cleared;
    ctx.fillStyle = cleared ? 'rgba(87,230,196,0.18)' : failed ? 'rgba(230,57,70,0.25)' : 'rgba(255,243,224,0.06)';
    ctx.fillRect(cx, cy, cellW, 34);
    ctx.strokeStyle = cleared ? PALETTE.jade : failed ? PALETTE.vermillion : 'rgba(255,243,224,0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(cx, cy, cellW, 34);
    labelText(ctx, `${cleared ? '✓' : failed ? '✕' : '░'} N${i + 1}`, cx + cellW / 2, cy + 23, 17,
      cleared ? PALETTE.jade : failed ? PALETTE.vermillion : PALETTE.cream, 'center');
  }
  outlinedText(ctx, rush ? `N${state.night}` : `${survived}/${total} · ${pct}%`, px + pw - 75, py + 60, 24, PALETTE.amber, 'center');
  const mm = String(Math.floor(state.runTime / 60)).padStart(2, '0');
  const ss = String(Math.floor(state.runTime % 60)).padStart(2, '0');
  const stats = [
    // strip counts cleared nights; this box counts the night reached
    ['REACHED', state.night > total ? `N${state.night} ∞` : `N${state.night}/${total}`],
    ['BEST CHAIN', String(state.bestChain)],
    ['SLURPED', formatScore(state.spiritsSlurped)],
    ['RECIPES', `${state.ownedRecipes.length}/${RECIPES.length}`],
    ['TIPS EARNED', formatScore(state.runTips)],
    ['FRENZIES', String(state.frenzies)],
    ['WHIPS', formatScore(state.whips)],
    ['TIME', `${mm}:${ss}`],
  ];
  stats.forEach(([k, v], i) => {
    const x = W / 2 - 380 + (i % 4) * 194, y = 344 + Math.floor(i / 4) * 72;
    panelChrome(ctx, x, y, 182, 64, PALETTE.amber);
    labelText(ctx, k, x + 91, y + 24, 14, PALETTE.amber, 'center');
    outlinedText(ctx, v, x + 91, y + 54, 28, PALETTE.cream, 'center');
  });
  // SCORE BY NIGHT chart: bars derive from the score recorded at each
  // night's start, so they always sum to FINAL SCORE and the score a
  // night opened with is the bar's own left edge. Last bar (current
  // night) in red. Value labels share one baseline above the tallest
  // bar, each centred on its column; the header carries the total.
  const starts = state.nightStartScores || [];
  const bars = [];
  for (let i = 0; i < starts.length; i++) {
    if (starts[i] == null) continue;
    const end = (i + 1 < starts.length && starts[i + 1] != null) ? starts[i + 1] : state.score;
    bars.push({ n: i + 1, v: Math.max(0, end - starts[i]) });
  }
  panelChrome(ctx, 132, 492, 400, 84, PALETTE.amber, 'SCORE BY NIGHT');
  labelText(ctx, `MEDALS ${medalCount(state)}/27`, 332, 516, 16, PALETTE.cream, 'center');
  labelText(ctx, `= ${formatScore(state.score)}`, 518, 516, 16, PALETTE.amber, 'right');
  if (bars.length) {
    const maxV = Math.max(...bars.map((b) => b.v));
    const slotW = 368 / 7;
    const baseY = 560, maxH = 20;
    bars.forEach((b, i) => {
      const bx = 148 + (b.n - 1) * slotW + 6, bw = slotW - 12;
      const bh = Math.max(4, (b.v / maxV) * maxH);
      ctx.fillStyle = i === bars.length - 1 ? PALETTE.vermillion : PALETTE.amber;
      ctx.fillRect(bx, baseY - bh, bw, bh);
      ctx.strokeStyle = '#000000'; ctx.lineWidth = 1.5;
      ctx.strokeRect(bx, baseY - bh, bw, bh);
      labelText(ctx, formatScore(b.v), bx + bw / 2, 534, 10, PALETTE.cream, 'center');
      labelText(ctx, `N${b.n}`, bx + bw / 2, 572, 10, PALETTE.cream, 'center');
    });
  }
  // SPECIES SLURPED: the nine types, lit once slurped this run — and
  // under them the three bosses: felled, seen, or still unknown
  const slurped = state.slurpedTypes || [];
  const bossesBeaten = state.bossesBeaten || 0;
  panelChrome(ctx, 548, 492, 344, 84, PALETTE.jade, `SPECIES SLURPED ${slurped.length}/9`);
  labelText(ctx, `BOSSES ${bossesBeaten}/3`, 878, 516, 16, PALETTE.cream, 'right');
  Object.values(SPIRIT_TYPES).forEach((sp, i) => {
    const cx = 576 + i * 36, cy = 534;
    const got = slurped.includes(sp.id);
    ctx.save();
    if (!got) ctx.globalAlpha = 0.25;
    ctx.fillStyle = sp.color;
    ctx.beginPath();
    ctx.arc(cx, cy - 4, 10, Math.PI, 0);
    ctx.lineTo(cx + 10, cy + 5);
    ctx.lineTo(cx + 5, cy + 2);
    ctx.lineTo(cx, cy + 6);
    ctx.lineTo(cx - 5, cy + 2);
    ctx.lineTo(cx - 10, cy + 5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#000000'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#14142B';
    ctx.beginPath();
    ctx.arc(cx - 4, cy - 4, 1.8, 0, Math.PI * 2);
    ctx.arc(cx + 4, cy - 4, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
  ['wok', 'feast', 'order'].forEach((id, i) => {
    const def = bossDef(id);
    const felled = i < bossesBeaten;
    const seen = state.night >= def.night;
    const bx = 560 + i * 108, by = 546;
    ctx.fillStyle = 'rgba(255,243,224,0.06)';
    ctx.fillRect(bx, by, 104, 24);
    ctx.strokeStyle = felled ? PALETTE.jade : seen ? PALETTE.amber : 'rgba(255,243,224,0.35)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx, by, 104, 24);
    ctx.fillStyle = def.color;
    ctx.beginPath(); ctx.arc(bx + 12, by + 12, 7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#000000'; ctx.lineWidth = 1.5; ctx.stroke();
    labelText(ctx, def.name.replace('THE ', '').replace('RAVENOUS ', '').replace('STALE ', '').replace('LAST ', ''), bx + 24, by + 17, 13, PALETTE.cream, 'left');
    labelText(ctx, felled ? '✓ FELLED' : seen ? 'SEEN' : '??', bx + 98, by + 16, 11,
      felled ? PALETTE.jade : seen ? PALETTE.amber : 'rgba(255,243,224,0.55)', 'right');
  });
  // one-line run summary — the brag line, copyable with [C]
  labelText(ctx, `NIGHT ${state.night} · STYLE ${state.styleBest || 'C'} · ${formatScore(state.score)} · [C] COPY`, W / 2, 582, 15, PALETTE.lanternHot, 'center');
  // three keycap buttons
  const buttons = [['RUN AGAIN', 'ENTER'], ['RETRY NIGHT', 'R'], ['MENU', 'ESC']];
  buttons.forEach(([label, key], i) => {
    const x = 181 + i * 226, y = 588;
    ctx.fillStyle = 'rgba(8,6,18,0.92)';
    ctx.beginPath(); ctx.roundRect(x, y, 210, 32, 8); ctx.fill();
    ctx.strokeStyle = PALETTE.amber; ctx.lineWidth = 2; ctx.stroke();
    labelText(ctx, label, x + 14, y + 21, 16, PALETTE.cream, 'left');
    ctx.font = '700 16px Baloo2, sans-serif';
    const kw = Math.ceil(ctx.measureText(key).width) + 16;
    drawKeycap(ctx, x + 210 - kw - 8, y + 6, key, '#1B1B3A', PALETTE.cream, PALETTE.cream);
  });
  labelText(ctx, `SEED ${state.seed ?? 20261202}`, W - 16, 634, 12, 'rgba(255,179,71,0.85)', 'right');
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
  if (state.endless && state.runActive) {
    // dawn is reached but the run is still alive: ENTER dives into
    // ENDLESS MIDNIGHT (nights keep coming, score runs on), ESC banks
    // the win and returns to title
    if (Math.floor(time * 1.6) % 2 === 0) {
      outlinedText(ctx, 'ENTER — ENDLESS MIDNIGHT ∞', W / 2, 530, 30, PALETTE.spirit, 'center', 5);
    }
    labelText(ctx, 'ESC — finish at dawn', W / 2, 566, 18, PALETTE.cream, 'center');
  } else if (Math.floor(time * 1.6) % 2 === 0) {
    outlinedText(ctx, 'PRESS ENTER TO PLAY AGAIN', W / 2, 540, 30, PALETTE.spirit, 'center', 5);
  }
}
