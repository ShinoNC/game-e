// core/spirits.js — spirit entities: spawn, nine behaviours, slung pinball
// physics, damage and drawing. Defs live in content/spirits.js.

import { clamp, dist } from '../engine/rng.js';
import { TUNING } from '../engine/tuning.js';
import { spiritDef } from '../content/spirits.js';
import { noodleById } from '../content/noodles-def.js';
import { ARENA } from './player.js';

let NEXT_ID = 1;

export class Spirit {
  constructor(typeId, x, y, rng, speedScale = 1) {
    const def = spiritDef(typeId);
    this.id = NEXT_ID++;
    this.type = typeId;
    this.def = def;
    this.x = x; this.y = y;
    this.vx = 0; this.vy = 0;
    this.hp = def.hp;
    this.maxHp = def.hp;
    this.radius = def.radius;
    this.speed = def.speed * speedScale * TUNING.spiritSpeedScale * rng.range(0.9, 1.1);
    this.freezeT = 0; // per-pair hit-stop timer (feel.feedback)
    this.state = 'free'; // free | held | slung
    this.heldBy = null;
    this.heldT = 0;
    this.slungT = 0;
    this.spin = 0;
    this.slowT = 0;
    this.whipHitT = 0;
    this.hitFlash = 0;
    this.resistT = 0; // wrong-noodle whip: shake + badge pulse, no text
    this.shootT = rng.range(1.2, 2.4);
    this.chargeT = rng.range(1.4, 2.6);
    this.chargeState = 'stalk';
    this.chargeVX = 0; this.chargeVY = 0;
    this.wobble = rng.next() * Math.PI * 2;
    this.trailT = 0;
    this.splashed = false;
    this.bornT = 0;
  }

  get alive() { return this.hp > 0; }

