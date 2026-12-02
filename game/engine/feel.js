// engine/feel.js — game feel: hit-stop, screen shake, flash, slow-mo and
// floating score text. Everything here is presentation only; the sim stays
// deterministic because feel timers run on the same fixed tick.

export class Feel {
  constructor() {
    this.hitStopT = 0;
    this.shake = 0;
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
    this.shake = 0;
    this.shakeX = 0;
    this.shakeY = 0;
    this.flashT = 0;
    this.hitStopT = 0;
    this.slowT = 0;
  }

  hitStop(seconds) { this.hitStopT = Math.max(this.hitStopT, seconds); }
  addShake(amount) { this.shake = Math.min(22, this.shake + amount); }
  flash(color, seconds = 0.12) { this.flashColor = color; this.flashT = seconds; }
  slowMo(scale, seconds) { this.slowScale = scale; this.slowT = seconds; }

  get timeScale() { return this.slowT > 0 ? this.slowScale : 1; }
  get frozen() { return this.hitStopT > 0; }

  floater(x, y, text, color = '#FFF3E0', size = 22) {
    this.floaters.push({ x, y, text, color, size, life: 0.9, maxLife: 0.9, vy: -64 });
    if (this.floaters.length > 40) this.floaters.shift();
  }

  callout(text, sub = '', color = '#FFD166', size = 64) {
    this.callouts.push({ text, sub, color, size, life: 1.15, maxLife: 1.15 });
    if (this.callouts.length > 3) this.callouts.shift();
  }

  update(dt, rng) {
    if (this.hitStopT > 0) this.hitStopT -= dt;
    if (this.flashT > 0) this.flashT -= dt;
    if (this.slowT > 0) this.slowT -= dt;
    this.shake *= Math.pow(0.0015, dt);
    if (this.shake < 0.15) this.shake = 0;
    this.shakeX = this.shake ? (rng.next() * 2 - 1) * this.shake : 0;
    this.shakeY = this.shake ? (rng.next() * 2 - 1) * this.shake : 0;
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
      ctx.lineWidth = 10;
      ctx.strokeStyle = c.outline || 'rgba(20,20,43,0.92)';
      ctx.strokeText(c.text, 0, 0);
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, 0, 0);
      if (c.sub) {
        ctx.font = '700 24px SlurpSans, sans-serif';
        ctx.lineWidth = 6;
        ctx.strokeText(c.sub, 0, 34);
        ctx.fillStyle = '#FFF3E0';
        ctx.fillText(c.sub, 0, 34);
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

export function hitStop(feel, seconds) { feel.hitStop(seconds); }
