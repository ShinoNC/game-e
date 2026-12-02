// world/market.js — the night-market arena: skyline silhouettes, stall
// awnings, ground planks and the chef's stall. Drawn fresh every frame
// from paths; the layout shifts a little each night.

import { PALETTE, withAlpha, shade } from '../engine/palette.js';

export class Market {
  constructor(rng) {
    // three skyline layers for depth: far silhouettes sit higher and
    // fainter, the near layer is almost black against the stalls
    this.skylineLayers = [];
    for (let layer = 0; layer < 3; layer++) {
      const buildings = [];
      let x = -20 - layer * 30;
      while (x < 1100) {
        const w = rng.range(60, 130) * (1 - layer * 0.12);
        const h = rng.range(70, 170) * (1 + layer * 0.18);
        buildings.push({ x, w, h, roof: rng.chance(0.5), lit: layer === 2 && rng.chance(0.6) });
        x += w + rng.range(4, 18);
      }
      this.skylineLayers.push(buildings);
    }
    this.buildings = this.skylineLayers[2];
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
      g.addColorStop(0, PALETTE.skyTop);
      g.addColorStop(0.55, '#0A0D26');
      g.addColorStop(1, PALETTE.skyBot);
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // three god rays slanting through the market haze
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const [rx, rw, ra] of [[300, 90, 0.05], [560, 130, 0.04], [820, 80, 0.05]]) {
      ctx.fillStyle = `rgba(255,179,71,${ra})`;
      ctx.beginPath();
      ctx.moveTo(rx, 0);
      ctx.lineTo(rx + rw, 0);
      ctx.lineTo(rx + rw + 190, 300);
      ctx.lineTo(rx + 190, 300);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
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
    // far → near: pale indigo, deep indigo, near-black
    const layerColors = ['#151530', '#101026', '#0A0A1C'];
    const layerBases = [236, 244, 252];
    this.skylineLayers.forEach((buildings, layer) => {
      const lb = layerBases[layer];
      ctx.fillStyle = layerColors[layer];
      for (const b of buildings) {
        ctx.fillRect(b.x, lb - b.h, b.w, b.h);
        if (b.roof) {
          ctx.beginPath();
          ctx.moveTo(b.x - 6, lb - b.h);
          ctx.lineTo(b.x + b.w / 2, lb - b.h - 20);
          ctx.lineTo(b.x + b.w + 6, lb - b.h);
          ctx.closePath();
          ctx.fill();
        }
        if (b.lit) {
          ctx.fillStyle = 'rgba(255,209,102,0.75)';
          for (let wy = lb - b.h + 14; wy < lb - 14; wy += 22) {
            for (let wx = b.x + 10; wx < b.x + b.w - 10; wx += 18) {
              if (((wx * 7 + wy * 13) % 5) < 2) ctx.fillRect(wx, wy, 7, 9);
            }
          }
          ctx.fillStyle = layerColors[layer];
        }
      }
    });
    // fog band along the horizon, softening the skyline bases
    const fog = ctx.createLinearGradient(0, 214, 0, 262);
    fog.addColorStop(0, 'rgba(24,26,56,0)');
    fog.addColorStop(0.6, 'rgba(24,26,56,0.42)');
    fog.addColorStop(1, 'rgba(24,26,56,0)');
    ctx.fillStyle = fog;
    ctx.fillRect(0, 214, 1024, 48);
  }

