// ui/cards.js — recipe draft screen: short header, three big-icon
// rarity cards (name · one effect line · price), a one-line cookbook
// strip and a one-line set-progress strip. Decision info only — the
// pick reads in three seconds.

import { PALETTE } from '../engine/palette.js';
import { outlinedText, labelText, panelChrome, formatScore } from '../engine/text.js';
import { setProgress, recipeById, setOf, draftCost } from '../content/recipes.js';
import { nightDef, NIGHTS } from '../content/nights.js';
import { bossDef } from '../content/bosses.js';

const RARITY_COLOR = { COMMON: '#B8C4D8', RARE: '#57E6C4', EPIC: '#FFB347' };

export function cardRects() {
  return [32, 360, 688].map((x) => ({ x, y: 96, w: 304, h: 296 }));
}

export function drawIcon(ctx, icon, x, y, r, color = PALETTE.amber) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  switch (icon) {
    case 'flame':
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.quadraticCurveTo(r * 0.8, -r * 0.1, r * 0.5, r * 0.6);
      ctx.quadraticCurveTo(r * 0.2, r, 0, r);
      ctx.quadraticCurveTo(-r * 0.6, r * 0.7, -r * 0.5, 0);
      ctx.quadraticCurveTo(-r * 0.4, -r * 0.5, 0, -r);
      ctx.fill();
      break;
    case 'bowl':
      // small serving bowl: rim line, curved body, two steam wisps
      ctx.beginPath();
      ctx.arc(0, -r * 0.1, r, 0.12 * Math.PI, 0.88 * Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath(); ctx.moveTo(-r, -r * 0.1); ctx.lineTo(r, -r * 0.1); ctx.stroke();
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-r * 0.35, -r * 0.35);
      ctx.quadraticCurveTo(-r * 0.5, -r * 0.7, -r * 0.35, -r * 1.0);
      ctx.moveTo(r * 0.3, -r * 0.35);
      ctx.quadraticCurveTo(r * 0.45, -r * 0.7, r * 0.3, -r * 1.0);
      ctx.stroke();
      break;
    case 'coil':
      ctx.beginPath();
      for (let i = 0; i < 3; i++) ctx.arc(0, -r * 0.4 + i * r * 0.4, r * 0.55, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case 'shield':
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r * 0.8, -r * 0.5);
      ctx.lineTo(r * 0.8, r * 0.2);
      ctx.quadraticCurveTo(r * 0.8, r * 0.8, 0, r);
      ctx.quadraticCurveTo(-r * 0.8, r * 0.8, -r * 0.8, r * 0.2);
      ctx.lineTo(-r * 0.8, -r * 0.5);
      ctx.closePath();
      ctx.fill();
      break;
    case 'star':
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
        const rr = i % 2 ? r * 0.45 : r;
        const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
        i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      break;
    case 'heart':
      ctx.beginPath();
      ctx.moveTo(0, r * 0.8);
      ctx.bezierCurveTo(-r * 1.2, -r * 0.1, -r * 0.5, -r, 0, -r * 0.35);
      ctx.bezierCurveTo(r * 0.5, -r, r * 1.2, -r * 0.1, 0, r * 0.8);
      ctx.fill();
      break;
    case 'flash':
      ctx.beginPath();
      ctx.moveTo(r * 0.25, -r);
      ctx.lineTo(-r * 0.55, r * 0.15);
      ctx.lineTo(-r * 0.05, r * 0.15);
      ctx.lineTo(-r * 0.25, r);
      ctx.lineTo(r * 0.55, -r * 0.15);
      ctx.lineTo(r * 0.05, -r * 0.15);
      ctx.closePath();
      ctx.fill();
      break;
    default:
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2);
      ctx.fill();
  }
  ctx.restore();
}

