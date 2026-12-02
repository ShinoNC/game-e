// core/noodles.js — the living noodle lasso. A Verlet rope of segments
// thrown from the chef's hand: it snags the first spirit it touches, whips
// the held spirit through the crowd, slings it as a pinball, or reels a
// heavy spirit in. This is the whole game in one class.

import { clamp, dist } from '../engine/rng.js';
import { TUNING } from '../engine/tuning.js';
import { ARENA } from './player.js';
import { traceRoughCircle, inkStroke, roughLine, wob } from '../engine/ink.js';

export class NoodleLasso {
  constructor(def) {
    this.def = def;
    this.mode = 'idle'; // idle | flying | held | whipping | returning
    this.points = [];
    this.prev = [];
    this.held = []; // spirits caught on the rope (1, or 2 for ramen)
    this.tipX = 0;
    this.tipY = 0;
    this.tipVX = 0;
    this.tipVY = 0;
    this.flyT = 0;
    this.whipT = 0;
    this.whipAngle = 0;
    this.whipDir = 1;
    this.charge = 0;
    // TENSION: while a spirit rides the rope the strand strains —
    // tension climbs toward 1 (snap). Slinging inside the AGED window
    // [agedWindow, 1] fires a piercing ×2 shot; past 1 the spirit
    // tears free and bites. Early slings are safe, greedy ones pay.
    this.tension = 0;
    this.throwCatches = 0; // catches made by the current throw (MULTI-SNAG)
    this.whipHits = 0; // free spirits struck by the current swing (PILE-DRIVER)
    this.pileDriverFired = false;
    this.resetRope(0, 0);
  }

  setDef(def) { this.def = def; }

  resetRope(x, y) {
    const n = this.def.segments;
    this.points = [];
    this.prev = [];
    for (let i = 0; i <= n; i++) {
      this.points.push({ x: x + i * 4, y: y + i * 2 });
      this.prev.push({ x: x + i * 4, y: y + i * 2 });
    }
  }

  get busy() { return this.mode !== 'idle'; }
  get holding() { return this.held.length > 0; }

  throwAt(handX, handY, tx, ty, mods) {
    if (this.mode !== 'idle') return false;
    const d = dist(handX, handY, tx, ty) || 1;
    const reach = this.def.reach * mods.reach;
    const scale = Math.min(1, reach / d);
    const gx = handX + (tx - handX) * scale;
    const gy = handY + (ty - handY) * scale;
    this.resetRope(handX, handY);
    this.tipX = handX;
    this.tipY = handY;
    // velocity aims at the clamped goal, so a long throw flies at full
    // throwSpeed instead of slowing with target distance
    const gd = dist(handX, handY, gx, gy) || 1;
    this.tipVX = ((gx - handX) / gd) * this.def.throwSpeed;
    this.tipVY = ((gy - handY) / gd) * this.def.throwSpeed;
    this.goalX = gx;
    this.goalY = gy;
    this.flyT = 0;
    this.tension = 0;
    this.throwCatches = 0;
    this.mode = 'flying';
    return true;
  }

  startWhip(chefX, chefY) {
    if (!this.holding || this.mode === 'whipping') return false;
    this.whipHits = 0;
    this.pileDriverFired = false;
    this.mode = 'whipping';
    this.whipT = this.def.whipTime || 0.38;
    const h = this.held[0];
    this.whipAngle = Math.atan2(h.y - chefY, h.x - chefX);
    this.whipDir = h.x >= chefX ? 1 : -1;
    return true;
  }

  // True while the strain sits inside the AGED window — the greedy
  // sling zone: ×2 damage, ×2 score, piercing (no bounce off bodies).
  get agedReady() { return this.holding && this.tension >= TUNING.agedWindow && this.tension <= 1; }

  sling(chefX, chefY, tx, ty, mods) {
    if (!this.holding) return [];
    const d = dist(chefX, chefY, tx, ty) || 1;
    const aged = this.agedReady;
    const speed = 780 * mods.slingSpeed * (aged ? 1.25 : 1);
    const out = [];
    for (const s of this.held) {
      s.state = 'slung';
      s.vx = ((tx - chefX) / d) * speed;
      s.vy = ((ty - chefY) / d) * speed;
      s.slungT = 1.1;
      s.spin = 14;
      s.agedShot = aged;
      s.pinballHits = 0;
      out.push(s);
    }
    this.held = [];
    this.tension = 0;
    this.mode = 'returning';
    return out;
  }

