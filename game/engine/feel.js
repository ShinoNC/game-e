// engine/feel.js — game feel: tiered feedback (trauma, per-pair
// hit-stop, particles), screen shake, flash, slow-mo and floating
// score text. One feedback(tier) call drives every juice moment so
// small/medium/heavy hits always read the same. Presentation only;
// the sim stays deterministic because feel timers run on the same
// fixed tick and shake draws from the seeded rng.

import { TUNING } from './tuning.js';
import { inkText } from './ink.js';

// The three feedback tiers, with the numbers every call site shares:
// trauma on a 0–1 scale (shake pixels = trauma × 22), hit-stop in
// seconds applied to the attacker + victim only, particle counts.
export const FEEDBACK_TIERS = {
  small:  { trauma: 0.12, hitStop: 0,     particles: 2 },
  medium: { trauma: 0.35, hitStop: 0.055, particles: 9 },
  heavy:  { trauma: 0.70, hitStop: 0.100, particles: 19 },
};

export class Feel {
  constructor() {
    this.trauma = 0; // 0–1 camera trauma; shake px = trauma × 22
    this.shakeX = 0;
    this.shakeY = 0;
    this.flashT = 0;
    this.flashColor = '#FFF3E0';
    this.slowT = 0;
    this.slowScale = 1;
    this.floaters = [];
    this.callouts = [];
  }

  // wipe every transient effect — called when a run or night starts so
  // no callout, floater or shake from the last fight leaks into the next
  clear() {
    this.floaters = [];
    this.callouts = [];
    this.trauma = 0;
    this.shakeX = 0;
    this.shakeY = 0;
    this.flashT = 0;
    this.slowT = 0;
  }

  // The one juice entry point. tier: 'small' | 'medium' | 'heavy'.
  // opts: x/y + color + field + rng spawn the tier's particle burst;
  // freeze lists the attacker + victim entities to hold for the tier's
  // hit-stop (the rest of the sim keeps running); shake:false skips
  // the trauma add for moments that only want the freeze or burst.
  feedback(tier, { x, y, color = '#FFD166', field = null, rng = null, freeze = [], shake = true, hitStop = null, trauma = null } = {}) {
    const t = FEEDBACK_TIERS[tier] || FEEDBACK_TIERS.small;
    if (shake) this.trauma = Math.min(1, this.trauma + (trauma ?? t.trauma));
    const hs = (hitStop ?? t.hitStop) * TUNING.hitStopScale;
    if (hs > 0) {
      for (const e of freeze) if (e) e.freezeT = Math.max(e.freezeT || 0, hs);
    }
    if (field && rng && x !== undefined) field.sparks(x, y, t.particles, rng, color);
  }

  // Legacy pixel shake, kept for call sites that only want a nudge:
  // 22px of old shake is a full trauma bar.
  addShake(amount) { this.trauma = Math.min(1, this.trauma + amount / 22); }
  flash(color, seconds = 0.12) { this.flashColor = color; this.flashT = seconds; }
  slowMo(scale, seconds) { this.slowScale = scale; this.slowT = seconds; }

  get timeScale() { return this.slowT > 0 ? this.slowScale : 1; }

  floater(x, y, text, color = '#FFF3E0', size = 22) {
    this.floaters.push({ x, y, text, color, size, life: 0.9, maxLife: 0.9, vy: -64 });
    if (this.floaters.length > 40) this.floaters.shift();
  }

  callout(text, sub = '', color = '#FFD166', size = 64) {
    this.callouts.push({ text, sub, color, size, life: 1.15, maxLife: 1.15 });
    if (this.callouts.length > 3) this.callouts.shift();
  }

  update(dt, rng) {
    if (this.flashT > 0) this.flashT -= dt;
    if (this.slowT > 0) this.slowT -= dt;
    this.trauma *= Math.pow(0.0015, dt);
    if (this.trauma < 0.007) this.trauma = 0;
    const shakePx = this.trauma * 22 * TUNING.shakeScale;
    this.shakeX = shakePx ? (rng.next() * 2 - 1) * shakePx : 0;
    this.shakeY = shakePx ? (rng.next() * 2 - 1) * shakePx : 0;
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i];
      f.life -= dt;
      f.y += f.vy * dt;
      f.vy *= Math.pow(0.12, dt);
      if (f.life <= 0) this.floaters.splice(i, 1);
    }
    for (let i = this.callouts.length - 1; i >= 0; i--) {
      this.callouts[i].life -= dt;
      if (this.callouts[i].life <= 0) this.callouts.splice(i, 1);
    }
  }

  drawFloaters(ctx) {
    ctx.textAlign = 'center';
    for (const f of this.floaters) {
      const t = f.life / f.maxLife;
      ctx.globalAlpha = Math.min(1, t * 2);
      ctx.font = `700 ${f.size}px SlurpSans, sans-serif`;
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(20,20,43,0.9)';
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  drawCallouts(ctx, W, H) {
    ctx.textAlign = 'center';
    this.callouts.forEach((c, i) => {
      const t = c.life / c.maxLife;
      const pop = t > 0.85 ? 1 + (t - 0.85) * 2.4 : 1;
      const y = c.y ?? (H * 0.34 + i * 74);
      ctx.save();
      ctx.translate(c.x ?? W / 2, y);
      if (c.rot) ctx.rotate(c.rot);
      ctx.globalAlpha = Math.min(1, t * 2.2);
      ctx.font = `700 ${Math.round(c.size * pop)}px SlurpSans, sans-serif`;
      // hand-inked callout: double-struck outline, same font and size
      inkText(ctx, c.text, 0, 0, { fill: c.color, outline: c.outline || 'rgba(20,20,43,0.92)', lineWidth: 10, salt: 340 + i });
      if (c.sub) {
        ctx.font = '700 24px SlurpSans, sans-serif';
        inkText(ctx, c.sub, 0, 34, { fill: '#FFF3E0', outline: c.outline || 'rgba(20,20,43,0.92)', lineWidth: 6, salt: 341 + i });
      }
      ctx.restore();
    });
    ctx.globalAlpha = 1;
  }

  drawFlash(ctx, W, H) {
    if (this.flashT <= 0) return;
    ctx.globalAlpha = Math.min(0.55, this.flashT * 3.2);
    ctx.fillStyle = this.flashColor;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
  }
}
