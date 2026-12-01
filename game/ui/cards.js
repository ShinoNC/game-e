// ui/cards.js — recipe draft cards: three named cards between nights,
// picked with 1/2/3 or a click. Each card: name, icon, effect, flavour.

import { PALETTE } from '../engine/palette.js';
import { outlinedText, labelText } from '../engine/text.js';

export function cardRects(W, H) {
  const cw = 264, ch = 330, gap = 26;
  const total = cw * 3 + gap * 2;
  const x0 = (W - total) / 2;
  const y = (H - ch) / 2 + 26;
  return [0, 1, 2].map((i) => ({ x: x0 + i * (cw + gap), y, w: cw, h: ch }));
}

function drawIcon(ctx, icon, x, y, r) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = PALETTE.lanternHot;
  ctx.fillStyle = PALETTE.lanternHot;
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
      ctx.beginPath();
      ctx.arc(0, 0, r, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath(); ctx.moveTo(-r, -r * 0.2); ctx.lineTo(r, -r * 0.2); ctx.stroke();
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

function wrapText(ctx, text, x, y, maxW, lineH, size, color, align = 'center') {
  ctx.font = `700 ${size}px SlurpSans, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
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

export function drawDraft(ctx, choices, W, H, hover = -1, time = 0) {
  ctx.fillStyle = 'rgba(18,18,42,0.72)';
  ctx.fillRect(0, 0, W, H);
  outlinedText(ctx, 'TONIGHT’S RECIPE', W / 2, 96, 44, PALETTE.lanternHot, 'center', 6);
  labelText(ctx, 'Pick one — press 1, 2 or 3, or click a card', W / 2, 128, 18, PALETTE.cream, 'center');
  const rects = cardRects(W, H);
  choices.forEach((r, i) => {
    const rect = rects[i];
    const lift = hover === i ? -10 : 0;
    const y = rect.y + lift;
    ctx.fillStyle = hover === i ? '#3A2A4E' : '#241E3E';
    ctx.beginPath();
    ctx.roundRect(rect.x, y, rect.w, rect.h, 16);
    ctx.fill();
    ctx.strokeStyle = hover === i ? PALETTE.lanternHot : PALETTE.lantern;
    ctx.lineWidth = hover === i ? 4 : 2.5;
    ctx.stroke();
    // key badge
    ctx.fillStyle = PALETTE.vermillion;
    ctx.beginPath();
    ctx.arc(rect.x + 30, y + 30, 17, 0, Math.PI * 2);
    ctx.fill();
    labelText(ctx, String(i + 1), rect.x + 30, y + 38, 20, PALETTE.cream, 'center');
    drawIcon(ctx, r.icon, rect.x + rect.w / 2, y + 92, 30);
    outlinedText(ctx, r.name, rect.x + rect.w / 2, y + 156, 24, PALETTE.cream, 'center', 4);
    wrapText(ctx, r.desc, rect.x + rect.w / 2, y + 192, rect.w - 36, 22, 17, PALETTE.spirit);
    ctx.fillStyle = 'rgba(255,158,74,0.5)';
    ctx.fillRect(rect.x + 26, y + rect.h - 78, rect.w - 52, 2);
    wrapText(ctx, `“${r.flavor}”`, rect.x + rect.w / 2, y + rect.h - 52, rect.w - 36, 20, 15, PALETTE.lanternHot);
  });
}

export function draftPickAt(choices, W, H, mx, my) {
  const rects = cardRects(W, H);
  for (let i = 0; i < choices.length; i++) {
    const r = rects[i];
    if (mx >= r.x && mx <= r.x + r.w && my >= r.y - 10 && my <= r.y + r.h) return i;
  }
  return -1;
}
