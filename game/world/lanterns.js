// world/lanterns.js — two parallax layers of paper lanterns strung over
// the market, swaying gently. The warm light source of the whole scene.

import { PALETTE, withAlpha } from '../engine/palette.js';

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
      // wire with sag between anchors
      ctx.strokeStyle = 'rgba(20,20,43,0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-10, s.y - 26);
      for (const it of s.items) {
        ctx.quadraticCurveTo(it.x - 40, s.y - 26 + it.sag, it.x, s.y - 18 + it.sag * 0.4);
      }
      ctx.lineTo(1034, s.y - 26);
      ctx.stroke();
      for (const it of s.items) {
        const sway = Math.sin(time * 0.9 + it.phase) * 3;
        const x = it.x + sway;
        const y = s.y - 18 + it.sag * 0.4 + it.size;
        const flicker = 0.88 + 0.12 * Math.sin(time * 7 + it.phase * 3);
        // glow
        ctx.fillStyle = withAlpha(it.hue === 'red' ? '#E63946' : '#FF9E4A', 0.14 * flicker);
        ctx.beginPath();
        ctx.arc(x, y, it.size * 2.6, 0, Math.PI * 2);
        ctx.fill();
        // body
        const g = ctx.createRadialGradient(x, y - it.size * 0.2, 1, x, y, it.size * 1.15);
        g.addColorStop(0, '#FFD166');
        g.addColorStop(0.65, it.hue === 'red' ? '#E63946' : '#FF9E4A');
        g.addColorStop(1, it.hue === 'red' ? '#B23A48' : '#E07B2A');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(x, y, it.size * 0.82, it.size, 0, 0, Math.PI * 2);
        ctx.fill();
        // ribs
        ctx.strokeStyle = 'rgba(120,40,20,0.45)';
        ctx.lineWidth = 1;
        for (const fx of [-0.5, 0, 0.5]) {
          ctx.beginPath();
          ctx.ellipse(x + fx * it.size * 0.5, y, it.size * 0.3, it.size * 0.95, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        // caps + tassel
        ctx.fillStyle = '#7A2E1D';
        ctx.fillRect(x - 4, y - it.size - 3, 8, 4);
        ctx.fillRect(x - 4, y + it.size - 1, 8, 4);
        ctx.strokeStyle = '#FFD166';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(x, y + it.size + 3);
        ctx.lineTo(x + sway * 0.4, y + it.size + 11);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  }
}