  release() {
    for (const s of this.held) { s.state = 'free'; s.heldBy = null; }
    this.held = [];
    this.tension = 0;
    this.mode = 'returning';
  }

  update(dt, handX, handY, chefX, chefY, spirits, mods, events) {
    const def = this.def;
    // medal unlocks ride on a base noodle's counter slot (countsAs)
    const effId = def.countsAs || def.id;
    // a held spirit KO'd by the whip itself drops off the rope at once
    if (this.held.some((s) => s.hp <= 0)) {
      this.held = this.held.filter((s) => s.hp > 0);
      if (!this.held.length && this.mode === 'held') this.mode = 'returning';
    }
    // TENSION climbs while anything rides the rope (held or whipping).
    // Past 1 the strand snaps: every held spirit tears free and the
    // first one bites (onTensionBreak — main.js turns it into damage
    // and a combo reset). The rope only strains while it holds.
    if (this.holding && (this.mode === 'held' || this.mode === 'whipping')) {
      this.tension += dt * TUNING.tensionRate;
      if (this.tension > 1) {
        const freed = [...this.held];
        for (const s of freed) { s.state = 'free'; s.heldBy = null; s.heldT = 0; }
        this.held = [];
        this.tension = 0;
        this.mode = 'returning';
        if (freed[0]) events.onTensionBreak?.(freed[0]);
      }
    } else if (!this.holding) {
      this.tension = 0;
    }
    // RAMEN's double grip: while one spirit rides the rope, the tip can
    // snag a second one it sweeps through (held or whipping). The
    // counter rule still applies — a spirit weak to another noodle is
    // never caught, it just takes the whip like any free spirit.
    const trySecondCatch = () => {
      if (def.special !== 'double' || this.held.length >= 2) return;
      for (const s of spirits) {
        if (s.state !== 'free' || s.hp <= 0) continue;
        if (s.def.weakTo && s.def.weakTo !== effId) continue;
        const catchR = def.catchRadius * mods.catchRadius * (s.def.fast && effId !== 'somen' ? 0.5 : 1);
        if (dist(this.tipX, this.tipY, s.x, s.y) < catchR + s.radius * 0.6) {
          s.state = 'held';
          s.heldBy = this;
          s.heldT = 0;
          this.held.push(s);
          events.onSnag?.(s);
          if (s.perfectT > 0) { s.perfectCaught = true; events.onPerfectCatch?.(s); }
          break;
        }
      }
    };
    // --- tip motion by mode
    if (this.mode === 'flying') {
      this.flyT += dt;
      this.tipX += this.tipVX * dt;
      this.tipY += this.tipVY * dt;
      const reached = dist(this.tipX, this.tipY, this.goalX, this.goalY) < 26 || this.flyT > 0.42;
      // snag check: first free spirit near the tip. Fast spirits are hard
      // to catch without SOMEN: every other noodle's catch circle shrinks.
      const maxHeld = def.special === 'double' ? 2 : 1;
      for (const s of spirits) {
        if (s.state !== 'free' || s.hp <= 0) continue;
        const catchR = def.catchRadius * mods.catchRadius * (s.def.fast && effId !== 'somen' ? 0.5 : 1);
        if (dist(this.tipX, this.tipY, s.x, s.y) < catchR + s.radius * 0.6) {
          // counter rule: a wrong noodle cannot catch at all — the spirit
          // slips off the rope and the tip flies on (feedback via event).
          // The tip crosses the catch circle over several frames, so the
          // slip feedback is rate-limited per spirit: one flash per pass.
          if (s.def.weakTo && s.def.weakTo !== effId) {
            if (!(s.wrongCatchT > 0)) {
              s.wrongCatchT = 0.5;
              events.onWrongCatch?.(s);
            }
            continue;
          }
          s.state = 'held';
          s.heldBy = this;
          s.heldT = 0;
          this.held.push(s);
          this.throwCatches += 1;
          events.onSnag?.(s);
          if (s.perfectT > 0) { s.perfectCaught = true; events.onPerfectCatch?.(s); }
          // MULTI-SNAG: one throw, two catches — RAMEN's party trick
          if (this.throwCatches === 2) events.onMultiSnag?.(s);
          if (this.held.length >= maxHeld) break;
        }
      }
      if (this.holding) this.mode = 'held';
      else if (reached) this.mode = 'returning';
    } else if (this.mode === 'returning') {
      const d = dist(this.tipX, this.tipY, handX, handY);
      if (d < 22) { this.mode = 'idle'; this.resetRope(handX, handY); }
      else {
        const sp = 1500;
        this.tipX += ((handX - this.tipX) / d) * sp * dt;
        this.tipY += ((handY - this.tipY) / d) * sp * dt;
      }
    } else if (this.mode === 'held') {
      const h = this.held[0];
      if (h) { this.tipX = h.x; this.tipY = h.y; trySecondCatch(); }
      else this.mode = 'returning';
    } else if (this.mode === 'whipping') {
      this.whipT -= dt;
      this.whipAngle += this.whipDir * 19 * dt;
      const r = 128;
      // the orbit stays inside the arena — a whipped spirit must never
      // sink behind the SUPPLIES bar at the bottom of the screen
      this.tipX = clamp(chefX + Math.cos(this.whipAngle) * r, ARENA.left + 18, ARENA.right - 18);
      this.tipY = clamp(chefY + Math.sin(this.whipAngle) * r, ARENA.top + 18, ARENA.bottom - 18);
      // sweep-catch before the strikes: a spirit the tip runs through is
      // gripped (RAMEN) instead of struck this frame
      trySecondCatch();
      for (const s of this.held) {
        s.x = this.tipX; s.y = this.tipY;
        s.vx = Math.cos(this.whipAngle + Math.PI / 2) * this.whipDir * 700;
        s.vy = Math.sin(this.whipAngle + Math.PI / 2) * this.whipDir * 700;
      }
      // whip strikes every free spirit the held one sweeps through
      for (const s of spirits) {
        if (s.state !== 'free' || s.hp <= 0 || s.whipHitT > 0) continue;
        if (dist(this.tipX, this.tipY, s.x, s.y) < s.radius + (def.whipRadius || 34)) {
          s.whipHitT = 0.35;
          this.whipHits += 1;
          events.onWhipHit?.(s, this.held[0]);
          // PILE-DRIVER: one swing ploughing through 3+ spirits
          if (this.whipHits >= 3 && !this.pileDriverFired) {
            this.pileDriverFired = true;
            events.onPileDriver?.(this.held[0]);
          }
        }
      }
      if (this.whipT <= 0) this.mode = this.holding ? 'held' : 'returning';
    }

    // held spirits ride the tip (second ramen catch trails behind)
    // Slippery spirits slide off any noodle except RAMEN's curls after a
    // short grip — whip or sling them fast, or switch to RAMEN.
    this.held.forEach((s, i) => {
      if (this.mode !== 'whipping') {
        s.x = clamp(this.tipX - i * 30, ARENA.left + s.radius, ARENA.right - s.radius);
        s.y = clamp(this.tipY + i * 18, ARENA.top + s.radius, ARENA.bottom - s.radius);
      }
      s.vx = 0; s.vy = 0;
      s.heldT = (s.heldT || 0) + dt;
    });
    if (def.id !== 'ramen' && this.mode !== 'whipping') {
      for (let i = this.held.length - 1; i >= 0; i--) {
        const s = this.held[i];
        if (s.def.slippery && s.heldT > 0.7) {
          s.state = 'free';
          s.heldBy = null;
          s.heldT = 0;
          this.held.splice(i, 1);
          events.onSlip?.(s);
        }
      }
      if (!this.held.length && this.mode === 'held') this.mode = 'returning';
    }

    // --- verlet rope follow
    const pts = this.points;
    const n = pts.length - 1;
    const segLen = 16;
    pts[0].x = handX; pts[0].y = handY;
    pts[n].x = this.tipX; pts[n].y = this.tipY;
    for (let i = 1; i < n; i++) {
      const p = pts[i], pr = this.prev[i];
      const vx = (p.x - pr.x) * 0.92;
      const vy = (p.y - pr.y) * 0.92;
      pr.x = p.x; pr.y = p.y;
      p.x += vx;
      p.y += vy + 240 * dt * dt * 60;
    }
    for (let iter = 0; iter < 3; iter++) {
      for (let i = 0; i < n; i++) {
        const a = pts[i], b = pts[i + 1];
        const dx = b.x - a.x, dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 0.001;
        const diff = (d - segLen) / d;
        if (i === 0) { b.x -= dx * diff; b.y -= dy * diff; }
        else if (i === n - 1) { a.x += dx * diff; a.y += dy * diff; }
        else { a.x += dx * diff * 0.5; a.y += dy * diff * 0.5; b.x -= dx * diff * 0.5; b.y -= dy * diff * 0.5; }
      }
      pts[0].x = handX; pts[0].y = handY;
      pts[n].x = this.tipX; pts[n].y = this.tipY;
    }
  }

