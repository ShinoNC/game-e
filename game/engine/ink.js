// engine/ink.js — hand-drawn rendering toolkit.
//
// Every outline in the game is traced through here so the whole scene
// reads as ink on paper instead of clean vector shapes:
//   - jittered paths: outlines wobble by a deterministic value-noise
//     field (integer hash of position + salt + boil phase — no
//     Math.random anywhere, so seeded runs and staged shots replay
//     byte-for-byte);
//   - double ink: strokes are drawn twice, a soft wide pass under a
//     firm pass, slightly offset like a hand going over the line;
//   - tapered lines: free strokes thin toward their ends;
//   - watercolor fills: a radial wash, darker at the rim, with a few
//     translucent pigment blobs pooled inside;
//   - pencil hatching for shade instead of flat gradients;
//   - a cached paper-grain tile laid under the UI so text stays crisp.
//
// The boil phase advances ~8×/second in live play, so lines shimmer
// the way hand-drawn animation does; staged shots run at a fixed
// time, so the phase is constant there and frames stay identical.

let inkTime = 0;
export function setInkTime(t) { inkTime = t; }
function boil() { return Math.floor(inkTime * 8); }

// Integer hash → [0,1). Stable across engines and runs.
function hash2(x, y, s) {
  let h = (x * 374761393 + y * 668265263 + s * 974634239) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// Smooth value noise in [-1,1] over a coarse grid, so neighbouring
// points wobble together instead of zig-zagging per pixel.
export function inkNoise(x, y, salt = 0) {
  const gx = Math.floor(x / 14), gy = Math.floor(y / 14);
  const fx = x / 14 - gx, fy = y / 14 - gy;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const b = boil() * 131 + salt * 17;
  const v00 = hash2(gx, gy, b), v10 = hash2(gx + 1, gy, b);
  const v01 = hash2(gx, gy + 1, b), v11 = hash2(gx + 1, gy + 1, b);
  const v = (v00 * (1 - sx) + v10 * sx) * (1 - sy) + (v01 * (1 - sx) + v11 * sx) * sy;
  return v * 2 - 1;
}

// Offset a point by the noise field. amp is in logical pixels.
export function wob(x, y, amp = 1.4, salt = 0) {
  return [x + inkNoise(x, y, salt) * amp, y + inkNoise(y + 57, x - 31, salt + 7) * amp];
}

function subdivide(pts, step = 9) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x1, y1] = pts[i], [x2, y2] = pts[i + 1];
    const d = Math.hypot(x2 - x1, y2 - y1);
    const n = Math.max(1, Math.round(d / step));
    for (let k = 0; k < n; k++) out.push([x1 + (x2 - x1) * (k / n), y1 + (y2 - y1) * (k / n)]);
  }
  out.push(pts[pts.length - 1]);
  return out;
}

// Trace a jittered polyline as the current path (no stroke/fill yet).
export function traceRoughPoly(ctx, pts, { closed = false, amp = 1.4, salt = 0, step = 9 } = {}) {
  const src = closed ? [...pts, pts[0]] : pts;
  const dense = subdivide(src, step);
  ctx.beginPath();
  dense.forEach(([x, y], i) => {
    const [wx, wy] = wob(x, y, amp, salt);
    if (i === 0) ctx.moveTo(wx, wy); else ctx.lineTo(wx, wy);
  });
  if (closed) ctx.closePath();
}

// Trace a jittered ellipse (full or arc) as the current path.
export function traceRoughEllipse(ctx, cx, cy, rx, ry, { amp = 1.3, salt = 0, a0 = 0, a1 = Math.PI * 2, rot = 0 } = {}) {
  const span = a1 - a0;
  const n = Math.max(10, Math.round(Math.abs(span) / (Math.PI * 2) * 36));
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const a = a0 + span * (i / n);
    const rr = 1 + inkNoise(cx + Math.cos(a) * 23, cy + Math.sin(a) * 23, salt) * (amp / Math.max(rx, ry));
    let px = Math.cos(a) * rx * rr, py = Math.sin(a) * ry * rr;
    if (rot) { const c = Math.cos(rot), s = Math.sin(rot); [px, py] = [px * c - py * s, px * s + py * c]; }
    const [wx, wy] = wob(cx + px, cy + py, amp * 0.5, salt + 3);
    if (i === 0) ctx.moveTo(wx, wy); else ctx.lineTo(wx, wy);
  }
  if (Math.abs(span - Math.PI * 2) < 0.01) ctx.closePath();
}

