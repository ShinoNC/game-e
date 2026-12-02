// core/boss.js — boss entities: three phases of behaviour scripts.
// Phases switch at HP thresholds; each phase names its attack on the HUD.

import { clamp } from '../engine/rng.js';
import { TUNING } from '../engine/tuning.js';
import { traceRoughEllipse, traceRoughCircle, traceRoughPoly, traceRoughRect, inkStroke, roughLine, watercolor, hatch } from '../engine/ink.js';
import { bossDef, bossPhaseAt } from '../content/bosses.js';
import { ARENA } from './player.js';

export class Boss {
  constructor(id, x, y) {
    this.def = bossDef(id);
    this.id = id;
    this.x = x; this.y = y;
    this.vx = 0; this.vy = 0;
    this.hp = this.def.hp;
    this.maxHp = this.def.hp;
    this.radius = this.def.radius;
    this.phase = 0;
    this.attackT = 2;
    this.summonT = 3;
    this.hitFlash = 0;
    this.wobble = 0;
    this.state = 'free';
    this.gravityFlip = false;
    this.chargeState = 'stalk';
    this.koed = false;
    this.chargeT = 0;
    this.chargeVX = 0; this.chargeVY = 0;
    this.freezeT = 0; // per-pair hit-stop timer (feel.feedback)
  }

  get alive() { return this.hp > 0; }
  get hpFrac() { return Math.max(0, this.hp / this.maxHp); }
  get phaseDef() { return this.def.phases[this.phase]; }

  update(dt, chef, rng, events, mods) {
    this.wobble += dt * 2.4;
    if (this.hitFlash > 0) this.hitFlash -= dt;
    const newPhase = bossPhaseAt(this.def, this.hpFrac);
    if (newPhase !== this.phase) {
      this.phase = newPhase;
      this.gravityFlip = this.phaseDef.attack === 'gravity';
      events.onBossPhase?.(this, this.phaseDef);
    }
    const ph = this.phaseDef;
    const dx = chef.x - this.x;
    const dy = chef.y - this.y;
    const d = Math.hypot(dx, dy) || 1;
    const ux = dx / d, uy = dy / d;
    const sp = ph.speed * mods.spiritSlow;

    if (ph.attack === 'charge') {
      this.chargeT -= dt;
      if (this.chargeState === 'stalk') {
        this.vx = ux * sp; this.vy = uy * sp;
        if (this.chargeT <= 0 && d < 460) { this.chargeState = 'aim'; this.chargeT = 0.6; events.onBossAim?.(this); }
      } else if (this.chargeState === 'aim') {
        this.vx = 0; this.vy = 0;
        this.chargeVX = ux; this.chargeVY = uy;
        if (this.chargeT <= 0) { this.chargeState = 'charge'; this.chargeT = 0.7; events.onBossCharge?.(this); }
      } else {
        this.vx = this.chargeVX * sp * 4.2; this.vy = this.chargeVY * sp * 4.2;
        if (this.chargeT <= 0) { this.chargeState = 'stalk'; this.chargeT = 2.2; }
      }
    } else {
      this.vx = ux * sp;
      this.vy = uy * sp + Math.sin(this.wobble) * 10;
    }
    this.x = clamp(this.x + this.vx * dt, ARENA.left + this.radius, ARENA.right - this.radius);
    this.y = clamp(this.y + this.vy * dt, ARENA.top + this.radius, ARENA.bottom - this.radius);

    this.attackT -= dt;
    if (this.attackT <= 0) {
      this.attackT = rng.range(2.2, 3.2);
      if (ph.attack === 'spitfire' || ph.attack === 'chomp') events.onBossSpit?.(this, ux, uy);
      if (ph.attack === 'devour') events.onBossDevour?.(this);
      if (ph.attack === 'leftovers') events.onBossLeftovers?.(this);
    }
    this.summonT -= dt;
    if (ph.summon && this.summonT <= 0) {
      this.summonT = rng.range(4.2, 6);
      events.onBossSummon?.(this, ph.summon);
    }
  }

