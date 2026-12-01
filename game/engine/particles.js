// engine/particles.js — pooled particle field: broth droplets, steam puffs,
// spirit sparks, lantern embers and chain bursts. One array, no allocation
// in the hot loop; spawn helpers name the effect they make.

export class ParticleField {
  constructor(cap = 900) {
    this.parts = [];
    this.cap = cap;
  }

  spawn(x, y, vx, vy, life, size, color, kind = 'dot', grav = 0, drag = 0.98) {
    if (this.parts.length >= this.cap) this.parts.shift();
    this.parts.push({ x, y, vx, vy, life, maxLife: life, size, color, kind, grav, drag, rot: 0, vr: 0 });
  }

  burst(x, y, n, color, speed, life, size, rng, kind = 'dot', grav = 300) {
    for (let i = 0; i < n; i++) {
      const a = rng.next() * Math.PI * 2;
      const s = speed * (0.3 + rng.next() * 0.9);
      this.spawn(x, y, Math.cos(a) * s, Math.sin(a) * s - speed * 0.35, life * (0.5 + rng.next() * 0.8), size * (0.6 + rng.next() * 0.8), color, kind, grav);
    }
  }

  steam(x, y, n, rng) {
    for (let i = 0; i < n; i++) {
      this.spawn(x + rng.range(-8, 8), y, rng.range(-14, 14), rng.range(-70, -34), rng.range(0.7, 1.6), rng.range(7, 15), '#FFF3E0', 'steam', -40, 0.99);
    }
  }

  droplets(x, y, n, rng, color = '#E8A838') {
    for (let i = 0; i < n; i++) {
      const a = rng.next() * Math.PI * 2;
      const s = rng.range(60, 260);
      this.spawn(x, y, Math.cos(a) * s, Math.sin(a) * s - 120, rng.range(0.3, 0.8), rng.range(2, 4.5), color, 'drop', 520);
    }
  }

  sparks(x, y, n, rng, color = '#57E6C4') {
    for (let i = 0; i < n; i++) {
      const a = rng.next() * Math.PI * 2;
      const s = rng.range(90, 340);
      this.spawn(x, y, Math.cos(a) * s, Math.sin(a) * s, rng.range(0.2, 0.55), rng.range(1.6, 3.2), color, 'spark', 60, 0.94);
    }
  }

  embers(x, y, n, rng) {
    for (let i = 0; i < n; i++) {
      this.spawn(x + rng.range(-30, 30), y + rng.range(-6, 6), rng.range(-16, 16), rng.range(-46, -18), rng.range(1.2, 2.6), rng.range(1.4, 2.6), '#FFD166', 'ember', -24, 0.995);
    }
  }

  update(dt) {
    const ps = this.parts;
    for (let i = ps.length - 1; i >= 0; i--) {
      const p = ps[i];
      p.life -= dt;
      if (p.life <= 0) { ps.splice(i, 1); continue; }
      p.vy += p.grav * dt;
      p.vx *= Math.pow(p.drag, dt * 60);
      p.vy *= Math.pow(p.drag, dt * 60);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
    }
  }

  draw(ctx) {
    for (const p of this.parts) {
      const t = p.life / p.maxLife;
      ctx.globalAlpha = p.kind === 'steam' ? t * 0.30 : Math.min(1, t * 1.6);
      ctx.fillStyle = p.color;
      if (p.kind === 'steam') {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1.6 - t * 0.6), 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'spark') {
        ctx.fillRect(p.x - p.size, p.y - 1, p.size * 2, 2);
      } else if (p.kind === 'drop') {
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.size * 0.7, p.size * 1.25, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
}

export function spawnChainBurst(field, x, y, chain, rng) {
  const n = 10 + chain * 3;
  field.sparks(x, y, n, rng, chain >= 8 ? '#FFD166' : '#57E6C4');
  field.droplets(x, y, 6 + chain, rng);
  if (chain >= 5) field.embers(x, y, 8, rng);
}
