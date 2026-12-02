// world/stains.js — broth stains and spirit scorch marks that accumulate
// on the market floor as the night goes on. The arena remembers the fight.

import { traceRoughEllipse } from '../engine/ink.js';

export class FloorStains {
  constructor(cap = 160) {
    this.stains = [];
    this.cap = cap;
  }

  add(x, y, r, color, rng, life = 0) {
    if (this.stains.length >= this.cap) this.stains.shift();
    this.stains.push({
      x, y, r: r * (0.7 + rng.next() * 0.7),
      color, rot: rng.next() * Math.PI,
      blobs: 3 + Math.floor(rng.next() * 3),
      life, maxLife: life,
    });
  }

  broth(x, y, rng) { this.add(x, y, 16, 'rgba(232,168,56,0.20)', rng); }
  scorch(x, y, rng) { this.add(x, y, 13, 'rgba(30,16,10,0.35)', rng); }
  spirit(x, y, rng) { this.add(x, y, 12, 'rgba(87,230,196,0.16)', rng); }
  // an AGED shot burns a two-second fire trail across the floor
  fire(x, y, rng) { this.add(x, y, 11, 'rgba(255,122,60,0.30)', rng, 2); }

  clear() { this.stains.length = 0; }

  // timed stains (the aged fire trail) fade and die; the night's
  // permanent marks (broth, scorch, spirit) never expire
  update(dt) {
    for (let i = this.stains.length - 1; i >= 0; i--) {
      const s = this.stains[i];
      if (s.maxLife > 0) {
        s.life -= dt;
        if (s.life <= 0) this.stains.splice(i, 1);
      }
    }
  }

  draw(ctx) {
    this.stains.forEach((s, si) => {
      ctx.globalAlpha = s.maxLife > 0 ? Math.min(1, s.life / s.maxLife) : 1;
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
    ctx.globalAlpha = 1;
  }
}