  damage(amount, mods, events) {
    if (this.koed) return; // onBossKO fires exactly once, however many hits land together
    this.hp -= amount * mods.bossDamage * TUNING.dmgScale;
    this.hitFlash = 0.14;
    if (this.hp <= 0) {
      this.koed = true;
      events.onBossKO?.(this);
    }
  }

  draw(ctx, time) {
    const bob = Math.sin(this.wobble) * 4;
    const x = this.x, y = this.y + bob;
    const r = this.radius;
    ctx.save();
    ctx.translate(x, y);
    // aura for feast
    if (this.id === 'feast') {
      ctx.fillStyle = 'rgba(138,216,200,0.13)';
      ctx.beginPath();
      ctx.arc(0, 0, 150 + Math.sin(time * 2) * 8, 0, Math.PI * 2);
      ctx.fill();
    }
    // shadow
    ctx.fillStyle = 'rgba(10,10,24,0.5)';
    traceRoughEllipse(ctx, 0, r * 0.95, r * 0.9, r * 0.22, { salt: 61 });
    ctx.fill();
    if (this.id === 'wok') {
      // giant wok body — iron washed dark, broth pooled gold, inked rim
      const wokBody = (s) => traceRoughEllipse(ctx, 0, 0, r, r * 0.72, { salt: s });
      watercolor(ctx, wokBody, '#2E2E3E', { cx: 0, cy: 0, r: r * 1.1, salt: 62 });
      inkStroke(ctx, wokBody, '#000000', 4, { salt: 62 });
      const brothTop = (s) => traceRoughEllipse(ctx, 0, -r * 0.1, r * 0.8, r * 0.5, { salt: s });
      watercolor(ctx, brothTop, '#E8A838', { cx: 0, cy: -r * 0.1, r: r * 0.9, salt: 63 });
      ctx.fillStyle = '#F6C667';
      for (let i = 0; i < 5; i++) {
        traceRoughCircle(ctx, Math.sin(time * 3 + i * 2.2) * r * 0.5, -r * 0.1 + Math.cos(time * 2.4 + i) * r * 0.25, 5 + (i % 3), { salt: 64 + i });
        ctx.fill();
      }
      // handles
      inkStroke(ctx, (s) => traceRoughCircle(ctx, -r * 1.02, 0, 10, { salt: s }), '#2E2E3E', 7, { salt: 65 });
      inkStroke(ctx, (s) => traceRoughCircle(ctx, r * 1.02, 0, 10, { salt: s }), '#2E2E3E', 7, { salt: 66 });
      // face in the broth
      ctx.fillStyle = '#14142B';
      traceRoughCircle(ctx, -r * 0.3, -r * 0.12, 5, { salt: 67 });
      ctx.fill();
      traceRoughCircle(ctx, r * 0.3, -r * 0.12, 5, { salt: 68 });
      ctx.fill();
      traceRoughEllipse(ctx, 0, r * 0.18, r * 0.34, r * 0.14 + Math.sin(time * 5) * 2, { salt: 69 });
      ctx.fill();
    } else if (this.id === 'feast') {
      // stacked banquet ghost — each layer a watercolor wash, hatched base
      const layers = ['#F6E7C8', '#FFD9E8', '#A8F0E0'];
      layers.forEach((c, i) => {
        const ly = r * 0.5 - i * r * 0.42;
        const lw = r * (1 - i * 0.16);
        const layer = (s) => traceRoughEllipse(ctx, 0, ly, lw, r * 0.34, { salt: s + i * 7 });
        watercolor(ctx, layer, c, { cx: 0, cy: ly, r: lw * 1.1, salt: 70 + i * 7 });
        if (i === 0) hatch(ctx, layer, -lw, ly + r * 0.05, lw * 2, r * 0.3, { color: 'rgba(10,10,24,0.18)', spacing: 5, salt: 71 });
        inkStroke(ctx, layer, '#000000', 3.5, { salt: 70 + i * 7 });
      });
      ctx.fillStyle = '#14142B';
      traceRoughCircle(ctx, -r * 0.26, -r * 0.55, 5.5, { salt: 72 });
      ctx.fill();
      traceRoughCircle(ctx, r * 0.26, -r * 0.55, 5.5, { salt: 73 });
      ctx.fill();
      traceRoughEllipse(ctx, 0, -r * 0.3, r * 0.2, r * 0.12, { salt: 74 });
      ctx.fill();
      // flies
      ctx.fillStyle = '#14142B';
      for (let i = 0; i < 6; i++) {
        const a = time * 2.2 + i * 1.05;
        ctx.fillRect(Math.cos(a) * r * 1.15, Math.sin(a * 1.3) * r * 0.5 - r * 0.3, 3, 3);
      }
    } else {
      // THE LAST ORDER — dark kitchen god: tall hat, robe, ladle
      const robe = (s) => traceRoughPoly(ctx, [[-r * 0.75, r * 0.9], [-r * 0.5, -r * 0.3], [r * 0.5, -r * 0.3], [r * 0.75, r * 0.9]], { closed: true, salt: s });
      watercolor(ctx, robe, '#241E3E', { cx: 0, cy: r * 0.3, r: r * 0.9, salt: 75 });
      hatch(ctx, robe, -r * 0.75, r * 0.3, r * 1.5, r * 0.6, { color: 'rgba(0,0,0,0.35)', spacing: 5, salt: 76 });
      inkStroke(ctx, robe, '#000000', 4, { salt: 75 });
      const head = (s) => traceRoughCircle(ctx, 0, -r * 0.45, r * 0.42, { salt: s });
      watercolor(ctx, head, '#C9B8FF', { cx: 0, cy: -r * 0.45, r: r * 0.5, salt: 77 });
      inkStroke(ctx, head, '#000000', 3.5, { salt: 77 });
      // tall chef hat
      const hatBand = (s) => traceRoughRect(ctx, -r * 0.34, -r * 1.5, r * 0.68, r * 0.72, { salt: s, r: 4 });
      watercolor(ctx, hatBand, '#FFF3E0', { cx: 0, cy: -r * 1.14, r: r * 0.5, salt: 78 });
      inkStroke(ctx, hatBand, '#000000', 3, { salt: 78 });
      for (const [hx, hy, hr] of [[-r * 0.2, -r * 1.5, r * 0.24], [r * 0.2, -r * 1.5, r * 0.24], [0, -r * 1.62, r * 0.28]]) {
        const puff = (s) => traceRoughCircle(ctx, hx, hy, hr, { salt: s });
        watercolor(ctx, puff, '#FFF3E0', { cx: hx, cy: hy, r: hr * 1.2, salt: 79 });
        inkStroke(ctx, puff, '#000000', 3, { salt: 79 });
      }
      // glowing eyes + grin
      ctx.fillStyle = '#E63946';
      traceRoughCircle(ctx, -r * 0.16, -r * 0.48, 4.5, { salt: 80 });
      ctx.fill();
      traceRoughCircle(ctx, r * 0.16, -r * 0.48, 4.5, { salt: 81 });
      ctx.fill();
      inkStroke(ctx, (s) => traceRoughEllipse(ctx, 0, -r * 0.34, r * 0.2, r * 0.2, { salt: s, a0: 0.25, a1: Math.PI - 0.25 }), '#14142B', 3.5, { salt: 82 });
      // ladle
      roughLine(ctx, r * 0.55, -r * 0.1, r * 1.05, -r * 0.75, { color: '#8A6A3A', width: 6, salt: 83 });
      const ladleCup = (s) => traceRoughEllipse(ctx, r * 1.08, -r * 0.8, 11, 7, { salt: s, rot: -0.7 });
      watercolor(ctx, ladleCup, '#8A6A3A', { cx: r * 1.08, cy: -r * 0.8, r: 13, salt: 84 });
      inkStroke(ctx, ladleCup, '#000000', 2.5, { salt: 84 });
    }
    if (this.hitFlash > 0) {
      ctx.globalAlpha = this.hitFlash * 4;
      ctx.fillStyle = '#FFFFFF';
      traceRoughCircle(ctx, 0, 0, r, { salt: 85 });
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (this.chargeState === 'aim') {
      ctx.strokeStyle = 'rgba(230,57,70,0.85)';
      ctx.lineWidth = 4;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(this.chargeVX * 320, this.chargeVY * 320);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }
}
