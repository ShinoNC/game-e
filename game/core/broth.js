// core/broth.js — the broth meter and BROTH SPLASH: a ring of golden stock
// around the stall that slows and scalds every spirit it touches.

import { dist } from '../engine/rng.js';

export class BrothMeter {
  constructor() {
    this.value = 60;
    this.max = 100;
    this.splashT = 0;
    this.splashR = 0;
  }

  get frac() { return this.value / this.max; }
  get canSplash() { return this.value >= 35; }

  gain(amount) { this.value = Math.min(this.max, this.value + amount); }

  trySplash(mods) {
    if (!this.canSplash || this.splashT > 0) return false;
    this.value -= 35;
    this.splashT = 0.45;
    this.splashR = 0;
    this.splashDamage = 1 + (mods.splashDamage || 0);
    this.slowDur = 2.2 * mods.slowDur;
    return true;
  }

  update(dt, chefX, chefY, spirits, events, mods) {
    // GOLDEN BROTH / BROTH SET grow the meter itself (mods.brothMax)
    this.max = 100 * (mods?.brothMax || 1);
    this.value = Math.min(this.max, this.value + dt * 2.2);
    if (this.splashT <= 0) return;
    this.splashT -= dt;
    this.splashR += dt * 620;
    for (const s of spirits) {
      if (s.state !== 'free' || s.hp <= 0 || s.splashed) continue;
      if (dist(chefX, chefY, s.x, s.y) < this.splashR + s.radius) {
        s.splashed = true;
        s.slowT = Math.max(s.slowT, this.slowDur);
        events.onSplashHit?.(s, this.splashDamage);
      }
    }
    if (this.splashT <= 0) {
      for (const s of spirits) s.splashed = false;
    }
  }

  draw(ctx, chefX, chefY) {
    if (this.splashT <= 0) return;
    const t = this.splashT / 0.45;
    ctx.save();
    ctx.globalAlpha = t * 0.8;
    ctx.strokeStyle = '#E8A838';
    ctx.lineWidth = 10 * t + 2;
    ctx.beginPath();
    ctx.arc(chefX, chefY, this.splashR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#F6C667';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(chefX, chefY, this.splashR * 0.82, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}
