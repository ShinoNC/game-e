// engine/camera.js — one-screen arena camera: subtle follow drift toward
// the chef plus punch-in on big chains. Kept tiny so the whole market
// always reads at a glance.

import { clamp, lerp } from './rng.js';

export class Camera {
  constructor(W = 1024, H = 640) {
    this.W = W;
    this.H = H;
    this.x = 0;
    this.y = 0;
    this.zoom = 1;
    this.zoomTarget = 1;
  }

  update(dt, focusX, focusY) {
    const tx = clamp((focusX - this.W / 2) * 0.06, -18, 18);
    const ty = clamp((focusY - this.H / 2) * 0.05, -12, 12);
    this.x = lerp(this.x, tx, Math.min(1, dt * 4));
    this.y = lerp(this.y, ty, Math.min(1, dt * 4));
    this.zoom = lerp(this.zoom, this.zoomTarget, Math.min(1, dt * 3));
  }

  punch(amount = 0.04) { this.zoomTarget = 1 + amount; }
  settle() { this.zoomTarget = 1; }

  apply(ctx, shakeX = 0, shakeY = 0) {
    ctx.translate(this.W / 2, this.H / 2);
    ctx.scale(this.zoom, this.zoom);
    ctx.translate(-this.W / 2 - this.x + shakeX, -this.H / 2 - this.y + shakeY);
  }
}