  drawStalls(ctx) {
    const groundY = 252;
    this.stalls.forEach((s, si) => {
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
      // the chef's own stall (index 4, right of the callout's sky band)
      // carries the painted sign board — the brand lives in the world,
      // lit by two small spot lamps
      if (si === 4) {
        const bx = s.x + s.w / 2, by = groundY - 56;
        const spot = ctx.createRadialGradient(bx, by + 11, 4, bx, by + 11, 96);
        spot.addColorStop(0, 'rgba(255,179,71,0.30)');
        spot.addColorStop(1, 'rgba(255,179,71,0)');
        ctx.fillStyle = spot;
        ctx.beginPath(); ctx.arc(bx, by + 11, 96, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#2A1B12';
        ctx.fillRect(bx - 78, by, 156, 22);
        ctx.strokeStyle = PALETTE.lantern;
        ctx.lineWidth = 2;
        ctx.strokeRect(bx - 78, by, 156, 22);
        ctx.fillStyle = PALETTE.lanternHot;
        ctx.beginPath();
        ctx.arc(bx - 66, by - 4, 3.5, 0, Math.PI * 2);
        ctx.arc(bx + 66, by - 4, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = '700 14px Baloo2, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = PALETTE.cream;
        ctx.fillText('MIDNIGHT SLURP', bx, by + 16);
      }
    });
  }

  drawGround(ctx, W, H) {
    const top = 252;
    // darker toward the back (top of the band), warming toward the
    // viewer — the depth gradient the light pools sit on
    const g = ctx.createLinearGradient(0, top, 0, H);
    g.addColorStop(0, '#241A2E');
    g.addColorStop(0.45, '#32243A');
    g.addColorStop(1, '#3A2A3E');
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
  }

  // Warm light pools where the lantern light actually lands: one soft
  // ellipse under every lantern (near string stronger), a pool under
  // the soup cauldron and one under the chef, each with a short wet
  // reflection streak running toward the viewer.
  drawLightPools(ctx, lanternPositions, chefX, chefY) {
    const pool = (x, y, rx, ry, alpha) => {
      const g = ctx.createRadialGradient(x, y, 2, x, y, rx);
      g.addColorStop(0, `rgba(255,158,74,${alpha})`);
      g.addColorStop(1, 'rgba(255,158,74,0)');
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1, ry / rx);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      // wet reflection: a thin bright streak below the pool centre
      const rg = ctx.createLinearGradient(0, y, 0, y + ry * 3.2);
      rg.addColorStop(0, `rgba(255,179,71,${alpha * 0.55})`);
      rg.addColorStop(1, 'rgba(255,179,71,0)');
      ctx.fillStyle = rg;
      ctx.fillRect(x - rx * 0.16, y, rx * 0.32, ry * 3.2);
    };
    for (const lp of lanternPositions) {
      const near = lp.layer === 1;
      pool(lp.x, 300 + (lp.y - 90) * 0.35, near ? 78 : 52, near ? 20 : 14,
        (near ? 0.18 : 0.10) * lp.flicker);
    }
    pool(800, 462, 86, 22, 0.20); // soup cauldron
    pool(110, 472, 70, 18, 0.16); // lantern brazier
    if (chefX !== undefined) pool(chefX, chefY + 34, 64, 16, 0.16); // the chef
  }

  // Focal props: the SOUP CAULDRON (centre-right) and the LANTERN BRAZIER
  // (left) that lights the arena. Steam and flame animate with `time`.
  drawProps(ctx, time) {
    // --- soup cauldron at (800, 415)
    const cx = 800, cy = 415;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath();
    ctx.moveTo(cx - 44, cy + 40); ctx.lineTo(cx + 44, cy + 40);
    ctx.lineTo(cx + 44 + 90, cy + 40 + 22); ctx.lineTo(cx - 44 + 90, cy + 40 + 22);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2E1D14';
    ctx.fillRect(cx - 40, cy + 26, 10, 18);
    ctx.fillRect(cx + 30, cy + 26, 10, 18);
    ctx.fillStyle = '#3E281C';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 8, 52, 34, 0, 0, Math.PI);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#000000'; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = PALETTE.broth;
    ctx.beginPath();
    ctx.ellipse(cx, cy - 6, 50, 13, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = PALETTE.brothLight;
    ctx.beginPath();
    ctx.ellipse(cx - 12, cy - 8, 20, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // steam wisps
    ctx.strokeStyle = 'rgba(255,243,224,0.5)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const sx = cx - 24 + i * 24;
      const sway = Math.sin(time * 1.6 + i * 1.9) * 6;
      ctx.beginPath();
      ctx.moveTo(sx, cy - 16);
      ctx.quadraticCurveTo(sx + sway, cy - 40, sx - sway, cy - 62);
      ctx.stroke();
    }
    // --- lantern brazier at (110, 430)
    const bx = 110, by = 430;
    const glow = ctx.createRadialGradient(bx, by - 10, 6, bx, by - 10, 130);
    glow.addColorStop(0, 'rgba(255,179,71,0.4)');
    glow.addColorStop(1, 'rgba(255,179,71,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(bx - 130, by - 140, 260, 260);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath();
    ctx.moveTo(bx - 26, by + 34); ctx.lineTo(bx + 26, by + 34);
    ctx.lineTo(bx + 26 + 70, by + 34 + 18); ctx.lineTo(bx - 26 + 70, by + 34 + 18);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2E1D14';
    ctx.fillRect(bx - 4, by, 8, 36);
    ctx.fillStyle = '#3E281C';
    ctx.beginPath();
    ctx.ellipse(bx, by, 30, 12, 0, 0, Math.PI);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#000000'; ctx.lineWidth = 4; ctx.stroke();
    // flame
    const fl = Math.sin(time * 11) * 3;
    ctx.fillStyle = '#FF7A3C';
    ctx.beginPath();
    ctx.moveTo(bx - 13, by - 2);
    ctx.quadraticCurveTo(bx - 6 + fl, by - 30, bx + fl, by - 44);
    ctx.quadraticCurveTo(bx + 7 + fl, by - 28, bx + 13, by - 2);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = PALETTE.lanternHot;
    ctx.beginPath();
    ctx.moveTo(bx - 7, by - 2);
    ctx.quadraticCurveTo(bx + fl * 0.6, by - 20, bx + fl * 0.6, by - 28);
    ctx.quadraticCurveTo(bx + 6, by - 16, bx + 7, by - 2);
    ctx.closePath(); ctx.fill();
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
    // painted sign board above the pot — the stall's name, spot-lit
    const spot = ctx.createRadialGradient(x, y - 12, 4, x, y - 12, 84);
    spot.addColorStop(0, 'rgba(255,179,71,0.28)');
    spot.addColorStop(1, 'rgba(255,179,71,0)');
    ctx.fillStyle = spot;
    ctx.beginPath(); ctx.arc(x, y - 12, 84, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2A1B12';
    ctx.fillRect(x - 62, y - 22, 124, 20);
    ctx.strokeStyle = PALETTE.lantern;
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 62, y - 22, 124, 20);
    ctx.font = '700 12px Baloo2, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.cream;
    ctx.fillText('MIDNIGHT SLURP', x, y - 8);
    ctx.restore();
  }
}
