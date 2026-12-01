// world/market.js — the night-market arena: skyline silhouettes, stall
// awnings, ground planks and the chef's stall. Drawn fresh every frame
// from paths; the layout shifts a little each night.

import { PALETTE, withAlpha, shade } from '../engine/palette.js';

export class Market {
  constructor(rng) {
    this.buildings = [];
    let x = -20;
    while (x < 1060) {
      const w = rng.range(60, 130);
      const h = rng.range(70, 170);
      this.buildings.push({ x, w, h, roof: rng.chance(0.5), lit: rng.chance(0.6) });
      x += w + rng.range(4, 18);
    }
    this.stalls = [];
    for (let i = 0; i < 6; i++) {
      this.stalls.push({ x: 60 + i * 168 + rng.range(-14, 14), w: rng.range(96, 128), red: i % 2 === 0 });
    }
  }

  drawSky(ctx, W, H, fever, time) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    if (fever) {
      g.addColorStop(0, '#3A1B2E');
      g.addColorStop(0.55, '#5A2436');
      g.addColorStop(1, '#2A2A55');
    } else {
      g.addColorStop(0, '#12122A');
      g.addColorStop(0.5, '#1B1B3A');
      g.addColorStop(1, '#2A2A55');
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // moon
    ctx.fillStyle = '#FFF3E0';
    ctx.beginPath();
    ctx.arc(892, 74, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = withAlpha('#FFD166', 0.16);
    ctx.beginPath();
    ctx.arc(892, 74, 52, 0, Math.PI * 2);
    ctx.fill();
    // stars
    ctx.fillStyle = 'rgba(255,243,224,0.8)';
    for (let i = 0; i < 42; i++) {
      const sx = (i * 137.5) % W;
      const sy = (i * 53.7) % 150;
      const tw = 0.5 + 0.5 * Math.sin(time * 1.7 + i * 1.3);
      ctx.globalAlpha = 0.25 + tw * 0.55;
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
  }

  drawSkyline(ctx, H) {
    const base = 252;
    ctx.fillStyle = '#23234A';
    for (const b of this.buildings) {
      ctx.fillRect(b.x, base - b.h, b.w, b.h);
      if (b.roof) {
        ctx.beginPath();
        ctx.moveTo(b.x - 6, base - b.h);
        ctx.lineTo(b.x + b.w / 2, base - b.h - 20);
        ctx.lineTo(b.x + b.w + 6, base - b.h);
        ctx.closePath();
        ctx.fill();
      }
      if (b.lit) {
        ctx.fillStyle = 'rgba(255,209,102,0.75)';
        for (let wy = base - b.h + 14; wy < base - 14; wy += 22) {
          for (let wx = b.x + 10; wx < b.x + b.w - 10; wx += 18) {
            if (((wx * 7 + wy * 13) % 5) < 2) ctx.fillRect(wx, wy, 7, 9);
          }
        }
        ctx.fillStyle = '#23234A';
      }
    }
  }

  drawStalls(ctx) {
    const groundY = 252;
    for (const s of this.stalls) {
      // counter
      ctx.fillStyle = PALETTE.woodDark;
      ctx.fillRect(s.x, groundY - 26, s.w, 26);
      ctx.fillStyle = PALETTE.wood;
      ctx.fillRect(s.x - 3, groundY - 32, s.w + 6, 8);
      // poles
      ctx.fillStyle = '#2E1D14';
      ctx.fillRect(s.x + 4, groundY - 78, 5, 52);
      ctx.fillRect(s.x + s.w - 9, groundY - 78, 5, 52);
      // awning stripes
      const col = s.red ? PALETTE.awningRed : PALETTE.awningTeal;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(s.x - 8, groundY - 74);
      ctx.lineTo(s.x + s.w + 8, groundY - 74);
      ctx.lineTo(s.x + s.w - 2, groundY - 58);
      ctx.lineTo(s.x + 2, groundY - 58);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,243,224,0.35)';
      for (let i = 0; i < 4; i++) {
        const sx = s.x + 6 + i * (s.w / 4);
        ctx.beginPath();
        ctx.moveTo(sx, groundY - 74);
        ctx.lineTo(sx + s.w / 8, groundY - 74);
        ctx.lineTo(sx + s.w / 8 - 3, groundY - 58);
        ctx.lineTo(sx - 3, groundY - 58);
        ctx.closePath();
        ctx.fill();
      }
      // goods on counter
      ctx.fillStyle = PALETTE.brothLight;
      ctx.beginPath();
      ctx.arc(s.x + s.w * 0.3, groundY - 36, 6, 0, Math.PI * 2);
      ctx.arc(s.x + s.w * 0.55, groundY - 36, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.lantern;
      ctx.beginPath();
      ctx.arc(s.x + s.w * 0.75, groundY - 37, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawGround(ctx, W, H) {
    const top = 252;
    const g = ctx.createLinearGradient(0, top, 0, H);
    g.addColorStop(0, '#3A2A3E');
    g.addColorStop(1, '#241A2E');
    ctx.fillStyle = g;
    ctx.fillRect(0, top, W, H - top);
    // plank lines
    ctx.strokeStyle = 'rgba(20,20,43,0.5)';
    ctx.lineWidth = 2;
    for (let y = top + 34; y < H; y += 34) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
    for (let x = 20; x < W; x += 86) {
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.lineTo(x - 14, H);
      ctx.stroke();
    }
    // warm light pools under stalls
    ctx.fillStyle = 'rgba(255,158,74,0.07)';
    for (const s of this.stalls) {
      ctx.beginPath();
      ctx.ellipse(s.x + s.w / 2, top + 40, s.w * 0.7, 26, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawChefStall(ctx, x, y) {
    // the chef's own stall behind the arena centre-bottom
    ctx.save();
    ctx.fillStyle = PALETTE.woodDark;
    ctx.fillRect(x - 74, y + 26, 148, 30);
    ctx.fillStyle = PALETTE.wood;
    ctx.fillRect(x - 80, y + 20, 160, 9);
    // big broth pot
    ctx.fillStyle = '#3E281C';
    ctx.beginPath();
    ctx.ellipse(x, y + 22, 34, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.broth;
    ctx.beginPath();
    ctx.ellipse(x, y + 19, 30, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.brothLight;
    ctx.beginPath();
    ctx.ellipse(x - 6, y + 17, 12, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    // sign above the pot
    ctx.fillStyle = '#2A1B12';
    ctx.fillRect(x - 52, y - 22, 104, 20);
    ctx.strokeStyle = PALETTE.lantern;
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 52, y - 22, 104, 20);
    ctx.fillStyle = PALETTE.lanternHot;
    ctx.font = '700 13px SlurpSans, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('MIDNIGHT SLURP', x, y - 7);
    ctx.restore();
  }
}
