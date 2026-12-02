// engine/text.js — arcade text helpers: Bebas Neue display lettering with
// the house outline rule (stroke = max(4px, 0.28 × size), drawn before the
// fill), Baloo 2 labels, panel chrome, hard sprite shadows, hand-drawn
// vector score numerals, and the WCAG contrast guard for the HUD audit.

import { traceRoughRect, traceRoughPoly, inkStroke, roughLine, wob } from './ink.js';

export function outlinedText(ctx, text, x, y, size, fill, align = 'center', lineWidth = 0) {
  ctx.font = `${size}px BebasNeue, sans-serif`;
  ctx.textAlign = align;
  ctx.lineWidth = lineWidth || Math.max(4, size * 0.28);
  ctx.strokeStyle = '#000000';
  ctx.lineJoin = 'round';
  // double-struck ink: a soft offset pass under the firm outline, the
  // way a hand goes over a letter twice — same size, same contrast
  const [ox, oy] = wob(x, y, 0.8, 301);
  ctx.save();
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = (lineWidth || Math.max(4, size * 0.28)) * 1.2;
  ctx.strokeText(text, ox, oy);
  ctx.restore();
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

export function labelText(ctx, text, x, y, size, fill, align = 'left') {
  ctx.font = `700 ${size}px Baloo2, sans-serif`;
  ctx.textAlign = align;
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

// Panel chrome: near-black fill, 3px black border, 2px accent inset,
// optional 18px header with a 2px underline. The fill stays flat and
// dark (contrast untouched); only the borders wobble like ruled ink.
export function panelChrome(ctx, x, y, w, h, accent = '#FFB347', header = null) {
  ctx.fillStyle = 'rgba(8,6,18,0.95)';
  ctx.fillRect(x, y, w, h);
  const salt = 310 + Math.round(x + y) % 50;
  inkStroke(ctx, (s) => traceRoughRect(ctx, x + 1.5, y + 1.5, w - 3, h - 3, { salt: s, amp: 0.9 }), '#000000', 3, { salt });
  inkStroke(ctx, (s) => traceRoughRect(ctx, x + 5, y + 5, w - 10, h - 10, { salt: s, amp: 0.8 }), accent, 2, { salt: salt + 1 });
  if (header) {
    labelText(ctx, header, x + 14, y + 24, 18, accent, 'left');
    roughLine(ctx, x + 14, y + 31, x + w - 14, y + 31, { color: accent, width: 2, salt: salt + 2, taper: false });
  }
}

// Hard sprite shadow: a parallelogram skewed 30°, 1.8× the sprite height.
export function hardShadow(ctx, x, y, w, h) {
  const len = h * 1.8;
  const dx = len * Math.cos(Math.PI / 6);
  const dy = len * Math.sin(Math.PI / 6) * 0.35;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  traceRoughPoly(ctx, [[x - w / 2, y], [x + w / 2, y], [x + w / 2 + dx, y + dy], [x - w / 2 + dx, y + dy]], { closed: true, salt: 320 });
  ctx.fill();
}

export function barMeter(ctx, x, y, w, h, frac, color) {
  ctx.fillStyle = 'rgba(255,243,224,0.14)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
  inkStroke(ctx, (s) => traceRoughRect(ctx, x, y, w, h, { salt: s, amp: 0.6 }), '#000000', 1.5, { salt: 321 });
}

// Hand-drawn vector numerals (seven-segment style strokes) for the score,
// so digits read as arcade cabinet lettering, not a system font.
const SEG = {
  '0': [1, 1, 1, 1, 1, 1, 0], '1': [0, 1, 1, 0, 0, 0, 0], '2': [1, 1, 0, 1, 1, 0, 1],
  '3': [1, 1, 1, 1, 0, 0, 1], '4': [0, 1, 1, 0, 0, 1, 1], '5': [1, 0, 1, 1, 0, 1, 1],
  '6': [1, 0, 1, 1, 1, 1, 1], '7': [1, 1, 1, 0, 0, 0, 0], '8': [1, 1, 1, 1, 1, 1, 1],
  '9': [1, 1, 1, 1, 0, 1, 1], ',': [0, 0, 0, 0, 0, 0, 0],
};

export function drawVectorNumber(ctx, value, x, y, h, color, align = 'right') {
  const s = String(value);
  const w = h * 0.58;
  const gap = h * 0.14;
  const totalW = s.length * w + (s.length - 1) * gap;
  let cx = align === 'right' ? x - totalW : align === 'center' ? x - totalW / 2 : x;
  const segW = Math.max(2.5, h * 0.11);
  const t = h * 0.06;
  let ci = 0;
  for (const ch of s) {
    if (ch === ',') {
      roughLine(ctx, cx + w * 0.6, y - t, cx + w * 0.35, y + h * 0.08, { color, width: segW, salt: 330 + ci, amp: 0.5 });
    } else {
      const seg = SEG[ch] || SEG['0'];
      const pts = [
        [cx + t, y - h, cx + w - t, y - h],            // top
        [cx + w, y - h + t, cx + w, y - h / 2 - t],    // upper right
        [cx + w, y - h / 2 + t, cx + w, y - t],        // lower right
        [cx + t, y, cx + w - t, y],                    // bottom
        [cx, y - h / 2 + t, cx, y - t],                // lower left
        [cx, y - h + t, cx, y - h / 2 - t],            // upper left
        [cx + t, y - h / 2, cx + w - t, y - h / 2],    // middle
      ];
      seg.forEach((on, i) => { if (on) roughLine(ctx, pts[i][0], pts[i][1], pts[i][2], pts[i][3], { color, width: segW, salt: 330 + ci * 7 + i, amp: 0.5 }); });
    }
    cx += w + gap;
    ci++;
  }
  return totalW;
}

export function formatScore(n) {
  return String(Math.floor(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

// WCAG relative luminance + contrast ratio, for the HUD readability audit.
export function luminance(hex) {
  const n = parseInt(hex.slice(1), 16);
  const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  return 0.2126 * f((n >> 16) & 255) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255);
}

export function contrastRatio(a, b) {
  const la = luminance(a), lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
