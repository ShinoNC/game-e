// core/player.js — the chef: WASD movement, steam dash with i-frames,
// sticky slow from Mochi Blobs, and the hand the noodle hangs from.

import { clamp } from '../engine/rng.js';

export const ARENA = { left: 46, right: 978, top: 150, bottom: 566 };

export class Player {
  constructor() {
    this.x = 512;
    this.y = 430;
    this.vx = 0;
    this.vy = 0;
    this.radius = 17;
    this.speed = 252;
    this.facing = 1;
    this.dashT = 0;
    this.dashCd = 0;
    this.iframes = 0;
    this.slowT = 0;
    this.hurtT = 0;
    this.walkPhase = 0;
    this.handX = this.x + 16;
    this.handY = this.y - 6;
  }

  get invulnerable() { return this.iframes > 0 || this.dashT > 0; }

  update(dt, input, mods, feel, particles, rng) {
    const ax = input.axisX();
    const ay = input.axisY();
    const slow = this.slowT > 0 ? 0.45 : 1;
    const sp = this.speed * slow * (this.dashT > 0 ? 3.1 : 1);
    const len = Math.hypot(ax, ay) || 1;
    this.vx = (ax / len) * sp * (ax || ay ? 1 : 0);
    this.vy = (ay / len) * sp * (ax || ay ? 1 : 0);
    if (ax) this.facing = ax > 0 ? 1 : -1;
    this.x = clamp(this.x + this.vx * dt, ARENA.left + this.radius, ARENA.right - this.radius);
    this.y = clamp(this.y + this.vy * dt, ARENA.top + this.radius, ARENA.bottom - this.radius);
    if (ax || ay) this.walkPhase += dt * 11;
    if (this.dashT > 0) {
      this.dashT -= dt;
      particles.steam(this.x, this.y + 8, 1, rng);
    }
    if (this.dashCd > 0) this.dashCd -= dt;
    if (this.iframes > 0) this.iframes -= dt;
    if (this.slowT > 0) this.slowT -= dt;
    if (this.hurtT > 0) this.hurtT -= dt;
    if (input.down('shift') && this.dashCd <= 0 && (ax || ay)) {
      this.dashT = 0.22;
      this.dashCd = 1.1 * mods.dashCd;
      this.iframes = Math.max(this.iframes, 0.3);
      particles.steam(this.x, this.y + 10, 8, rng);
      feel.addShake(1.5);
    }
    // hand follows the mouse side of the body
    const mx = input.mouseX - this.x;
    this.handX = this.x + clamp(mx * 0.08, -18, 18) + this.facing * 8;
    this.handY = this.y - 8;
  }

  hurt(feel) {
    this.hurtT = 0.45;
    this.iframes = 1.2;
    feel.flash('#E63946', 0.18);
    feel.addShake(9);
  }

  draw(ctx, time, fever) {
    const bob = Math.sin(this.walkPhase) * 1.6;
    const x = this.x, y = this.y + bob * 0.4;
    const blink = this.iframes > 0 && Math.floor(time * 18) % 2 === 0;
    ctx.save();
    if (blink) ctx.globalAlpha = 0.45;
    // shadow
    ctx.fillStyle = 'rgba(10,10,24,0.45)';
    ctx.beginPath();
    ctx.ellipse(x, this.y + 16, 18, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // body: apron over dark robe
    ctx.fillStyle = this.hurtT > 0 ? '#E63946' : '#2A2A55';
    ctx.beginPath();
    ctx.roundRect(x - 13, y - 8, 26, 26, 8);
    ctx.fill();
    ctx.fillStyle = '#FFF3E0';
    ctx.beginPath();
    ctx.roundRect(x - 9, y - 2, 18, 18, 5);
    ctx.fill();
    ctx.fillStyle = '#E63946';
    ctx.fillRect(x - 9, y + 4, 18, 3);
    // head + chef hat
    ctx.fillStyle = '#F2C894';
    ctx.beginPath();
    ctx.arc(x, y - 15, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFF3E0';
    ctx.beginPath();
    ctx.roundRect(x - 10, y - 30, 20, 11, 5);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x - 6, y - 30, 6, 0, Math.PI * 2);
    ctx.arc(x + 6, y - 30, 6, 0, Math.PI * 2);
    ctx.arc(x, y - 33, 7, 0, Math.PI * 2);
    ctx.fill();
    // eyes toward facing
    ctx.fillStyle = '#14142B';
    ctx.beginPath();
    ctx.arc(x + this.facing * 3 - 3, y - 15, 1.6, 0, Math.PI * 2);
    ctx.arc(x + this.facing * 3 + 3, y - 15, 1.6, 0, Math.PI * 2);
    ctx.fill();
    // arm to hand
    ctx.strokeStyle = '#2A2A55';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + this.facing * 8, y - 4);
    ctx.lineTo(this.handX, this.handY);
    ctx.stroke();
    ctx.fillStyle = '#F2C894';
    ctx.beginPath();
    ctx.arc(this.handX, this.handY, 4, 0, Math.PI * 2);
    ctx.fill();
    if (fever) {
      ctx.strokeStyle = 'rgba(255,90,60,0.85)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(x, y - 4, 26 + Math.sin(time * 9) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}
