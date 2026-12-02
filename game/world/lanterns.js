// world/lanterns.js — two parallax layers of paper lanterns strung over
// the market, swaying gently. The warm light source of the whole scene.

import { PALETTE, withAlpha } from '../engine/palette.js';
import { traceRoughEllipse, traceRoughRect, inkStroke, roughLine, watercolor } from '../engine/ink.js';

export class LanternStrings {
  constructor(rng) {
    this.strings = [];
    for (let layer = 0; layer < 2; layer++) {
      const y = layer === 0 ? 96 : 140;
      const count = layer === 0 ? 9 : 7;
      const items = [];
      for (let i = 0; i < count; i++) {
        items.push({
          x: 40 + i * (944 / (count - 1)) + rng.range(-12, 12),
          sag: rng.range(10, 26),
          size: layer === 0 ? rng.range(9, 13) : rng.range(13, 19),
          phase: rng.next() * Math.PI * 2,
          hue: rng.chance(0.72) ? 'orange' : 'red',
        });
      }
      this.strings.push({ y, layer, items });
    }
  }

  // world positions of every lantern this frame — the market draws a
  // light pool on the ground under each one
  positions(time) {
    const out = [];
    for (const s of this.strings) {
      for (const it of s.items) {
        const sway = Math.sin(time * 0.9 + it.phase) * 3;
        out.push({
          x: it.x + sway,
          y: s.y - 18 + it.sag * 0.4 + it.size,
          size: it.size,
          layer: s.layer,
          flicker: 0.88 + 0.12 * Math.sin(time * 7 + it.phase * 3),
        });
      }
    }
    return out;
  }

  draw(ctx, time) {
    for (const s of this.strings) {
      // far string reads smaller and dimmer — the depth cue between the
      // two layers
      ctx.globalAlpha = s.layer === 0 ? 0.62 : 1;
      // wire with sag between anchors — hand-strung, wobbling
      let wx = -10, wy = s.y - 26;
      s.items.forEach((it, ii) => {
        roughLine(ctx, wx, wy, it.x - 40, s.y - 26 + it.sag, { color: 'rgba(20,20,43,0.85)', width: 2, salt: 230 + s.layer * 20 + ii, taper: false });
        roughLine(ctx, it.x - 40, s.y - 26 + it.sag, it.x, s.y - 18 + it.sag * 0.4, { color: 'rgba(20,20,43,0.85)', width: 2, salt: 231 + s.layer * 20 + ii, taper: false });
        wx = it.x; wy = s.y - 18 + it.sag * 0.4;
      });
      roughLine(ctx, wx, wy, 1034, s.y - 26, { color: 'rgba(20,20,43,0.85)', width: 2, salt: 232 + s.layer * 20, taper: false });
      s.items.forEach((it, ii) => {
        const sway = Math.sin(time * 0.9 + it.phase) * 3;
        const x = it.x + sway;
        const y = s.y - 18 + it.sag * 0.4 + it.size;
        const flicker = 0.88 + 0.12 * Math.sin(time * 7 + it.phase * 3);
        const salt = 240 + s.layer * 20 + ii;
        // glow
        ctx.fillStyle = withAlpha(it.hue === 'red' ? '#E63946' : '#FF9E4A', 0.14 * flicker);
        ctx.beginPath();
        ctx.arc(x, y, it.size * 2.6, 0, Math.PI * 2);
        ctx.fill();
        // body — paper lantern washed in watercolor, inked rim
        const body = (st) => traceRoughEllipse(ctx, x, y, it.size * 0.82, it.size, { salt: st });
        watercolor(ctx, body, it.hue === 'red' ? '#E63946' : '#FF9E4A', { cx: x, cy: y - it.size * 0.2, r: it.size * 1.2, salt });
        // hot core where the flame sits
        ctx.fillStyle = 'rgba(255,209,102,0.55)';
        traceRoughEllipse(ctx, x, y - it.size * 0.15, it.size * 0.4, it.size * 0.5, { salt: salt + 1 });
        ctx.fill();
        inkStroke(ctx, body, 'rgba(60,20,10,0.8)', 1.8, { salt });
        // ribs
        for (const fx of [-0.5, 0, 0.5]) {
          inkStroke(ctx, (st) => traceRoughEllipse(ctx, x + fx * it.size * 0.5, y, it.size * 0.3, it.size * 0.95, { salt: st }), 'rgba(120,40,20,0.45)', 1, { salt: salt + 2 });
        }
        // caps + tassel
        ctx.fillStyle = '#7A2E1D';
        traceRoughRect(ctx, x - 4, y - it.size - 3, 8, 4, { salt, amp: 0.5 });
        ctx.fill();
        traceRoughRect(ctx, x - 4, y + it.size - 1, 8, 4, { salt: salt + 1, amp: 0.5 });
        ctx.fill();
        roughLine(ctx, x, y + it.size + 3, x + sway * 0.4, y + it.size + 11, { color: '#FFD166', width: 1.6, salt });
      });
      ctx.globalAlpha = 1;
    }
  }
}
