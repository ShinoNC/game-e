// core/spirits.js — spirit entities: spawn, nine behaviours, slung pinball
// physics, damage and drawing. Defs live in content/spirits.js.

import { clamp, dist } from '../engine/rng.js';
import { TUNING } from '../engine/tuning.js';
import { traceRoughEllipse, traceRoughCircle, traceRoughPoly, traceRoughRect, inkStroke, roughLine, watercolor, hatch } from '../engine/ink.js';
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
    this.wrongCatchT = 0; // wrong-noodle slip feedback cooldown (noodles.js)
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
    // PERFECT catch window: 120ms after spawn and after every sharp
    // direction change (>60° against the heading 0.18s ago). A catch
    // inside the window pays ×1.5 score — the skill shot of the game.
    this.perfectT = 0.12;
    this.perfectCaught = false;
    // AGED shot (tension rope): a spirit slung from the aged window
    // pierces bodies, hits for ×2 and pays ×2 score until it stops.
    this.agedShot = false;
    this.killedByAged = false;
    this.pinballHits = 0; // bodies bowled through this sling flight
    this._angRef = null;
    this._angRefT = 0;
  }

  get alive() { return this.hp > 0; }

  update(dt, chef, rng, events, mods) {
    this.bornT += dt;
    if (this.perfectT > 0) this.perfectT -= dt;
    this.wobble += dt * 3;
    if (this.hitFlash > 0) this.hitFlash -= dt;
    if (this.resistT > 0) this.resistT -= dt;
    if (this.whipHitT > 0) this.whipHitT -= dt;
    if (this.wrongCatchT > 0) this.wrongCatchT -= dt;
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
        this.agedShot = false; // the aged charge burns out with the flight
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
    // PERFECT window refresh: compare today's heading with the heading
    // 0.18s ago — a sharp turn (charger launch, wall bounce, zigzag
    // extreme, chef cutting across) reopens the 120ms catch window.
    this._angRefT += dt;
    if (Math.hypot(this.vx, this.vy) > 5) {
      const ang = Math.atan2(this.vy, this.vx);
      if (this._angRef === null) { this._angRef = ang; this._angRefT = 0; }
      else if (this._angRefT >= 0.18) {
        let diff = Math.abs(ang - this._angRef) % (Math.PI * 2);
        if (diff > Math.PI) diff = Math.PI * 2 - diff;
        if (diff > 1.05) this.perfectT = 0.12;
        this._angRef = ang;
        this._angRefT = 0;
      }
    }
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
      for (const off of [0, -12]) {
        roughLine(ctx, off + 6, -7, off + 13, 0, { color: 'rgba(230,57,70,0.9)', width: 3, salt: this.id });
        roughLine(ctx, off + 13, 0, off + 6, 7, { color: 'rgba(230,57,70,0.9)', width: 3, salt: this.id + 1 });
      }
      ctx.restore();
      // shrinking ring: wide when the aim starts, tight at launch
      const ringR = r * (2.4 - 1.15 * prog);
      inkStroke(ctx, (s) => traceRoughCircle(ctx, 0, 0, ringR, { salt: s + this.id }), 'rgba(230,57,70,0.7)', 2.5, { salt: this.id });
    }
    // counter ring under spirits that carry no number badge: jade when
    // the equipped noodle can catch it, grey when it would resist
    if (opts.ring) {
      inkStroke(ctx, (s) => traceRoughEllipse(ctx, 0, r * 0.98, r * 1.08, r * 0.34, { salt: s + this.id }),
        opts.ring === 'jade' ? 'rgba(87,230,196,0.55)' : 'rgba(160,165,185,0.45)', 2.5, { salt: this.id + 2 });
    }
    // hard shadow: parallelogram skewed 30°, 1.8× height, edges wobbling
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    traceRoughPoly(ctx, [[-r * 0.8, r * 1.05], [r * 0.8, r * 1.05], [r * 0.8 + r * 2.6, r * 1.05 + r * 0.55], [-r * 0.8 + r * 2.6, r * 1.05 + r * 0.55]], { closed: true, salt: this.id + 3 });
    ctx.fill();
    // glow
    ctx.fillStyle = 'rgba(87,230,196,0.16)';
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.7, 0, Math.PI * 2);
    ctx.fill();
    // ghost body: hand-inked dome + wavy tail, watercolor wash pooled
    // darker at the rim, pencil hatch shading along the hem
    const bodyPts = [];
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI - (i / 10) * Math.PI;
      bodyPts.push([Math.cos(a) * r, -r * 0.15 - Math.sin(a) * r]);
    }
    bodyPts.push([r, r * 0.55]);
    for (let i = 0; i < 4; i++) {
      const tx = r - (i + 0.5) * (r / 2);
      bodyPts.push([tx + r / 4, r * 0.85 + Math.sin(time * 6 + i) * 2], [tx, r * 0.55]);
    }
    bodyPts.push([-r, r * 0.55]);
    const traceBody = (s) => traceRoughPoly(ctx, bodyPts, { closed: true, amp: 1.6, salt: s + this.id * 3, step: 7 });
    watercolor(ctx, traceBody, c, { cx: 0, cy: -r * 0.1, r: r * 1.15, salt: this.id * 3 });
    hatch(ctx, traceBody, -r, r * 0.18, r * 2, r * 0.75, { color: 'rgba(10,10,24,0.16)', spacing: 5, salt: this.id });
    inkStroke(ctx, traceBody, '#000000', 4, { salt: this.id * 3 });
    // type marks — one silhouette feature per species, readable at 512px
    ctx.fillStyle = 'rgba(20,20,43,0.85)';
    if (this.type === 'bao') {
      // bun pleats: three pinched arcs + twist knob on top
      for (const fx of [-0.45, 0, 0.45]) {
        inkStroke(ctx, (s) => traceRoughEllipse(ctx, fx * r, -r * 0.92, r * 0.24, r * 0.24, { salt: s + this.id, a0: Math.PI * 1.05, a1: Math.PI * 1.95 }), 'rgba(120,90,40,0.8)', 2.6, { salt: this.id });
      }
      watercolor(ctx, (s) => traceRoughCircle(ctx, 0, -r * 1.12, r * 0.13, { salt: s + this.id }), '#C8A05A', { cx: 0, cy: -r * 1.12, r: r * 0.16, salt: this.id });
      inkStroke(ctx, (s) => traceRoughCircle(ctx, 0, -r * 1.12, r * 0.13, { salt: s + this.id }), '#000000', 2, { salt: this.id });
    } else if (this.type === 'teapot') {
      // lid + knob, spout on the right flank, handle arc on the left
      ctx.fillStyle = 'rgba(20,20,43,0.85)';
      traceRoughRect(ctx, -r * 0.5, -r * 1.25, r, r * 0.3, { salt: this.id });
      ctx.fill();
      traceRoughCircle(ctx, 0, -r * 1.3, r * 0.22, { salt: this.id });
      ctx.fill();
      traceRoughPoly(ctx, [[r * 0.82, -r * 0.3], [r * 1.45, -r * 0.62], [r * 1.3, -r * 0.05], [r * 0.9, r * 0.12]], { closed: true, salt: this.id });
      ctx.fill();
      inkStroke(ctx, (s) => traceRoughEllipse(ctx, -r * 0.95, -r * 0.1, r * 0.42, r * 0.42, { salt: s + this.id, a0: Math.PI * 0.6, a1: Math.PI * 1.5 }), 'rgba(20,20,43,0.85)', 3.4, { salt: this.id });
    } else if (this.type === 'serpent') {
      // the skewer through the body, pointed tip up-right
      roughLine(ctx, -r * 1.35, r * 0.45, r * 1.35, -r * 0.55, { color: '#8A5A2A', width: 4, salt: this.id });
      ctx.fillStyle = '#C8C8D8';
      traceRoughPoly(ctx, [[r * 1.35, -r * 0.55], [r * 1.05, -r * 0.62], [r * 1.2, -r * 0.32]], { closed: true, salt: this.id });
      ctx.fill();
      ctx.fillStyle = '#E63946';
      traceRoughCircle(ctx, -r * 1.35, r * 0.45, r * 0.14, { salt: this.id });
      ctx.fill();
    } else if (this.type === 'wisp') {
      // flame tail flickering under the ghost hem
      const fl = Math.sin(time * 9 + this.wobble * 2) * r * 0.08;
      watercolor(ctx, (s) => traceRoughPoly(ctx, [[-r * 0.34, r * 0.6], [-r * 0.1 + fl, r * 1.05], [fl, r * 1.3], [r * 0.12 + fl, r * 1.02], [r * 0.34, r * 0.6]], { closed: true, salt: s + this.id }), '#FF7A3C', { cx: 0, cy: r * 0.95, r: r * 0.45, salt: this.id });
      watercolor(ctx, (s) => traceRoughPoly(ctx, [[-r * 0.16, r * 0.62], [fl * 0.6, r * 0.95], [fl * 0.6, r * 1.08], [r * 0.16, r * 0.9], [r * 0.16, r * 0.62]], { closed: true, salt: s + this.id }), '#FFD166', { cx: 0, cy: r * 0.85, r: r * 0.3, salt: this.id });
    } else if (this.type === 'mochi') {
      // a drip stretching off the bottom, about to fall
      const stretch = 1 + 0.18 * Math.sin(time * 3 + this.wobble);
      const dripPts = [[-r * 0.16, r * 0.62], [-r * 0.2, r * 0.62 + r * 0.42 * stretch], [0, r * 0.62 + r * 0.52 * stretch], [r * 0.2, r * 0.62 + r * 0.42 * stretch], [r * 0.16, r * 0.62]];
      watercolor(ctx, (s) => traceRoughPoly(ctx, dripPts, { closed: true, salt: s + this.id }), c, { cx: 0, cy: r * 0.85, r: r * 0.3, salt: this.id });
      inkStroke(ctx, (s) => traceRoughPoly(ctx, dripPts, { closed: true, salt: s + this.id }), '#000000', 3, { salt: this.id });
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      traceRoughEllipse(ctx, -r * 0.05, r * 0.62 + r * 0.3 * stretch, r * 0.05, r * 0.12, { salt: this.id });
      ctx.fill();
    } else if (this.type === 'phantom') {
      // two long chopstick arms angled down from the shoulders
      roughLine(ctx, -r * 0.85, -r * 0.1, -r * 1.5, r * 0.75, { color: '#5A4A8A', width: 4, salt: this.id });
      roughLine(ctx, r * 0.85, -r * 0.1, r * 1.5, r * 0.75, { color: '#5A4A8A', width: 4, salt: this.id + 1 });
      roughLine(ctx, -r * 0.85, -r * 0.1, -r * 1.5, r * 0.75, { color: '#8A7AC8', width: 2, salt: this.id + 2 });
      roughLine(ctx, r * 0.85, -r * 0.1, r * 1.5, r * 0.75, { color: '#8A7AC8', width: 2, salt: this.id + 3 });
    } else if (this.type === 'soda') {
      // fizz bubbles rising through the body
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      for (let i = 0; i < 3; i++) {
        const ph = (time * 0.9 + i * 0.37 + this.wobble * 0.1) % 1;
        const bx2 = (i - 1) * r * 0.34 + Math.sin(ph * 9 + i) * 2;
        const by2 = r * 0.45 - ph * r * 1.1;
        traceRoughCircle(ctx, bx2, by2, r * (0.09 + ph * 0.08), { salt: this.id + i });
        ctx.fill();
      }
    } else if (this.type === 'chili') {
      // demon horns + a flame tuft between them
      for (const sgn of [-1, 1]) {
        watercolor(ctx, (s) => traceRoughPoly(ctx, [[sgn * r * 0.55, -r * 0.82], [sgn * r * 0.95, -r * 1.35], [sgn * r * 0.3, -r * 1.05]], { closed: true, salt: s + this.id }), '#7A1F1F', { cx: sgn * r * 0.55, cy: -r * 1.05, r: r * 0.35, salt: this.id });
      }
      const fl = Math.sin(time * 10 + this.wobble) * r * 0.06;
      watercolor(ctx, (s) => traceRoughPoly(ctx, [[-r * 0.2, -r * 0.95], [fl, -r * 1.3], [fl, -r * 1.45], [r * 0.18, -r * 1.2], [r * 0.2, -r * 0.95]], { closed: true, salt: s + this.id }), '#FF7A3C', { cx: 0, cy: -r * 1.2, r: r * 0.3, salt: this.id });
      ctx.fillStyle = '#2A7F3A';
      traceRoughEllipse(ctx, 0, -r * 0.98, r * 0.3, r * 0.13, { salt: this.id, rot: 0.4 });
      ctx.fill();
    } else if (this.type === 'brute') {
      // riveted crust plates across the shoulders
      for (const [px, py, pw] of [[-0.62, -0.72, 0.5], [0.12, -0.78, 0.5], [-0.25, -0.45, 0.5]]) {
        watercolor(ctx, (s) => traceRoughRect(ctx, px * r, py * r, pw * r, r * 0.34, { salt: s + this.id, r: 4 }), '#8A6A3A', { cx: (px + pw / 2) * r, cy: (py + 0.17) * r, r: r * 0.3, salt: this.id });
        inkStroke(ctx, (s) => traceRoughRect(ctx, px * r, py * r, pw * r, r * 0.34, { salt: s + this.id, r: 4 }), '#000000', 2.5, { salt: this.id });
        ctx.fillStyle = '#3E281C';
        traceRoughCircle(ctx, (px + pw / 2) * r, (py + 0.17) * r, 2.2, { salt: this.id });
        ctx.fill();
      }
    }
    // face — glow eyes at least 18px across (glow disc + bright core)
    const look = this.state === 'held' ? 0 : 2;
    const eyeR = Math.max(9, r * 0.34);
    for (const ex of [-r * 0.34 + look, r * 0.34 + look]) {
      ctx.fillStyle = 'rgba(87,230,196,0.28)';
      traceRoughCircle(ctx, ex, -r * 0.18, eyeR * 1.5, { salt: this.id });
      ctx.fill();
      ctx.fillStyle = 'rgba(87,230,196,0.72)';
      traceRoughCircle(ctx, ex, -r * 0.18, eyeR, { salt: this.id + 1 });
      ctx.fill();
      ctx.fillStyle = '#EFFFF8';
      traceRoughCircle(ctx, ex, -r * 0.18, eyeR * 0.45, { salt: this.id + 2 });
      ctx.fill();
      ctx.fillStyle = '#14142B';
      traceRoughCircle(ctx, ex, -r * 0.18, eyeR * 0.22, { salt: this.id + 3 });
      ctx.fill();
    }
    ctx.fillStyle = '#14142B';
    traceRoughEllipse(ctx, look, r * 0.22, r * 0.2, r * 0.26, { salt: this.id });
    ctx.fill();
    if (this.hitFlash > 0) {
      ctx.globalAlpha = this.hitFlash * 4;
      ctx.fillStyle = '#FFFFFF';
      traceRoughCircle(ctx, 0, 0, r, { salt: this.id });
      ctx.fill();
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
      watercolor(ctx, (s) => traceRoughCircle(ctx, 0, by, br, { salt: s + this.id }), counter.glow, { cx: 0, cy: by, r: br * 1.2, salt: this.id });
      inkStroke(ctx, (s) => traceRoughCircle(ctx, 0, by, br, { salt: s + this.id }), '#000000', 2.5, { salt: this.id });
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