export function traceRoughCircle(ctx, cx, cy, r, opts = {}) {
  traceRoughEllipse(ctx, cx, cy, r, r, opts);
}

// Trace a jittered rectangle (optionally with rounded corners).
export function traceRoughRect(ctx, x, y, w, h, { amp = 1.1, salt = 0, r = 0 } = {}) {
  if (!r) {
    traceRoughPoly(ctx, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], { closed: true, amp, salt, step: 11 });
    return;
  }
  const pts = [];
  const corners = [[x + w - r, y + r, -Math.PI / 2], [x + w - r, y + h - r, 0], [x + r, y + h - r, Math.PI / 2], [x + r, y + r, Math.PI]];
  for (const [ccx, ccy, start] of corners) {
    for (let i = 0; i <= 3; i++) {
      const a = start + (i / 3) * (Math.PI / 2);
      pts.push([ccx + Math.cos(a) * r, ccy + Math.sin(a) * r]);
    }
  }
  traceRoughPoly(ctx, pts, { closed: true, amp, salt, step: 8 });
}

// Stroke the current path like ink: a wide soft pass, then a firm pass
// nudged by the noise field. Caller traces the path first; this helper
// re-traces via the supplied trace callback so both passes wobble.
export function inkStroke(ctx, traceFn, color, width = 3, { alpha = 1, salt = 0 } = {}) {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.globalAlpha = alpha * 0.45;
  ctx.strokeStyle = color;
  ctx.lineWidth = width * 1.5;
  traceFn(salt + 11);
  ctx.stroke();
  ctx.globalAlpha = alpha;
  ctx.lineWidth = width;
  traceFn(salt);
  ctx.stroke();
  ctx.restore();
}

// A free hand line: subdivided, jittered, tapered at both ends, drawn
// as short segments so the width can breathe along its length.
export function roughLine(ctx, x1, y1, x2, y2, { color = '#14142B', width = 3, amp = 1.5, salt = 0, alpha = 1, taper = true } = {}) {
  const dense = subdivide([[x1, y1], [x2, y2]], 8);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = color;
  ctx.globalAlpha = alpha;
  const pass = (offAmp, wScale, aScale) => {
    ctx.globalAlpha = alpha * aScale;
    for (let i = 0; i < dense.length - 1; i++) {
      const t = i / (dense.length - 1);
      const taperF = taper ? 0.45 + 0.55 * Math.sin(Math.PI * Math.min(1, Math.max(0.06, t))) : 1;
      const breathe = 0.85 + 0.3 * (inkNoise(dense[i][0], dense[i][1], salt + 5) * 0.5 + 0.5);
      ctx.lineWidth = Math.max(0.6, width * wScale * taperF * breathe);
      const [ax, ay] = wob(dense[i][0], dense[i][1], amp + offAmp, salt);
      const [bx, by] = wob(dense[i + 1][0], dense[i + 1][1], amp + offAmp, salt);
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
    }
  };
  pass(0.8, 1.45, 0.35); // soft under-stroke
  pass(0, 1, 1);          // firm stroke
  ctx.restore();
}