  update(dt, chef, rng, events, mods) {
    this.bornT += dt;
    this.wobble += dt * 3;
    if (this.hitFlash > 0) this.hitFlash -= dt;
    if (this.resistT > 0) this.resistT -= dt;
    if (this.whipHitT > 0) this.whipHitT -= dt;
    if (this.slowT > 0) this.slowT -= dt;
    const slowF = (this.slowT > 0 ? 0.45 : 1) * mods.spiritSlow;

    if (this.state === 'held') return;

    if (this.state === 'slung') {
      this.slungT -= dt;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.vx *= Math.pow(0.4, dt);
      this.vy *= Math.pow(0.4, dt);
      // wall bounce — armored brutes crack on walls
      let bounced = false;
      if (this.x < ARENA.left + this.radius) { this.x = ARENA.left + this.radius; this.vx = Math.abs(this.vx); bounced = true; }
      if (this.x > ARENA.right - this.radius) { this.x = ARENA.right - this.radius; this.vx = -Math.abs(this.vx); bounced = true; }
      if (this.y < ARENA.top + this.radius) { this.y = ARENA.top + this.radius; this.vy = Math.abs(this.vy); bounced = true; }
      if (this.y > ARENA.bottom - this.radius) { this.y = ARENA.bottom - this.radius; this.vy = -Math.abs(this.vy); bounced = true; }
      if (bounced) events.onWallBounce?.(this);
      if (this.slungT <= 0 || Math.hypot(this.vx, this.vy) < 60) {
        this.state = 'free';
        this.vx = 0; this.vy = 0;
      }
      return;
    }

    // free behaviours
    const dx = chef.x - this.x;
    const dy = chef.y - this.y;
    const d = Math.hypot(dx, dy) || 1;
    const ux = dx / d, uy = dy / d;
    const sp = this.speed * slowF;
    switch (this.def.behaviour) {
      case 'drift':
        this.vx = ux * sp; this.vy = uy * sp + Math.sin(this.wobble) * 12;
        break;
      case 'shooter':
        this.vx = ux * sp * 0.7; this.vy = uy * sp * 0.7;
        this.shootT -= dt;
        if (this.shootT <= 0 && d < 420) {
          this.shootT = rng.range(1.8, 2.8);
          events.onShoot?.(this, ux, uy);
        }
        break;
      case 'zigzag': {
        const px = -uy, py = ux;
        const z = Math.sin(this.wobble * 2.6) * 0.85;
        this.vx = (ux + px * z) * sp; this.vy = (uy + py * z) * sp;
        break;
      }
      case 'splitter':
        this.vx = ux * sp; this.vy = uy * sp;
        break;
      case 'sticky':
        this.vx = ux * sp; this.vy = uy * sp;
        break;
      case 'charger':
        this.chargeT -= dt;
        if (this.chargeState === 'stalk') {
          this.vx = ux * sp * 0.75; this.vy = uy * sp * 0.75;
          if (this.chargeT <= 0 && d < 380) { this.chargeState = 'aim'; this.chargeT = 0.45; }
        } else if (this.chargeState === 'aim') {
          this.vx = 0; this.vy = 0;
          this.chargeVX = ux; this.chargeVY = uy;
          if (this.chargeT <= 0) { this.chargeState = 'charge'; this.chargeT = 0.55; }
        } else {
          this.vx = this.chargeVX * sp * 4.4; this.vy = this.chargeVY * sp * 4.4;
          if (this.chargeT <= 0) { this.chargeState = 'stalk'; this.chargeT = rng.range(1.4, 2.4); }
        }
        break;
      case 'bouncer':
        if (this.vx === 0 && this.vy === 0) {
          const a = rng.next() * Math.PI * 2;
          this.vx = Math.cos(a) * sp * 1.6; this.vy = Math.sin(a) * sp * 1.6;
        }
        this.vx += ux * sp * 0.35 * dt * 8;
        this.vy += uy * sp * 0.35 * dt * 8;
        break;
      case 'burner':
        this.vx = ux * sp; this.vy = uy * sp;
        this.trailT -= dt;
        if (this.trailT <= 0) { this.trailT = 0.16; events.onTrail?.(this); }
        break;
      case 'armored':
        this.vx = ux * sp; this.vy = uy * sp;
        break;
      default:
        this.vx = ux * sp; this.vy = uy * sp;
    }
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (this.def.behaviour === 'bouncer') {
      if (this.x < ARENA.left + this.radius || this.x > ARENA.right - this.radius) this.vx *= -1;
      if (this.y < ARENA.top + this.radius || this.y > ARENA.bottom - this.radius) this.vy *= -1;
    }
    this.x = clamp(this.x, ARENA.left + this.radius, ARENA.right - this.radius);
    // +6 at the bottom: the ghost tail and shadow hang below the centre,
    // and the whole sprite must stay clear of the SUPPLIES bar
    this.y = clamp(this.y, ARENA.top + this.radius, ARENA.bottom - this.radius - 6);
  }

  damage(amount, events, source, noodleId) {
    if (this.hp <= 0) return false; // already KO'd — onKO fires exactly once
    // Armored brutes shrug off everything except a wall-sling, a pinball
    // hit, or an UDON whip — the heavy noodle cracks the crust.
    if (this.def.behaviour === 'armored' && source !== 'wall' && source !== 'slung-hit' && !(source === 'whip' && noodleId === 'udon')) {
      events.onArmorClang?.(this);
      return false;
    }
    this.hp -= amount;
    this.hitFlash = 0.16;
    if (this.hp <= 0) events.onKO?.(this, source);
    return true;
  }

