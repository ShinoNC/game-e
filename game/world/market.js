// world/market.js — the night-market arena: skyline silhouettes, stall
// awnings, ground planks and the chef's stall. Drawn fresh every frame
// from paths; the layout shifts a little each night.

import { PALETTE, withAlpha, shade } from '../engine/palette.js';
import { traceRoughEllipse, traceRoughCircle, traceRoughPoly, traceRoughRect, inkStroke, roughLine, watercolor, hatch } from '../engine/ink.js';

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
    // moon — a watercolor disc with a wobbly inked rim
    watercolor(ctx, (s) => traceRoughCircle(ctx, 892, 74, 30, { salt: s }), '#FFF3E0', { cx: 892, cy: 74, r: 34, salt: 111 });
    inkStroke(ctx, (s) => traceRoughCircle(ctx, 892, 74, 30, { salt: s }), 'rgba(20,20,43,0.35)', 2, { salt: 111 });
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
      buildings.forEach((b, bi) => {
        traceRoughRect(ctx, b.x, lb - b.h, b.w, b.h, { salt: 120 + layer * 31 + bi, amp: 1.6 });
        ctx.fill();
        if (b.roof) {
          traceRoughPoly(ctx, [[b.x - 6, lb - b.h], [b.x + b.w / 2, lb - b.h - 20], [b.x + b.w + 6, lb - b.h]], { closed: true, salt: 121 + layer * 31 + bi });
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
      });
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
      // counter — wood washed + hatched, inked edge
      const counter = (st) => traceRoughRect(ctx, s.x, groundY - 26, s.w, 26, { salt: st + si * 7 });
      watercolor(ctx, counter, PALETTE.woodDark, { cx: s.x + s.w / 2, cy: groundY - 13, r: s.w * 0.6, salt: 130 + si * 7 });
      hatch(ctx, counter, s.x, groundY - 26, s.w, 26, { color: 'rgba(0,0,0,0.22)', spacing: 5, salt: 130 + si });
      inkStroke(ctx, counter, '#000000', 2.5, { salt: 130 + si * 7 });
      ctx.fillStyle = PALETTE.wood;
      traceRoughRect(ctx, s.x - 3, groundY - 32, s.w + 6, 8, { salt: 131 + si * 7, amp: 0.8 });
      ctx.fill();
      // poles
      ctx.fillStyle = '#2E1D14';
      traceRoughRect(ctx, s.x + 4, groundY - 78, 5, 52, { salt: 132 + si, amp: 0.7 });
      ctx.fill();
      traceRoughRect(ctx, s.x + s.w - 9, groundY - 78, 5, 52, { salt: 133 + si, amp: 0.7 });
      ctx.fill();
      // awning stripes — watercolor canopy with inked hem
      const col = s.red ? PALETTE.awningRed : PALETTE.awningTeal;
      const awning = (st) => traceRoughPoly(ctx, [[s.x - 8, groundY - 74], [s.x + s.w + 8, groundY - 74], [s.x + s.w - 2, groundY - 58], [s.x + 2, groundY - 58]], { closed: true, salt: st + si * 7 });
      watercolor(ctx, awning, col, { cx: s.x + s.w / 2, cy: groundY - 66, r: s.w * 0.6, salt: 134 + si * 7 });
      inkStroke(ctx, awning, '#000000', 2.5, { salt: 134 + si * 7 });
      ctx.fillStyle = 'rgba(255,243,224,0.35)';
      for (let i = 0; i < 4; i++) {
        const sx = s.x + 6 + i * (s.w / 4);
        traceRoughPoly(ctx, [[sx, groundY - 74], [sx + s.w / 8, groundY - 74], [sx + s.w / 8 - 3, groundY - 58], [sx - 3, groundY - 58]], { closed: true, salt: 135 + si * 7 + i });
        ctx.fill();
      }
      // goods on counter
      ctx.fillStyle = PALETTE.brothLight;
      traceRoughCircle(ctx, s.x + s.w * 0.3, groundY - 36, 6, { salt: 136 + si });
      ctx.fill();
      traceRoughCircle(ctx, s.x + s.w * 0.55, groundY - 36, 5, { salt: 137 + si });
      ctx.fill();
      ctx.fillStyle = PALETTE.lantern;
      traceRoughCircle(ctx, s.x + s.w * 0.75, groundY - 37, 5, { salt: 138 + si });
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
        traceRoughRect(ctx, bx - 78, by, 156, 22, { salt: 140, amp: 0.8 });
        ctx.fill();
        inkStroke(ctx, (s) => traceRoughRect(ctx, bx - 78, by, 156, 22, { salt: s, amp: 0.8 }), PALETTE.lantern, 2, { salt: 140 });
        ctx.fillStyle = PALETTE.lanternHot;
        traceRoughCircle(ctx, bx - 66, by - 4, 3.5, { salt: 141 });
        ctx.fill();
        traceRoughCircle(ctx, bx + 66, by - 4, 3.5, { salt: 142 });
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
    // plank lines — hand-ruled, wobbling along their length
    let pi = 0;
    for (let y = top + 34; y < H; y += 34) {
      roughLine(ctx, 0, y, W, y, { color: 'rgba(20,20,43,0.5)', width: 2, amp: 1.8, salt: 150 + pi++, taper: false });
    }
    for (let x = 20; x < W; x += 86) {
      roughLine(ctx, x, top, x - 14, H, { color: 'rgba(20,20,43,0.5)', width: 2, amp: 1.8, salt: 170 + pi++, taper: false });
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
    traceRoughPoly(ctx, [[cx - 44, cy + 40], [cx + 44, cy + 40], [cx + 44 + 90, cy + 40 + 22], [cx - 44 + 90, cy + 40 + 22]], { closed: true, salt: 190 });
    ctx.fill();
    ctx.fillStyle = '#2E1D14';
    traceRoughRect(ctx, cx - 40, cy + 26, 10, 18, { salt: 191, amp: 0.7 });
    ctx.fill();
    traceRoughRect(ctx, cx + 30, cy + 26, 10, 18, { salt: 192, amp: 0.7 });
    ctx.fill();
    const potBody = (s) => { traceRoughEllipse(ctx, cx, cy + 8, 52, 34, { salt: s, a0: 0, a1: Math.PI }); ctx.closePath(); };
    watercolor(ctx, potBody, '#3E281C', { cx, cy: cy + 8, r: 56, salt: 193 });
    hatch(ctx, potBody, cx - 52, cy + 16, 104, 26, { color: 'rgba(0,0,0,0.3)', spacing: 5, salt: 193 });
    inkStroke(ctx, potBody, '#000000', 4, { salt: 193 });
    const potBroth = (s) => traceRoughEllipse(ctx, cx, cy - 6, 50, 13, { salt: s });
    watercolor(ctx, potBroth, PALETTE.broth, { cx, cy: cy - 6, r: 54, salt: 194 });
    inkStroke(ctx, potBroth, '#000000', 4, { salt: 194 });
    ctx.fillStyle = PALETTE.brothLight;
    traceRoughEllipse(ctx, cx - 12, cy - 8, 20, 5, { salt: 195 });
    ctx.fill();
    // steam wisps — hand-drawn curls
    for (let i = 0; i < 3; i++) {
      const sx = cx - 24 + i * 24;
      const sway = Math.sin(time * 1.6 + i * 1.9) * 6;
      roughLine(ctx, sx, cy - 16, sx + sway, cy - 40, { color: 'rgba(255,243,224,0.5)', width: 4, salt: 196 + i });
      roughLine(ctx, sx + sway, cy - 40, sx - sway, cy - 62, { color: 'rgba(255,243,224,0.5)', width: 3.4, salt: 199 + i });
    }
    // --- lantern brazier at (110, 430)
    const bx = 110, by = 430;
    const glow = ctx.createRadialGradient(bx, by - 10, 6, bx, by - 10, 130);
    glow.addColorStop(0, 'rgba(255,179,71,0.4)');
    glow.addColorStop(1, 'rgba(255,179,71,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(bx - 130, by - 140, 260, 260);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    traceRoughPoly(ctx, [[bx - 26, by + 34], [bx + 26, by + 34], [bx + 26 + 70, by + 34 + 18], [bx - 26 + 70, by + 34 + 18]], { closed: true, salt: 205 });
    ctx.fill();
    ctx.fillStyle = '#2E1D14';
    traceRoughRect(ctx, bx - 4, by, 8, 36, { salt: 206, amp: 0.7 });
    ctx.fill();
    const bowl = (s) => { traceRoughEllipse(ctx, bx, by, 30, 12, { salt: s, a0: 0, a1: Math.PI }); ctx.closePath(); };
    watercolor(ctx, bowl, '#3E281C', { cx: bx, cy: by, r: 33, salt: 207 });
    inkStroke(ctx, bowl, '#000000', 4, { salt: 207 });
    // flame — two nested watercolor tongues
    const fl = Math.sin(time * 11) * 3;
    watercolor(ctx, (s) => traceRoughPoly(ctx, [[bx - 13, by - 2], [bx - 6 + fl, by - 30], [bx + fl, by - 44], [bx + 7 + fl, by - 28], [bx + 13, by - 2]], { closed: true, salt: s }), '#FF7A3C', { cx: bx, cy: by - 22, r: 24, salt: 208 });
    watercolor(ctx, (s) => traceRoughPoly(ctx, [[bx - 7, by - 2], [bx + fl * 0.6, by - 20], [bx + fl * 0.6, by - 28], [bx + 6, by - 16], [bx + 7, by - 2]], { closed: true, salt: s }), PALETTE.lanternHot, { cx: bx, cy: by - 14, r: 15, salt: 209 });
  }

  drawChefStall(ctx, x, y) {
    // the chef's own stall behind the arena centre-bottom
    ctx.save();
    const stallBody = (s) => traceRoughRect(ctx, x - 74, y + 26, 148, 30, { salt: s });
    watercolor(ctx, stallBody, PALETTE.woodDark, { cx: x, cy: y + 41, r: 80, salt: 215 });
    hatch(ctx, stallBody, x - 74, y + 26, 148, 30, { color: 'rgba(0,0,0,0.22)', spacing: 5, salt: 215 });
    inkStroke(ctx, stallBody, '#000000', 2.5, { salt: 215 });
    ctx.fillStyle = PALETTE.wood;
    traceRoughRect(ctx, x - 80, y + 20, 160, 9, { salt: 216, amp: 0.8 });
    ctx.fill();
    // big broth pot
    const bigPot = (s) => traceRoughEllipse(ctx, x, y + 22, 34, 12, { salt: s });
    watercolor(ctx, bigPot, '#3E281C', { cx: x, cy: y + 22, r: 37, salt: 217 });
    inkStroke(ctx, bigPot, '#000000', 3, { salt: 217 });
    const bigBroth = (s) => traceRoughEllipse(ctx, x, y + 19, 30, 9, { salt: s });
    watercolor(ctx, bigBroth, PALETTE.broth, { cx: x, cy: y + 19, r: 33, salt: 218 });
    ctx.fillStyle = PALETTE.brothLight;
    traceRoughEllipse(ctx, x - 6, y + 17, 12, 4, { salt: 219 });
    ctx.fill();
    // painted sign board above the pot — the stall's name, spot-lit
    const spot = ctx.createRadialGradient(x, y - 12, 4, x, y - 12, 84);
    spot.addColorStop(0, 'rgba(255,179,71,0.28)');
    spot.addColorStop(1, 'rgba(255,179,71,0)');
    ctx.fillStyle = spot;
    ctx.beginPath(); ctx.arc(x, y - 12, 84, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2A1B12';
    traceRoughRect(ctx, x - 62, y - 22, 124, 20, { salt: 220, amp: 0.8 });
    ctx.fill();
    inkStroke(ctx, (s) => traceRoughRect(ctx, x - 62, y - 22, 124, 20, { salt: s, amp: 0.8 }), PALETTE.lantern, 2, { salt: 220 });
    ctx.font = '700 12px Baloo2, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.cream;
    ctx.fillText('MIDNIGHT SLURP', x, y - 8);
    ctx.restore();
  }
}