function wrapText(ctx, text, x, y, maxW, lineH, size, color) {
  ctx.font = `700 ${size}px Baloo2, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  const words = text.split(' ');
  let line = '';
  let ly = y;
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, ly);
      line = w;
      ly += lineH;
    } else line = test;
  }
  if (line) ctx.fillText(line, x, ly);
  return ly;
}

export function drawDraft(ctx, state, W, H, hover = -1, time = 0) {
  const choices = state.draftChoices;
  ctx.fillStyle = 'rgba(2,4,16,0.9)';
  ctx.fillRect(0, 0, W, H);
  labelText(ctx, 'MIDNIGHT SLURP', 24, 38, 16, PALETTE.cream, 'left');
  outlinedText(ctx, 'TONIGHT’S RECIPE', W / 2, 58, 40, PALETTE.amber, 'center');
  // draft runs after a cleared night: state.night is the night just beaten
  // (endless nights keep counting past 7 — nightDef builds them on the fly).
  // Short header: where you are headed, nothing else.
  const nextNight = state.night + 1;
  const nextDef = nightDef(nextNight);
  const bossNote = nextDef.boss ? ` · BOSS: ${bossDef(nextDef.boss).name}` : '';
  labelText(ctx, `NEXT: NIGHT ${nextNight} · ${nextDef.name}${bossNote}`, W / 2, 82, 17, PALETTE.cream, 'center');
  // the purse, top-right: what you can spend and what a reroll costs
  labelText(ctx, `TIPS ${formatScore(state.tips)}`, W - 24, 38, 20, PALETTE.amber, 'right');
  if (state.rerollsLeft > 0) labelText(ctx, 'REROLL [X] 150', W - 24, 60, 14, PALETTE.cream, 'right');
  const rects = cardRects();
  choices.forEach((r, i) => {
    const rect = rects[i];
    const lift = hover === i ? -8 : 0;
    const y = rect.y + lift;
    const accent = RARITY_COLOR[r.rarity] || PALETTE.amber;
    const cost = draftCost(r, state.nightsSurvived);
    const affordable = state.tips >= cost;
    panelChrome(ctx, rect.x, y, rect.w, rect.h, accent);
    if (!affordable) {
      ctx.fillStyle = 'rgba(2,4,16,0.45)';
      ctx.fillRect(rect.x + 5, y + 5, rect.w - 10, rect.h - 10);
    }
    if (hover === i) {
      ctx.strokeStyle = PALETTE.cream;
      ctx.lineWidth = 2;
      ctx.strokeRect(rect.x + 9, y + 9, rect.w - 18, rect.h - 18);
    }
    labelText(ctx, r.rarity, rect.x + 18, y + 34, 18, accent, 'left');
    labelText(ctx, `${formatScore(cost)} TIPS`, rect.x + rect.w - 18, y + 34, 18, affordable ? PALETTE.amber : PALETTE.vermillion, 'right');
    // the icon is the card's face — big enough to read at a glance
    drawIcon(ctx, r.icon, rect.x + rect.w / 2, y + 104, 42);
    // set tag + milestone chip: what this pick does for its set
    const set = setOf(r.id);
    if (set) {
      const have = set.members.filter((m) => state.ownedRecipes.includes(m)).length;
      const chipText = have + 1 >= set.members.length ? `★ SET BONUS · ${set.tag}`
        : have + 1 === 2 ? `★ 2PC BONUS · ${set.tag}` : `${set.tag} ${have + 1}/3`;
      ctx.font = '700 14px Baloo2, sans-serif';
      const chipW = Math.ceil(ctx.measureText(chipText).width) + 20;
      ctx.fillStyle = have + 1 >= 2 ? PALETTE.jade : 'rgba(255,243,224,0.14)';
      ctx.beginPath(); ctx.roundRect(rect.x + rect.w / 2 - chipW / 2, y + 152, chipW, 20, 10); ctx.fill();
      ctx.strokeStyle = '#000000'; ctx.lineWidth = 1.5; ctx.stroke();
      labelText(ctx, chipText, rect.x + rect.w / 2, y + 167, 14, have + 1 >= 2 ? '#14142B' : PALETTE.cream, 'center');
    }
    outlinedText(ctx, r.name, rect.x + rect.w / 2, y + 202, 32, PALETTE.cream, 'center');
    // one short effect line (wraps to two only for the longest descs)
    wrapText(ctx, r.desc, rect.x + rect.w / 2, y + 228, rect.w - 40, 20, 17, PALETTE.jade);
    // TAKE IT button — locked and labelled when the purse cannot pay
    const by = y + rect.h - 44;
    ctx.fillStyle = affordable ? PALETTE.vermillion : 'rgba(255,243,224,0.14)';
    ctx.fillRect(rect.x + 52, by, rect.w - 104, 30);
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 2;
    ctx.strokeRect(rect.x + 52, by, rect.w - 104, 30);
    labelText(ctx, affordable ? `[TAKE IT ${i + 1}]` : 'NOT ENOUGH TIPS', rect.x + rect.w / 2, by + 21, 17,
      affordable ? PALETTE.cream : PALETTE.vermillion, 'center');
    if (!affordable) {
      // sits between the rarity/cost row and the icon — clear of the
      // recipe name below it
      labelText(ctx, `NEED ${formatScore(cost - state.tips)} MORE TIPS`, rect.x + rect.w / 2, y + 56, 17, PALETTE.vermillion, 'center');
    }
  });
  // COOKBOOK strip y412–456: one line — count left, latest cooks right
  panelChrome(ctx, 32, 412, 960, 44, PALETTE.jade);
  labelText(ctx, `COOKBOOK ${state.ownedRecipes.length}/18 → ${state.ownedRecipes.length + 1}/18`, 48, 440, 18, PALETTE.jade, 'left');
  const ownedNames = state.ownedRecipes.slice(-6).map((id) => recipeById(id).name).join(' · ');
  labelText(ctx, ownedNames || 'nothing cooked yet', 976, 440, 16, PALETTE.cream, 'right');
  // SET progress y464–520: one strip, three clusters — set name, three
  // dots (filled = cooked), and the next milestone's bonus in words.
  panelChrome(ctx, 32, 464, 960, 56, PALETTE.amber);
  setProgress(state.ownedRecipes).forEach((s, i) => {
    const x = 48 + i * 320;
    labelText(ctx, s.name, x, 488, 16, s.complete ? PALETTE.jade : PALETTE.amber, 'left');
    for (let d = 0; d < 3; d++) {
      ctx.beginPath();
      ctx.arc(x + 8 + d * 20, 502, 6, 0, Math.PI * 2);
      if (d < s.have) { ctx.fillStyle = PALETTE.jade; ctx.fill(); }
      ctx.strokeStyle = PALETTE.cream; ctx.lineWidth = 1.5; ctx.stroke();
    }
    const next = s.complete ? '★ ACTIVE' : s.twoPiece ? `3pc: ${s.bonus}` : `2pc: ${s.bonus2}`;
    labelText(ctx, next, x + 72, 507, 15, s.complete ? PALETTE.jade : PALETTE.cream, 'left');
  });
  // SKIP button (y578–606, click zone matches main.js) + footer hint
  ctx.fillStyle = 'rgba(87,230,196,0.16)';
  ctx.fillRect(W / 2 - 150, 578, 300, 28);
  ctx.strokeStyle = PALETTE.jade;
  ctx.lineWidth = 2;
  ctx.strokeRect(W / 2 - 150, 578, 300, 28);
  labelText(ctx, '[S] SKIP — TAKE 50 TIPS', W / 2, 598, 16, PALETTE.jade, 'center');
  labelText(ctx, `1–3 or CLICK — take recipe${state.rerollsLeft > 0 ? ' · X — reroll (150 tips)' : ''}`, W / 2, 628, 15, 'rgba(255,243,224,0.85)', 'center');
  labelText(ctx, `SEED ${state.seed ?? 20261202}`, W - 16, 628, 13, 'rgba(255,179,71,0.85)', 'right');
}

export function draftPickAt(choices, W, H, mx, my) {
  const rects = cardRects();
  for (let i = 0; i < choices.length; i++) {
    const r = rects[i];
    if (mx >= r.x && mx <= r.x + r.w && my >= r.y - 8 && my <= r.y + r.h) return i;
  }
  return -1;
}
