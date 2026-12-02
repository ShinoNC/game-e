// world/stains.js — broth stains and spirit scorch marks that accumulate
// on the market floor as the night goes on. The arena remembers the fight.

import { traceRoughEllipse } from '../engine/ink.js';

export class FloorStains {
  constructor(cap = 160) {
    this.stains = [];
    this.cap = cap;
  }

  add(x, y, r, color, rng) {
    if (this.stains.length >= this.cap) this.stains.shift();
    this.stains.push({
      x, y, r: r * (0.7 + rng.next() * 0.7),
      color, rot: rng.next() * Math.PI,
      blobs: 3 + Math.floor(rng.next() * 3),
    });
  }

  broth(x, y, rng) { this.add(x, y, 16, 'rgba(232,168,56,0.20)', rng); }
  scorch(x, y, rng) { this.add(x, y, 13, 'rgba(30,16,10,0.35)', rng); }
  spirit(x, y, rng) { this.add(x, y, 12, 'rgba(87,230,196,0.16)', rng); }

  clear() { this.stains.length = 0; }

  draw(ctx) {
    this.stains.forEach((s, si) => {
      ctx.fillStyle = s.color;
      for (let i = 0; i < s.blobs; i++) {
        const a = s.rot + (i / s.blobs) * Math.PI * 2;
        const bx = s.x + Math.cos(a) * s.r * 0.4;
        const by = s.y + Math.sin(a) * s.r * 0.22;
        // splat edges wobble like spilled broth soaking into paper
        traceRoughEllipse(ctx, bx, by, s.r * 0.62, s.r * 0.3, { salt: 350 + si * 5 + i, rot: a, amp: 2 });
        ctx.fill();
      }
    });
  }
}