  draw(ctx, fever, time) {
    if (this.mode === 'idle') {
      // coiled noodle in hand — a wobbly inked loop
      inkStroke(ctx, (s) => traceRoughCircle(ctx, this.points[0].x + 6, this.points[0].y + 4, 7, { salt: s }), this.def.color, 4, { salt: 91 });
      return;
    }
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // hand-inked rope: every verlet point is nudged by the noise field
    // so the strand wobbles like a drawn line, and the body is stroked
    // twice (soft pass under firm pass) like a hand going over it
    // the strand shudders harder as tension climbs — a rope about to
    // snap reads at a glance, before the gauge is even checked
    const strain = this.holding ? this.tension : 0;
    const jpts = this.points.map((p, i) => {
      if (i === 0 || i === this.points.length - 1) return p;
      const [wx, wy] = wob(p.x, p.y, 1.6 + strain * 4.5, 92 + i);
      return { x: wx, y: wy };
    });
    const trace = (pts) => {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        const p = pts[i], q = pts[i - 1];
        ctx.quadraticCurveTo(q.x, q.y, (q.x + p.x) / 2, (q.y + p.y) / 2);
      }
      ctx.stroke();
    };
    // two-layer glow: a wide amber halo under a bright jade core, so the
    // living noodle reads as a lit strand across the whole market
    ctx.strokeStyle = fever ? 'rgba(255,90,60,0.5)' : 'rgba(255,179,71,0.30)';
    ctx.lineWidth = this.def.thickness + 11;
    trace(jpts);
    ctx.strokeStyle = fever ? 'rgba(255,90,60,0.55)' : 'rgba(255,209,102,0.38)';
    ctx.lineWidth = this.def.thickness + 6;
    trace(jpts);
    // noodle body in the noodle's own colour — soft pass, then firm
    ctx.strokeStyle = this.def.color;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = this.def.thickness * 1.4;
    trace(jpts);
    ctx.globalAlpha = 1;
    ctx.lineWidth = this.def.thickness;
    trace(jpts);
    // bright jade core line down the middle
    ctx.strokeStyle = fever ? '#FFD166' : this.def.glow;
    ctx.lineWidth = Math.max(2, this.def.thickness * 0.45);
    trace(jpts);
    // tip knot + sparkle star
    ctx.fillStyle = this.def.glow;
    traceRoughCircle(ctx, this.tipX, this.tipY, this.def.thickness * 0.9, { salt: 93 });
    ctx.fill();
    const spark = 0.7 + 0.3 * Math.sin(time * 9);
    const sr = (this.def.thickness + 7) * spark;
    roughLine(ctx, this.tipX - sr, this.tipY, this.tipX + sr, this.tipY, { color: 'rgba(255,243,224,0.9)', width: 2, salt: 94 });
    roughLine(ctx, this.tipX, this.tipY - sr, this.tipX, this.tipY + sr, { color: 'rgba(255,243,224,0.9)', width: 2, salt: 95 });
    // TENSION gauge: an arc around the held spirit — jade while safe,
    // amber inside the AGED window, vermillion flashing near the snap.
    // The window's start tick is marked so the gamble is readable.
    if (this.holding && this.held[0]) {
      const h = this.held[0];
      const gr = h.radius + 14;
      const frac = Math.min(1, this.tension);
      const aged = this.agedReady;
      const col = aged ? '#FFD166' : frac > 0.85 ? '#FF5A3C' : '#57E6C4';
      ctx.globalAlpha = frac > 0.85 && !aged ? 0.55 + 0.45 * Math.sin(time * 16) : 0.95;
      ctx.strokeStyle = 'rgba(8,6,18,0.8)';
      ctx.lineWidth = 7;
      ctx.beginPath(); ctx.arc(h.x, h.y, gr, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = col;
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(h.x, h.y, gr, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
      ctx.stroke();
      // aged-window tick
      const ta = -Math.PI / 2 + TUNING.agedWindow * Math.PI * 2;
      ctx.strokeStyle = '#FFF3E0';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(h.x + Math.cos(ta) * (gr - 6), h.y + Math.sin(ta) * (gr - 6));
      ctx.lineTo(h.x + Math.cos(ta) * (gr + 6), h.y + Math.sin(ta) * (gr + 6));
      ctx.stroke();
      if (aged) {
        ctx.fillStyle = '#FFD166';
        ctx.font = '700 15px SlurpSans, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('AGED!', h.x, h.y - gr - 8);
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }
}
