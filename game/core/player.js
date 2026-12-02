// core/player.js — the chef: WASD movement, steam dash with i-frames,
// sticky slow from Mochi Blobs, and the hand the noodle hangs from.

import { clamp } from '../engine/rng.js';
import { TUNING } from '../engine/tuning.js';
import { traceRoughEllipse, traceRoughCircle, traceRoughPoly, traceRoughRect, inkStroke, roughLine, watercolor, hatch } from '../engine/ink.js';

export const ARENA = { left: 46, right: 978, top: 150, bottom: 532 };

// The dashboard band sits at y540; with the dashboard on, the playable
// band ends above it so nothing hides behind the band. With the
// dashboard off, the minimal HUD leaves the full height playable.
export function setDashboardArena(on) {
  ARENA.bottom = on ? 532 : 566;
}

// Chef skins, unlocked by the best medal count across finished runs
// (state.lifeMedals). Cycle on the title screen with [ and ]. The
// BROTH CHARM (+25 broth capacity every night) unlocks at 10 medals.
export const SKINS = [
  { name: 'CLASSIC', medals: 0, apron: '#FFF3E0', hat: '#E8C98A', robe: '#2A2A55', torso: '#34346B' },
  { name: 'JADE APRON', medals: 5, apron: '#BFF5E4', hat: '#8FE8CC', robe: '#1E4A44', torso: '#2A6A5E' },
  { name: 'VERMILLION', medals: 15, apron: '#FFE3C9', hat: '#E63946', robe: '#6E1F2A', torso: '#8C2A38' },
  { name: 'GOLDEN', medals: 20, apron: '#FFEDB0', hat: '#FFD166', robe: '#5A4416', torso: '#7A5E22' },
  { name: 'DAWN', medals: 27, apron: '#EFFFF8', hat: '#57E6C4', robe: '#2A5A6E', torso: '#3A7A8E' },
];
export const CHARM_MEDALS = 10;
export const CHARM_BROTH_BONUS = 25;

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
    this.skin = SKINS[0]; // medal-unlocked chef skin (title [ / ])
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
    const outline = (traceFn, w = 4) => inkStroke(ctx, traceFn, ink, w, { salt: 41 });
    // lantern glow halo so the chef pops off the night market
    const glow = ctx.createRadialGradient(x, y - 12, 6, x, y - 12, 56 * s);
    glow.addColorStop(0, 'rgba(255,179,71,0.30)');
    glow.addColorStop(1, 'rgba(255,179,71,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x, y - 12, 56 * s, 0, Math.PI * 2); ctx.fill();
    // hard shadow: parallelogram skewed 30°, 1.8× height
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    traceRoughPoly(ctx, [[x - 20, this.y + 34], [x + 20, this.y + 34], [x + 20 + 150, this.y + 34 + 30], [x - 20 + 150, this.y + 34 + 30]], { closed: true, salt: 42 });
    ctx.fill();
    // body scaled around the feet; the noodle arm + hand draw after the
    // restore in world coords so the hand stays on the rope origin
    ctx.save();
    ctx.translate(x, this.y + 34);
    ctx.scale(s, s);
    ctx.translate(-x, -(this.y + 34));
    // legs / robe skirt — watercolor wash, hatched hem, inked edge
    const skin = this.skin || SKINS[0];
    const skirt = (st) => traceRoughRect(ctx, x - 17, y + 6, 34, 28, { salt: st, r: 8 });
    watercolor(ctx, skirt, this.hurtT > 0 ? '#E63946' : skin.robe, { cx: x, cy: y + 20, r: 26, salt: 43 });
    hatch(ctx, skirt, x - 17, y + 22, 34, 12, { color: 'rgba(0,0,0,0.25)', spacing: 4, salt: 43 });
    outline(skirt);
    // torso + apron (skin colours; hurt flash still reads vermillion)
    const torso = (st) => traceRoughRect(ctx, x - 19, y - 22, 38, 32, { salt: st, r: 9 });
    watercolor(ctx, torso, this.hurtT > 0 ? '#E63946' : skin.torso, { cx: x, cy: y - 6, r: 28, salt: 44 });
    outline(torso);
    const apron = (st) => traceRoughRect(ctx, x - 13, y - 14, 26, 26, { salt: st, r: 6 });
    watercolor(ctx, apron, skin.apron, { cx: x, cy: y - 1, r: 20, salt: 45 });
    outline(apron, 3);
    // vermillion belt
    ctx.fillStyle = '#E63946';
    traceRoughRect(ctx, x - 13, y + 2, 26, 5, { salt: 46, amp: 0.6 });
    ctx.fill();
    // head
    const head = (st) => traceRoughCircle(ctx, x, y - 32, 12, { salt: st });
    watercolor(ctx, head, '#F2C894', { cx: x, cy: y - 32, r: 14, salt: 47 });
    outline(head);
    // conical hat with bowl badge
    const hat = (st) => traceRoughPoly(ctx, [[x - 26, y - 40], [x, y - 58], [x + 26, y - 40]], { closed: true, salt: st });
    watercolor(ctx, hat, skin.hat, { cx: x, cy: y - 46, r: 24, salt: 48 });
    hatch(ctx, hat, x - 26, y - 58, 52, 18, { color: 'rgba(120,90,40,0.22)', spacing: 4, salt: 48 });
    outline(hat);
    ctx.fillStyle = '#E63946';
    traceRoughEllipse(ctx, x, y - 47, 5, 5, { salt: 49, a0: 0, a1: Math.PI });
    ctx.closePath();
    ctx.fill();
    // eyes toward facing
    ctx.fillStyle = '#14142B';
    traceRoughCircle(ctx, x + f * 4 - 4, y - 32, 2.1, { salt: 50 });
    ctx.fill();
    traceRoughCircle(ctx, x + f * 4 + 4, y - 32, 2.1, { salt: 51 });
    ctx.fill();
    // ladle arm (free hand, opposite the noodle hand)
    const lx = x - f * 22, ly = y - 6 + Math.sin(this.walkPhase) * 2;
    roughLine(ctx, x - f * 14, y - 14, lx, ly, { color: '#34346B', width: 8, salt: 52 });
    roughLine(ctx, lx, ly, lx - f * 8, ly - 12, { color: '#8A6A3A', width: 3.5, salt: 53 });
    const ladle = (st) => traceRoughCircle(ctx, lx - f * 9, ly - 14, 6, { salt: st });
    watercolor(ctx, ladle, '#C8C8D8', { cx: lx - f * 9, cy: ly - 14, r: 8, salt: 54 });
    outline(ladle, 2.5);
    ctx.restore();
    // noodle arm to hand (world coords — the rope starts at the hand)
    roughLine(ctx, x + f * 14 * s, this.y + 34 + (bob * 0.4 - 48) * s, this.handX, this.handY, { color: '#34346B', width: 8, salt: 55 });
    const hand = (st) => traceRoughCircle(ctx, this.handX, this.handY, 5.5, { salt: st });
    watercolor(ctx, hand, '#F2C894', { cx: this.handX, cy: this.handY, r: 7, salt: 56 });
    outline(hand, 2.5);
    if (fever) {
      inkStroke(ctx, (st) => traceRoughCircle(ctx, x, y - 8, (40 + Math.sin(time * 9) * 2.5) * s, { salt: st }), 'rgba(255,90,60,0.85)', 3, { salt: 57 });
    }
    ctx.restore();
  }
}