  draw(ctx, time, opts = {}) {
    const bob = Math.sin(this.wobble) * 3;
    // resisted whip: the spirit shudders in place instead of wearing text
    const shudder = this.resistT > 0 ? Math.sin(time * 46) * 2.5 : 0;
    const x = this.x + shudder, y = this.y + bob;
    const r = this.radius;
    const c = this.def.color;
    ctx.save();
    ctx.translate(x, y);
    if (this.state === 'slung') ctx.rotate(time * this.spin);
    // charge telegraph (phantom charger, aim state): drawn first so it
    // never covers the actor — a dashed lane toward the chef, a solid
    // fill that grows with aim progress, chevrons at the lane's end and
    // a ring around the spirit that shrinks as the charge nears.
    if (this.chargeState === 'aim' && this.state === 'free') {
      const prog = Math.max(0, Math.min(1, 1 - this.chargeT / 0.45));
      const lane = 240;
      const x0 = this.chargeVX * r * 0.8, y0 = this.chargeVY * r * 0.8;
      const x1 = this.chargeVX * lane, y1 = this.chargeVY * lane;
      ctx.strokeStyle = 'rgba(230,57,70,0.45)';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 7]);
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
      ctx.setLineDash([]);
      // progress fill along the lane
      ctx.strokeStyle = 'rgba(230,57,70,0.9)';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x0 + (x1 - x0) * prog, y0 + (y1 - y0) * prog);
      ctx.stroke();
      // chevrons at the lane end, pointing along the charge
      const ang = Math.atan2(this.chargeVY, this.chargeVX);
      ctx.save();
      ctx.translate(x1, y1);
      ctx.rotate(ang);
      ctx.strokeStyle = 'rgba(230,57,70,0.9)';
      ctx.lineWidth = 3;
      for (const off of [0, -12]) {
        ctx.beginPath();
        ctx.moveTo(off + 6, -7);
        ctx.lineTo(off + 13, 0);
        ctx.lineTo(off + 6, 7);
        ctx.stroke();
      }
      ctx.restore();
      // shrinking ring: wide when the aim starts, tight at launch
      const ringR = r * (2.4 - 1.15 * prog);
      ctx.strokeStyle = 'rgba(230,57,70,0.7)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, ringR, 0, Math.PI * 2);
      ctx.stroke();
    }
    // counter ring under spirits that carry no number badge: jade when
    // the equipped noodle can catch it, grey when it would resist
    if (opts.ring) {
      ctx.strokeStyle = opts.ring === 'jade' ? 'rgba(87,230,196,0.55)' : 'rgba(160,165,185,0.45)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, r * 0.98, r * 1.08, r * 0.34, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    // hard shadow: parallelogram skewed 30°, 1.8× height
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath();
    ctx.moveTo(-r * 0.8, r * 1.05);
    ctx.lineTo(r * 0.8, r * 1.05);
    ctx.lineTo(r * 0.8 + r * 2.6, r * 1.05 + r * 0.55);
    ctx.lineTo(-r * 0.8 + r * 2.6, r * 1.05 + r * 0.55);
    ctx.closePath();
    ctx.fill();
    // glow
    ctx.fillStyle = 'rgba(87,230,196,0.16)';
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.7, 0, Math.PI * 2);
    ctx.fill();
    // ghost tail, black 4px outline
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(0, -r * 0.15, r, Math.PI, 0);
    ctx.lineTo(r, r * 0.55);
    for (let i = 0; i < 4; i++) {
      const tx = r - (i + 0.5) * (r / 2);
      ctx.quadraticCurveTo(tx + r / 4, r * 0.85 + Math.sin(time * 6 + i) * 2, tx, r * 0.55);
    }
    ctx.lineTo(-r, r * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.stroke();
    // type marks — one silhouette feature per species, readable at 512px
    ctx.fillStyle = 'rgba(20,20,43,0.85)';
    if (this.type === 'bao') {
      // bun pleats: three pinched arcs + twist knob on top
      ctx.strokeStyle = 'rgba(120,90,40,0.8)';
      ctx.lineWidth = 2.6;
      for (const fx of [-0.45, 0, 0.45]) {
        ctx.beginPath();
        ctx.arc(fx * r, -r * 0.92, r * 0.24, Math.PI * 1.05, Math.PI * 1.95);
        ctx.stroke();
      }
      ctx.fillStyle = '#C8A05A';
      ctx.beginPath(); ctx.arc(0, -r * 1.12, r * 0.13, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#000000'; ctx.lineWidth = 2; ctx.stroke();
    } else if (this.type === 'teapot') {
      // lid + knob, spout on the right flank, handle arc on the left
      ctx.fillStyle = 'rgba(20,20,43,0.85)';
      ctx.fillRect(-r * 0.5, -r * 1.25, r, r * 0.3);
      ctx.beginPath(); ctx.arc(0, -r * 1.3, r * 0.22, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(r * 0.82, -r * 0.3);
      ctx.lineTo(r * 1.45, -r * 0.62);
      ctx.lineTo(r * 1.3, -r * 0.05);
      ctx.lineTo(r * 0.9, r * 0.12);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(20,20,43,0.85)';
      ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.arc(-r * 0.95, -r * 0.1, r * 0.42, Math.PI * 0.6, Math.PI * 1.5); ctx.stroke();
    } else if (this.type === 'serpent') {
      // the skewer through the body, pointed tip up-right
      ctx.strokeStyle = '#8A5A2A';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-r * 1.35, r * 0.45); ctx.lineTo(r * 1.35, -r * 0.55); ctx.stroke();
      ctx.fillStyle = '#C8C8D8';
      ctx.beginPath();
      ctx.moveTo(r * 1.35, -r * 0.55);
      ctx.lineTo(r * 1.05, -r * 0.62);
      ctx.lineTo(r * 1.2, -r * 0.32);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#E63946';
      ctx.beginPath(); ctx.arc(-r * 1.35, r * 0.45, r * 0.14, 0, Math.PI * 2); ctx.fill();
    } else if (this.type === 'wisp') {
      // flame tail flickering under the ghost hem
      const fl = Math.sin(time * 9 + this.wobble * 2) * r * 0.08;
      ctx.fillStyle = '#FF7A3C';
      ctx.beginPath();
      ctx.moveTo(-r * 0.34, r * 0.6);
      ctx.quadraticCurveTo(-r * 0.1 + fl, r * 1.05, fl, r * 1.3);
      ctx.quadraticCurveTo(r * 0.12 + fl, r * 1.02, r * 0.34, r * 0.6);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#FFD166';
      ctx.beginPath();
      ctx.moveTo(-r * 0.16, r * 0.62);
      ctx.quadraticCurveTo(fl * 0.6, r * 0.95, fl * 0.6, r * 1.08);
      ctx.quadraticCurveTo(r * 0.16, r * 0.9, r * 0.16, r * 0.62);
      ctx.closePath(); ctx.fill();
    } else if (this.type === 'mochi') {
      // a drip stretching off the bottom, about to fall
      const stretch = 1 + 0.18 * Math.sin(time * 3 + this.wobble);
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.moveTo(-r * 0.16, r * 0.62);
      ctx.quadraticCurveTo(-r * 0.2, r * 0.62 + r * 0.42 * stretch, 0, r * 0.62 + r * 0.52 * stretch);
      ctx.quadraticCurveTo(r * 0.2, r * 0.62 + r * 0.42 * stretch, r * 0.16, r * 0.62);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#000000'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath(); ctx.ellipse(-r * 0.05, r * 0.62 + r * 0.3 * stretch, r * 0.05, r * 0.12, 0, 0, Math.PI * 2); ctx.fill();
    } else if (this.type === 'phantom') {
      // two long chopstick arms angled down from the shoulders
      ctx.strokeStyle = '#5A4A8A';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-r * 0.85, -r * 0.1); ctx.lineTo(-r * 1.5, r * 0.75); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(r * 0.85, -r * 0.1); ctx.lineTo(r * 1.5, r * 0.75); ctx.stroke();
      ctx.strokeStyle = '#8A7AC8';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-r * 0.85, -r * 0.1); ctx.lineTo(-r * 1.5, r * 0.75); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(r * 0.85, -r * 0.1); ctx.lineTo(r * 1.5, r * 0.75); ctx.stroke();
    } else if (this.type === 'soda') {
      // fizz bubbles rising through the body
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      for (let i = 0; i < 3; i++) {
        const ph = (time * 0.9 + i * 0.37 + this.wobble * 0.1) % 1;
        const bx2 = (i - 1) * r * 0.34 + Math.sin(ph * 9 + i) * 2;
        const by2 = r * 0.45 - ph * r * 1.1;
        ctx.beginPath(); ctx.arc(bx2, by2, r * (0.09 + ph * 0.08), 0, Math.PI * 2); ctx.fill();
      }
    } else if (this.type === 'chili') {
      // demon horns + a flame tuft between them
      ctx.fillStyle = '#7A1F1F';
      for (const sgn of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(sgn * r * 0.55, -r * 0.82);
        ctx.lineTo(sgn * r * 0.95, -r * 1.35);
        ctx.lineTo(sgn * r * 0.3, -r * 1.05);
        ctx.closePath(); ctx.fill();
      }
      const fl = Math.sin(time * 10 + this.wobble) * r * 0.06;
      ctx.fillStyle = '#FF7A3C';
      ctx.beginPath();
      ctx.moveTo(-r * 0.2, -r * 0.95);
      ctx.quadraticCurveTo(fl, -r * 1.3, fl, -r * 1.45);
      ctx.quadraticCurveTo(r * 0.18, -r * 1.2, r * 0.2, -r * 0.95);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2A7F3A';
      ctx.beginPath(); ctx.ellipse(0, -r * 0.98, r * 0.3, r * 0.13, 0.4, 0, Math.PI * 2); ctx.fill();
    } else if (this.type === 'brute') {
      // riveted crust plates across the shoulders
      ctx.fillStyle = '#8A6A3A';
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 2.5;
      for (const [px, py, pw] of [[-0.62, -0.72, 0.5], [0.12, -0.78, 0.5], [-0.25, -0.45, 0.5]]) {
        ctx.beginPath();
        ctx.roundRect(px * r, py * r, pw * r, r * 0.34, 4);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#3E281C';
        ctx.beginPath(); ctx.arc((px + pw / 2) * r, (py + 0.17) * r, 2.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#8A6A3A';
      }
    }
    // face — glow eyes at least 18px across (glow disc + bright core)
    const look = this.state === 'held' ? 0 : 2;
    const eyeR = Math.max(9, r * 0.34);
    for (const ex of [-r * 0.34 + look, r * 0.34 + look]) {
      ctx.fillStyle = 'rgba(87,230,196,0.28)';
      ctx.beginPath();
      ctx.arc(ex, -r * 0.18, eyeR * 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(87,230,196,0.72)';
      ctx.beginPath();
      ctx.arc(ex, -r * 0.18, eyeR, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#EFFFF8';
      ctx.beginPath();
      ctx.arc(ex, -r * 0.18, eyeR * 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#14142B';
      ctx.beginPath();
      ctx.arc(ex, -r * 0.18, eyeR * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#14142B';
    ctx.beginPath();
    ctx.ellipse(look, r * 0.22, r * 0.2, r * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();
    if (this.hitFlash > 0) {
      ctx.globalAlpha = this.hitFlash * 4;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
    // hp pips for multi-hp spirits
    if (this.maxHp > 1 && this.hp < this.maxHp) {
      for (let i = 0; i < this.maxHp; i++) {
        ctx.fillStyle = i < this.hp ? '#FFD166' : 'rgba(20,20,43,0.6)';
        ctx.fillRect(-this.maxHp * 5 + i * 10, -r - 12, 7, 4);
      }
    }
    // counter hint: a badge in the counter noodle's glow colour with its
    // key number (matches the NOODLE RACK 1–4), so the player knows
    // which noodle to switch to. A resisted whip pulses the badge bigger.
    // Badges are rationed (opts.badge, max 4 on screen — targeted spirits
    // and counter suggestions); the rest wear the ground ring instead.
    if (this.def.weakTo && this.state !== 'held' && opts.badge !== false) {
      const counter = noodleById(this.def.weakTo);
      const by = -r - 26;
      const br = this.resistT > 0 ? 13 : 10;
      ctx.fillStyle = counter.glow;
      ctx.beginPath(); ctx.arc(0, by, br, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = '#14142B';
      ctx.font = `800 ${this.resistT > 0 ? 17 : 14}px "Baloo 2", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(counter.key, 0, by + 1);
    }
    ctx.restore();
  }
}

export function spawnSpirit(typeId, rng, speedScale) {
  const side = rng.int(0, 3);
  let x, y;
  if (side === 0) { x = ARENA.left + 10; y = rng.range(ARENA.top + 30, ARENA.bottom - 30); }
  else if (side === 1) { x = ARENA.right - 10; y = rng.range(ARENA.top + 30, ARENA.bottom - 30); }
  else if (side === 2) { x = rng.range(ARENA.left + 40, ARENA.right - 40); y = ARENA.top + 10; }
  else { x = rng.range(ARENA.left + 40, ARENA.right - 40); y = ARENA.bottom - 10; }
  return new Spirit(typeId, x, y, rng, speedScale);
}