// Watercolor fill for the current traced path: radial wash that pools
// darker at the rim, plus translucent pigment blobs. traceFn(salt)
// must (re)trace the shape; cx/cy/r describe its extent.
export function watercolor(ctx, traceFn, hex, { cx = 0, cy = 0, r = 40, salt = 0, alpha = 1 } = {}) {
  ctx.save();
  ctx.globalAlpha = alpha;
  const g = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.3, r * 0.1, cx, cy, r * 1.25);
  g.addColorStop(0, shadeHex(hex, 1.22));
  g.addColorStop(0.55, hex);
  g.addColorStop(1, shadeHex(hex, 0.74));
  ctx.fillStyle = g;
  traceFn(salt);
  ctx.fill();
  // pigment pooling: clip to the shape, drop a few translucent blobs
  traceFn(salt);
  ctx.clip();
  for (let i = 0; i < 3; i++) {
    const bx = cx + inkNoise(cx + i * 31, cy, salt + i) * r * 0.55;
    const by = cy + inkNoise(cx, cy + i * 29, salt + i + 4) * r * 0.55;
    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.10)';
    ctx.beginPath();
    ctx.ellipse(bx, by, r * (0.3 + i * 0.09), r * (0.2 + i * 0.06), inkNoise(bx, by, salt) * 0.8, 0, Math.PI * 2);
    ctx.fill();
  }
  // rim darkening: a soft dark stroke just inside the edge
  traceFn(salt);
  ctx.strokeStyle = shadeHex(hex, 0.55);
  ctx.globalAlpha = alpha * 0.4;
  ctx.lineWidth = Math.max(2, r * 0.09);
  ctx.stroke();
  ctx.restore();
}

// Pencil hatching clipped to a traced shape: diagonal jittered strokes
// over the given box. Used for shade on the dark side of sprites.
export function hatch(ctx, traceFn, x, y, w, h, { color = 'rgba(10,10,24,0.20)', spacing = 5, angle = -0.65, salt = 0 } = {}) {
  ctx.save();
  traceFn(salt);
  ctx.clip();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.1;
  ctx.lineCap = 'round';
  const dx = Math.cos(angle), dy = Math.sin(angle);
  const px = -dy, py = dx;
  const diag = Math.hypot(w, h);
  const cx = x + w / 2, cy = y + h / 2;
  for (let o = -diag / 2; o < diag / 2; o += spacing) {
    const mx = cx + px * o, my = cy + py * o;
    const [ax, ay] = wob(mx - dx * diag / 2, my - dy * diag / 2, 1, salt);
    const [bx, by] = wob(mx + dx * diag / 2, my + dy * diag / 2, 1, salt);
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
  }
  ctx.restore();
}

// Paper grain: one cached 256×256 tile of speckles + fibres, drawn
// tiled under the UI at low alpha. Deterministic (fixed seed).
let grainTile = null;
function makeGrainTile() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  for (let i = 0; i < 2600; i++) {
    const x = hash2(i, 7, 99) * 256, y = hash2(i, 13, 99) * 256;
    const light = hash2(i, 21, 99) > 0.5;
    g.fillStyle = light ? 'rgba(255,243,224,0.16)' : 'rgba(0,0,0,0.16)';
    g.fillRect(x, y, 1.3, 1.3);
  }
  g.strokeStyle = 'rgba(255,243,224,0.07)';
  g.lineWidth = 1;
  for (let i = 0; i < 60; i++) {
    const x = hash2(i, 31, 7) * 256, y = hash2(i, 37, 7) * 256;
    const a = hash2(i, 41, 7) * Math.PI;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9);
    g.stroke();
  }
  return c;
}

export function paperGrain(ctx, W, H) {
  if (!grainTile) grainTile = makeGrainTile();
  ctx.save();
  ctx.globalAlpha = 0.5;
  const pat = ctx.createPattern(grainTile, 'repeat');
  ctx.fillStyle = pat;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

// Double-struck text outline for callouts: two stroke passes nudged
// apart by the noise field, then the fill. Keeps the same font/size.
export function inkText(ctx, text, x, y, { fill, outline, lineWidth = 8, salt = 0 } = {}) {
  const [ox, oy] = wob(x, y, 1.1, salt);
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = outline;
  ctx.lineWidth = lineWidth * 1.25;
  ctx.globalAlpha = 0.55;
  ctx.strokeText(text, ox, oy);
  ctx.globalAlpha = 1;
  ctx.lineWidth = lineWidth;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
  ctx.restore();
}

export function shadeHex(hex, f) {
  if (typeof hex !== 'string' || hex[0] !== '#') return hex;
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * f)));
  const g = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * f)));
  const b = Math.min(255, Math.max(0, Math.round((n & 255) * f)));
  return `rgb(${r},${g},${b})`;
}
