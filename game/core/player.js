// core/player.js — the chef: WASD movement, steam dash with i-frames,
// sticky slow from Mochi Blobs, and the hand the noodle hangs from.

import { clamp } from '../engine/rng.js';
import { TUNING } from '../engine/tuning.js';

export const ARENA = { left: 46, right: 978, top: 150, bottom: 532 };

// The dashboard band sits at y540; with the dashboard on, the playable
// band ends above it so nothing hides behind the band. With the
// dashboard off, the minimal HUD leaves the full height playable.
export function setDashboardArena(on) {
  ARENA.bottom = on ? 532 : 566;
}

export class Player {
  constructor() {
    this.x = 512;
    this.y = 430;
    this.vx = 0;
    this.vy = 0;
    this.radius = 17;
    this.hp = 100; // one lantern's worth of health; 3 hits gutter it
    this.speed = 252;
    this.facing = 1;
    this.dashT = 0;
    this.dashCd = 0;
    this.iframes = 0;
    this.slowT = 0;
    this.hurtT = 0;
    this.freezeT = 0; // per-pair hit-stop timer (feel.feedback)
    this.walkPhase = 0;
    this.drawScale = 1; // visual size only; collision uses radius
    this.handX = this.x + 16;
    this.handY = this.y - 6;
  }

  get invulnerable() { return this.iframes > 0 || this.dashT > 0; }

  update(dt, input, mods, feel, particles, rng) {
    const ax = input.axisX();
    const ay = input.axisY();
    const slow = this.slowT > 0 ? 0.45 : 1;
    const sp = this.speed * TUNING.playerSpeedScale * slow * (this.dashT > 0 ? 3.1 : 1);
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
      feel.feedback('small');
    }
    // hand follows the mouse side of the body
    const mx = input.mouseX - this.x;
    this.handX = this.x + clamp(mx * 0.08, -22, 22) + this.facing * 10;
    this.handY = this.y - 14;
  }

  hurt(feel) {
    this.hurtT = 0.45;
    this.iframes = 1.5;
    feel.flash('#E63946', 0.18);
    feel.feedback('medium');
  }

  draw(ctx, time, fever) {
    // CHEF BUN — 96px tall at drawScale 1 (gameplay runs 1.3 ≈ 120px):
    // conical hat with a bowl badge, cream apron, vermillion belt, ladle in
    // the free hand, black 4px outlines, warm lantern glow behind him.
    const bob = Math.sin(this.walkPhase) * 2.2;
    const x = this.x, y = this.y + bob * 0.4;
    const f = this.facing;
    const s = this.drawScale || 1;
    const blink = this.iframes > 0 && Math.floor(time * 18) % 2 === 0;
    ctx.save();
    if (blink) ctx.globalAlpha = 0.45;
    const ink = '#000000';
    const outline = (w = 4) => { ctx.strokeStyle = ink; ctx.lineWidth = w; ctx.lineJoin = 'round'; ctx.stroke(); };
    // lantern glow halo so the chef pops off the night market
    const glow = ctx.createRadialGradient(x, y - 12, 6, x, y - 12, 56 * s);
    glow.addColorStop(0, 'rgba(255,179,71,0.30)');
    glow.addColorStop(1, 'rgba(255,179,71,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x, y - 12, 56 * s, 0, Math.PI * 2); ctx.fill();
    // hard shadow: parallelogram skewed 30°, 1.8× height
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath();
    ctx.moveTo(x - 20, this.y + 34);
    ctx.lineTo(x + 20, this.y + 34);
    ctx.lineTo(x + 20 + 150, this.y + 34 + 30);
    ctx.lineTo(x - 20 + 150, this.y + 34 + 30);
    ctx.closePath();
    ctx.fill();
    // body scaled around the feet; the noodle arm + hand draw after the
    // restore in world coords so the hand stays on the rope origin
    ctx.save();
    ctx.translate(x, this.y + 34);
    ctx.scale(s, s);
    ctx.translate(-x, -(this.y + 34));
    // legs / robe skirt
    ctx.fillStyle = this.hurtT > 0 ? '#E63946' : '#2A2A55';
    ctx.beginPath();
    ctx.roundRect(x - 17, y + 6, 34, 28, 8);
    ctx.fill(); outline();
    // torso + cream apron
    ctx.fillStyle = this.hurtT > 0 ? '#E63946' : '#34346B';
    ctx.beginPath();
    ctx.roundRect(x - 19, y - 22, 38, 32, 9);
    ctx.fill(); outline();
    ctx.fillStyle = '#FFF3E0';
    ctx.beginPath();
    ctx.roundRect(x - 13, y - 14, 26, 26, 6);
    ctx.fill(); outline(3);
    // vermillion belt
    ctx.fillStyle = '#E63946';
    ctx.fillRect(x - 13, y + 2, 26, 5);
    // head
    ctx.fillStyle = '#F2C894';
    ctx.beginPath();
    ctx.arc(x, y - 32, 12, 0, Math.PI * 2);
    ctx.fill(); outline();
    // conical hat with bowl badge
    ctx.fillStyle = '#E8C98A';
    ctx.beginPath();
    ctx.moveTo(x - 26, y - 40);
    ctx.lineTo(x, y - 58);
    ctx.lineTo(x + 26, y - 40);
    ctx.closePath();
    ctx.fill(); outline();
    ctx.fillStyle = '#E63946';
    ctx.beginPath();
    ctx.arc(x, y - 47, 5, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
    // eyes toward facing
    ctx.fillStyle = '#14142B';
    ctx.beginPath();
    ctx.arc(x + f * 4 - 4, y - 32, 2.1, 0, Math.PI * 2);
    ctx.arc(x + f * 4 + 4, y - 32, 2.1, 0, Math.PI * 2);
    ctx.fill();
    // ladle arm (free hand, opposite the noodle hand)
    const lx = x - f * 22, ly = y - 6 + Math.sin(this.walkPhase) * 2;
    ctx.strokeStyle = '#34346B';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - f * 14, y - 14);
    ctx.lineTo(lx, ly);
    ctx.stroke();
    ctx.strokeStyle = '#8A6A3A';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.lineTo(lx - f * 8, ly - 12);
    ctx.stroke();
    ctx.fillStyle = '#C8C8D8';
    ctx.beginPath();
    ctx.arc(lx - f * 9, ly - 14, 6, 0, Math.PI * 2);
    ctx.fill(); outline(2.5);
    ctx.restore();
    // noodle arm to hand (world coords — the rope starts at the hand)
    ctx.strokeStyle = '#34346B';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    // shoulder point after the feet-anchored body scale
    ctx.moveTo(x + f * 14 * s, this.y + 34 + (bob * 0.4 - 48) * s);
    ctx.lineTo(this.handX, this.handY);
    ctx.stroke();
    ctx.fillStyle = '#F2C894';
    ctx.beginPath();
    ctx.arc(this.handX, this.handY, 5.5, 0, Math.PI * 2);
    ctx.fill(); outline(2.5);
    if (fever) {
      ctx.strokeStyle = 'rgba(255,90,60,0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y - 8, (40 + Math.sin(time * 9) * 2.5) * s, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}
