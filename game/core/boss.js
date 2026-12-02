// core/boss.js — boss entities: three phases of behaviour scripts.
// Phases switch at HP thresholds; each phase names its attack on the HUD.

import { clamp } from '../engine/rng.js';
import { TUNING } from '../engine/tuning.js';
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
    ctx.beginPath();
    ctx.ellipse(0, r * 0.95, r * 0.9, r * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
    if (this.id === 'wok') {
      // giant wok body
      ctx.fillStyle = '#2E2E3E';
      ctx.beginPath();
      ctx.ellipse(0, 0, r, r * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#E8A838';
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.1, r * 0.8, r * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F6C667';
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.arc(Math.sin(time * 3 + i * 2.2) * r * 0.5, -r * 0.1 + Math.cos(time * 2.4 + i) * r * 0.25, 5 + (i % 3), 0, Math.PI * 2);
        ctx.fill();
      }
      // handles
      ctx.strokeStyle = '#2E2E3E';
      ctx.lineWidth = 7;
      ctx.beginPath(); ctx.arc(-r * 1.02, 0, 10, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(r * 1.02, 0, 10, 0, Math.PI * 2); ctx.stroke();
      // face in the broth
      ctx.fillStyle = '#14142B';
      ctx.beginPath();
      ctx.arc(-r * 0.3, -r * 0.12, 5, 0, Math.PI * 2);
      ctx.arc(r * 0.3, -r * 0.12, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(0, r * 0.18, r * 0.34, r * 0.14 + Math.sin(time * 5) * 2, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (this.id === 'feast') {
      // stacked banquet ghost
      const layers = ['#F6E7C8', '#FFD9E8', '#A8F0E0'];
      layers.forEach((c, i) => {
        ctx.fillStyle = c;
        const ly = r * 0.5 - i * r * 0.42;
        const lw = r * (1 - i * 0.16);
        ctx.beginPath();
        ctx.ellipse(0, ly, lw, r * 0.34, 0, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.fillStyle = '#14142B';
      ctx.beginPath();
      ctx.arc(-r * 0.26, -r * 0.55, 5.5, 0, Math.PI * 2);
      ctx.arc(r * 0.26, -r * 0.55, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.3, r * 0.2, r * 0.12, 0, 0, Math.PI * 2);
      ctx.fill();
      // flies
      ctx.fillStyle = '#14142B';
      for (let i = 0; i < 6; i++) {
        const a = time * 2.2 + i * 1.05;
        ctx.fillRect(Math.cos(a) * r * 1.15, Math.sin(a * 1.3) * r * 0.5 - r * 0.3, 3, 3);
      }
    } else {
      // THE LAST ORDER — dark kitchen god: tall hat, robe, ladle
      ctx.fillStyle = '#241E3E';
      ctx.beginPath();
      ctx.moveTo(-r * 0.75, r * 0.9);
      ctx.lineTo(-r * 0.5, -r * 0.3);
      ctx.lineTo(r * 0.5, -r * 0.3);
      ctx.lineTo(r * 0.75, r * 0.9);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#C9B8FF';
      ctx.beginPath();
      ctx.arc(0, -r * 0.45, r * 0.42, 0, Math.PI * 2);
      ctx.fill();
      // tall chef hat
      ctx.fillStyle = '#FFF3E0';
      ctx.fillRect(-r * 0.34, -r * 1.5, r * 0.68, r * 0.72);
      ctx.beginPath();
      ctx.arc(-r * 0.2, -r * 1.5, r * 0.24, 0, Math.PI * 2);
      ctx.arc(r * 0.2, -r * 1.5, r * 0.24, 0, Math.PI * 2);
      ctx.arc(0, -r * 1.62, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
      // glowing eyes + grin
      ctx.fillStyle = '#E63946';
      ctx.beginPath();
      ctx.arc(-r * 0.16, -r * 0.48, 4.5, 0, Math.PI * 2);
      ctx.arc(r * 0.16, -r * 0.48, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#14142B';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, -r * 0.34, r * 0.2, 0.25, Math.PI - 0.25);
      ctx.stroke();
      // ladle
      ctx.strokeStyle = '#8A6A3A';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(r * 0.55, -r * 0.1);
      ctx.lineTo(r * 1.05, -r * 0.75);
      ctx.stroke();
      ctx.fillStyle = '#8A6A3A';
      ctx.beginPath();
      ctx.ellipse(r * 1.08, -r * 0.8, 11, 7, -0.7, 0, Math.PI * 2);
      ctx.fill();
    }
    if (this.hitFlash > 0) {
      ctx.globalAlpha = this.hitFlash * 4;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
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
