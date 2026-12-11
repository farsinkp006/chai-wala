'use strict';
// =====================================================================
//  draw.js : all the procedural art (no image files) + screen layout
// =====================================================================

const FONT_STACK = '"Segoe UI", "Trebuchet MS", system-ui, -apple-system, sans-serif';

// ---------------------------------------------------------------------
//  Layout (shared by drawing and hit-testing)
// ---------------------------------------------------------------------
const HUD_BTNS = [
  { id: 'fullscreen', x: 1066, y: 6, w: 50, h: 52 },
  { id: 'recipes',    x: 1120, y: 6, w: 50, h: 52 },
  { id: 'mute',       x: 1174, y: 6, w: 50, h: 52 },
  { id: 'pause',      x: 1228, y: 6, w: 50, h: 52 },
];
function hudButtons() { return HUD_BTNS.filter((b) => b.id !== 'fullscreen' || CAN_FULLSCREEN); }
const TRAY = { x: 518, y: 442, w: 496, h: 108 };
const BIN = { x: 1062, y: 588, w: 168, h: 122 };
function stoveRect(i) { return { x: 18 + i * 164, y: 440, w: 156, h: 272 }; }
function pourBtn(i) { const s = stoveRect(i); return { x: s.x + 6, y: 656, w: 94, h: 50 }; }
function trashBtn(i) { const s = stoveRect(i); return { x: s.x + 104, y: 656, w: 46, h: 50 }; }
function traySlotRect(i) { return { x: TRAY.x + 2 + i * 61.5, y: 446, w: 61.5, h: 102 }; }
function ingrRect(i) { const col = i % 4, row = Math.floor(i / 4); return { x: 520 + col * 124, y: 558 + row * 78, w: 118, h: 72 }; }
function snackRect(i) { return { x: 1026 + i * 82, y: 444, w: 76, h: 132 }; }
function customerRect(c) { return { x: c.x - 70, y: 96, w: 140, h: COUNTER_Y - 96 }; }

// ---------------------------------------------------------------------
//  Primitives
// ---------------------------------------------------------------------
function setFont(ctx, size, weight = 700) { ctx.font = `${weight} ${size}px ${FONT_STACK}`; }
function rr(ctx, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function box(ctx, x, y, w, h, r, fill, stroke, lw = 2) {
  rr(ctx, x, y, w, h, r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.lineWidth = lw; ctx.strokeStyle = stroke; ctx.stroke(); }
}
function txt(ctx, s, x, y, o = {}) {
  const { size = 16, color = '#fff', align = 'center', weight = 700, base = 'middle', stroke = null, lw = 4, max = 0 } = o;
  setFont(ctx, size, weight);
  ctx.textAlign = align; ctx.textBaseline = base;
  if (stroke) {
    ctx.lineJoin = 'round'; ctx.lineWidth = lw; ctx.strokeStyle = stroke;
    if (max) ctx.strokeText(s, x, y, max); else ctx.strokeText(s, x, y);
  }
  ctx.fillStyle = color;
  if (max) ctx.fillText(s, x, y, max); else ctx.fillText(s, x, y);
}
function circ(ctx, x, y, r, fill, stroke, lw = 2) {
  ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.lineWidth = lw; ctx.strokeStyle = stroke; ctx.stroke(); }
}
function ell(ctx, x, y, rx, ry, fill, stroke, lw = 2, rot = 0) {
  ctx.beginPath(); ctx.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.lineWidth = lw; ctx.strokeStyle = stroke; ctx.stroke(); }
}
function seg(ctx, x1, y1, x2, y2, color, lw = 2) {
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
  ctx.lineWidth = lw; ctx.strokeStyle = color; ctx.lineCap = 'round'; ctx.stroke();
}
function starPath(ctx, x, y, r, inner = 0.45) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 ? r * inner : r;
    ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
  }
  ctx.closePath();
}
function glow(ctx, x, y, r, color, alpha) {
  if (alpha <= 0) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(color, alpha));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}
function drawLock(ctx, x, y, s = 1, color = '#f6e6c4') {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.beginPath(); ctx.arc(0, -4, 7, Math.PI, 0); ctx.lineWidth = 3; ctx.strokeStyle = color; ctx.stroke();
  box(ctx, -10, -4, 20, 15, 3, color);
  circ(ctx, 0, 3, 2.2, '#3b1f0e');
  ctx.restore();
}

// ---------------------------------------------------------------------
//  Sky & time of day
// ---------------------------------------------------------------------
const SKY_KEYS = [
  [5, '#141838', '#3d2f55'],
  [6.5, '#3b4a8c', '#f2a35e'],
  [8, '#5d9bd6', '#ffe2ad'],
  [11, '#3f87d4', '#c3e4ff'],
  [16, '#4a8ad0', '#d8edff'],
  [18, '#5c6db3', '#ffb46c'],
  [19.3, '#2c2e66', '#e06e55'],
  [20.5, '#11153a', '#3a3768'],
  [24, '#05081d', '#141a3c'],
];
function skyAt(h) {
  for (let i = 0; i < SKY_KEYS.length - 1; i++) {
    const a = SKY_KEYS[i], b = SKY_KEYS[i + 1];
    if (h <= b[0]) {
      const t = clamp((h - a[0]) / (b[0] - a[0]), 0, 1);
      return [mix(a[1], b[1], t), mix(a[2], b[2], t)];
    }
  }
  const l = SKY_KEYS[SKY_KEYS.length - 1];
  return [l[1], l[2]];
}
function darknessAt(h) {
  if (h < 6) return 0.7;
  if (h < 7.6) return lerp(0.55, 0, (h - 6) / 1.6);
  if (h < 17.6) return 0;
  if (h < 20.6) return lerp(0, 0.75, (h - 17.6) / 3);
  return 0.75;
}

const Scene = {
  far: [], near: [], stars: [], clouds: [],
  init() {
    const rng = mulberry32(7);
    this.stars = Array.from({ length: 80 }, () => ({ x: rng() * W, y: 70 + rng() * 210, r: 0.5 + rng() * 1.4, tw: rng() * 6 }));
    this.clouds = Array.from({ length: 5 }, (_, i) => ({ x: i * 290 + rng() * 120, y: 95 + rng() * 90, s: 0.6 + rng() * 0.6, v: 4 + rng() * 6 }));
    let x = -30;
    while (x < W + 30) {
      const w = 50 + rng() * 90;
      this.far.push({ x, w, h: 100 + rng() * 120, dome: rng() < 0.12, ant: rng() < 0.25 });
      x += w - 6;
    }
    const pal = ['#e8b4a0', '#f2d39a', '#9fc9c0', '#d9c7a5', '#c9a7c7', '#f0c987', '#b7cfa0', '#e6a57e', '#a9c6e8'];
    x = -20;
    while (x < W + 20) {
      const w = 95 + rng() * 110, h = 70 + rng() * 115;
      const b = { x, w, h, color: pal[Math.floor(rng() * pal.length)], tank: rng() < 0.55, tankX: rng(), shutter: rng() < 0.6, windows: [] };
      const cols = Math.max(1, Math.floor((w - 16) / 30)), rows = Math.max(1, Math.floor((h - 40) / 32));
      const gap = (w - cols * 16) / (cols + 1);
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        b.windows.push({ x: x + gap + c * (16 + gap), y: 300 - h + 14 + r * 32, t: rng() });
      }
      this.near.push(b);
      x += w + 4 + rng() * 26;
    }
  },
};

function drawSky(ctx, h, rain, t) {
  let [top, bot] = skyAt(h);
  if (rain) { top = mix(top, '#56606c', 0.55); bot = mix(bot, '#8a929c', 0.55); }
  const g = ctx.createLinearGradient(0, 0, 0, 300);
  g.addColorStop(0, top); g.addColorStop(1, bot);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, COUNTER_Y);
  const dk = darknessAt(h);

  if (dk > 0.25 && !rain) {
    for (const s of Scene.stars) {
      ctx.globalAlpha = clamp((dk - 0.25) * 1.8, 0, 1) * (0.55 + 0.45 * Math.sin(t * 2 + s.tw));
      circ(ctx, s.x, s.y, s.r, '#ffffff');
    }
    ctx.globalAlpha = 1;
  }
  if (!rain && h > 5.8 && h < 19.8) {
    const p = (h - 6) / 13.6;
    const sx = lerp(70, 1210, p), sy = 300 - Math.sin(p * Math.PI) * 220;
    const sc = h > 17 ? mix('#ffd166', '#ff7b3a', clamp((h - 17) / 2.5, 0, 1)) : '#fff1b8';
    glow(ctx, sx, sy, 110, sc, 0.45);
    circ(ctx, sx, sy, 30, sc);
  }
  if (!rain && h > 18.6) {
    const p = clamp((h - 18.6) / 4, 0, 1);
    const mx = lerp(1180, 900, p), my = lerp(250, 130, p);
    glow(ctx, mx, my, 70, '#dfe8ff', 0.35 * clamp((h - 18.6) * 1.5, 0, 1));
    circ(ctx, mx, my, 20, '#f1f4ff');
    circ(ctx, mx - 6, my - 4, 4, '#d3d9ea');
    circ(ctx, mx + 6, my + 6, 3, '#d3d9ea');
  }
  // clouds
  const cloudCol = rain ? '#7b838d' : mix('#ffffff', bot, 0.25);
  for (const c of Scene.clouds) {
    const cx = ((c.x + t * c.v) % (W + 300)) - 150;
    ctx.globalAlpha = rain ? 0.95 : 0.75 * (1 - dk * 0.6);
    ctx.save(); ctx.translate(cx, c.y); ctx.scale(c.s * (rain ? 1.4 : 1), c.s);
    circ(ctx, 0, 0, 26, cloudCol); circ(ctx, 28, -10, 30, cloudCol); circ(ctx, 58, 2, 24, cloudCol);
    box(ctx, -20, 0, 100, 22, 11, cloudCol);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function drawSkyline(ctx, h, rain) {
  const [, bot] = skyAt(h);
  const farCol = mix(rain ? '#6d7684' : '#7f8eab', bot, 0.4);
  for (const b of Scene.far) {
    ctx.fillStyle = farCol;
    ctx.fillRect(b.x, 300 - b.h, b.w, b.h);
    if (b.dome) { ctx.beginPath(); ctx.arc(b.x + b.w / 2, 300 - b.h, b.w / 3, Math.PI, 0); ctx.fill(); }
    if (b.ant) seg(ctx, b.x + b.w * 0.7, 300 - b.h, b.x + b.w * 0.7, 300 - b.h - 22, farCol, 2);
  }
  for (const b of Scene.near) {
    const top = 300 - b.h;
    ctx.fillStyle = rain ? mix(b.color, '#6b7280', 0.35) : b.color;
    ctx.fillRect(b.x, top, b.w, b.h);
    ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(b.x, top, b.w, 6);
    ctx.fillStyle = 'rgba(0,0,0,0.08)'; ctx.fillRect(b.x + b.w - 10, top, 10, b.h);
    if (b.tank) {
      const tx = b.x + 10 + b.tankX * (b.w - 40);
      box(ctx, tx, top - 22, 24, 22, 5, '#26282b');
      ctx.fillStyle = '#26282b'; ctx.fillRect(tx + 2, top - 4, 3, 4); ctx.fillRect(tx + 19, top - 4, 3, 4);
    }
    for (const w of b.windows) {
      if (w.y + 20 > 290) continue;
      ctx.fillStyle = '#3e4350'; ctx.fillRect(w.x, w.y, 16, 20);
      ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(w.x, w.y, 16, 3);
    }
    if (b.shutter) {
      const sw = Math.min(70, b.w - 20), sx = b.x + (b.w - sw) / 2;
      ctx.fillStyle = '#8c9298'; ctx.fillRect(sx, 268, sw, 32);
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      for (let y = 271; y < 300; y += 5) ctx.fillRect(sx, y, sw, 1.5);
    }
  }
}

function drawStreet(ctx, t) {
  // far footpath
  ctx.fillStyle = '#9e958a'; ctx.fillRect(0, 296, W, 8);
  // tree across the road
  ctx.fillStyle = '#5b3a1e'; ctx.fillRect(632, 215, 16, 85);
  const leaf = ['#2f6b2f', '#3f8a3a', '#357a35'];
  [[640, 190, 48], [600, 205, 36], [682, 205, 36], [620, 168, 34], [662, 168, 34]].forEach((c, i) => circ(ctx, c[0], c[1], c[2], leaf[i % 3]));
  circ(ctx, 628, 178, 12, 'rgba(255,255,255,0.08)');
  // street lamp
  ctx.fillStyle = '#3a3f44'; ctx.fillRect(126, 150, 6, 150);
  seg(ctx, 129, 152, 165, 152, '#3a3f44', 5);
  box(ctx, 154, 150, 26, 9, 3, '#3a3f44');
  // road
  const g = ctx.createLinearGradient(0, 304, 0, 392);
  g.addColorStop(0, '#4d4f55'); g.addColorStop(1, '#5c5e64');
  ctx.fillStyle = g; ctx.fillRect(0, 304, W, 88);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let x = -40; x < W; x += 90) ctx.fillRect(x, 347, 48, 4);
  // near footpath
  ctx.fillStyle = '#8d8577'; ctx.fillRect(0, 392, W, 6);
  ctx.fillStyle = '#bfb29c'; ctx.fillRect(0, 398, W, 34);
  ctx.strokeStyle = 'rgba(0,0,0,0.12)'; ctx.lineWidth = 1;
  for (let x = 0; x < W; x += 48) { ctx.beginPath(); ctx.moveTo(x, 398); ctx.lineTo(x - 10, 432); ctx.stroke(); }
}

// ---------------------------------------------------------------------
//  Vehicles (ambient street life)
// ---------------------------------------------------------------------
function drawWheel(ctx, x, y, r) {
  circ(ctx, x, y, r, '#1c1c1c');
  circ(ctx, x, y, r * 0.45, '#9aa0a6');
}
function drawRider(ctx, x, y, shirt, helmet) {
  box(ctx, x - 8, y - 30, 16, 28, 7, shirt);
  circ(ctx, x, y - 38, 9, '#c4874f');
  if (helmet) { ctx.beginPath(); ctx.arc(x, y - 40, 10, Math.PI, 0); ctx.fillStyle = helmet; ctx.fill(); }
  else { ctx.beginPath(); ctx.arc(x, y - 40, 9, Math.PI, 0); ctx.fillStyle = '#1b1512'; ctx.fill(); }
}
function drawVehicle(ctx, v, t) {
  ctx.save();
  ctx.translate(v.x, v.y);
  ctx.scale(v.dir * v.scale, v.scale);
  const bounce = Math.sin(t * 18 + v.seed) * 0.8;
  switch (v.type) {
    case 'auto': {
      drawWheel(ctx, -30, -8, 9); drawWheel(ctx, 30, -8, 9);
      ctx.translate(0, bounce);
      box(ctx, -46, -40, 80, 30, 9, v.color);
      ctx.beginPath(); ctx.moveTo(34, -40); ctx.quadraticCurveTo(48, -36, 46, -12); ctx.lineTo(30, -12); ctx.closePath();
      ctx.fillStyle = v.color; ctx.fill();
      box(ctx, -48, -66, 72, 28, 10, '#1f1f1f');
      ctx.fillStyle = 'rgba(170,210,230,0.6)';
      ctx.beginPath(); ctx.moveTo(24, -62); ctx.lineTo(38, -40); ctx.lineTo(24, -40); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#1f1f1f'; ctx.fillRect(-46, -22, 80, 4);
      drawRider(ctx, 10, -22, '#c2a36b', null);
      break;
    }
    case 'scooter': {
      drawWheel(ctx, -24, -9, 9); drawWheel(ctx, 26, -9, 9);
      ctx.translate(0, bounce);
      ctx.beginPath(); ctx.moveTo(-34, -14); ctx.quadraticCurveTo(-36, -34, -14, -34); ctx.lineTo(4, -34); ctx.lineTo(10, -14); ctx.closePath();
      ctx.fillStyle = v.color; ctx.fill();
      seg(ctx, 26, -10, 18, -44, '#555', 4);
      box(ctx, 16, -36, 14, 22, 5, v.color);
      seg(ctx, 14, -46, 24, -46, '#222', 4);
      drawRider(ctx, -10, -32, pick2(v.seed, SHIRT_COLORS), v.helmet);
      break;
    }
    case 'cycle': {
      ctx.lineWidth = 2.5; ctx.strokeStyle = '#222';
      circ(ctx, -20, -13, 13, null, '#222', 2.5); circ(ctx, 20, -13, 13, null, '#222', 2.5);
      ctx.beginPath(); ctx.moveTo(-20, -13); ctx.lineTo(-4, -13); ctx.lineTo(12, -32); ctx.lineTo(-10, -32); ctx.closePath();
      ctx.moveTo(20, -13); ctx.lineTo(12, -32); ctx.lineTo(10, -40);
      ctx.strokeStyle = v.color; ctx.stroke();
      ctx.translate(0, bounce * 0.5);
      drawRider(ctx, -6, -36, pick2(v.seed, SHIRT_COLORS), null);
      break;
    }
    case 'car': {
      drawWheel(ctx, -36, -9, 10); drawWheel(ctx, 36, -9, 10);
      ctx.translate(0, bounce * 0.4);
      box(ctx, -60, -38, 120, 28, 10, v.color);
      ctx.beginPath(); ctx.moveTo(-38, -38); ctx.lineTo(-26, -60); ctx.lineTo(22, -60); ctx.lineTo(38, -38); ctx.closePath();
      ctx.fillStyle = v.color; ctx.fill();
      ctx.fillStyle = 'rgba(170,210,230,0.75)';
      ctx.beginPath(); ctx.moveTo(-30, -40); ctx.lineTo(-22, -56); ctx.lineTo(-4, -56); ctx.lineTo(-4, -40); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(2, -40); ctx.lineTo(2, -56); ctx.lineTo(19, -56); ctx.lineTo(31, -40); ctx.closePath(); ctx.fill();
      box(ctx, 52, -32, 8, 6, 2, '#ffe9a0');
      break;
    }
    case 'bus': {
      drawWheel(ctx, -70, -10, 12); drawWheel(ctx, 70, -10, 12);
      ctx.translate(0, bounce * 0.3);
      box(ctx, -115, -92, 230, 82, 12, v.color);
      ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillRect(-115, -50, 230, 6);
      ctx.fillStyle = 'rgba(170,210,230,0.8)';
      for (let i = 0; i < 6; i++) box(ctx, -105 + i * 34, -84, 28, 26, 4, 'rgba(170,210,230,0.8)');
      box(ctx, 96, -84, 14, 50, 4, 'rgba(170,210,230,0.8)');
      break;
    }
  }
  ctx.restore();
}
function pick2(seed, arr) { return arr[Math.floor(seed * 7.13) % arr.length]; }
function vehicleFront(v) {
  const len = { auto: 46, scooter: 30, cycle: 22, car: 60, bus: 115 }[v.type];
  const hgt = { auto: 28, scooter: 30, cycle: 30, car: 29, bus: 30 }[v.type];
  return { x: v.x + v.dir * len * v.scale, y: v.y - hgt * v.scale };
}

function drawNightLights(ctx, dk, t) {
  if (dk <= 0.01) return;
  ctx.fillStyle = `rgba(8,12,40,${dk * 0.55})`;
  ctx.fillRect(0, 0, W, COUNTER_Y);
  if (dk < 0.1) return;
  const a = clamp((dk - 0.1) * 2, 0, 1);
  for (const b of Scene.near) for (const w of b.windows) {
    if (w.y + 20 > 290) continue;
    if (w.t < 0.3 + dk * 0.45) {
      ctx.fillStyle = rgba(w.t < 0.15 ? '#bfe0ff' : '#ffd27a', 0.9 * a);
      ctx.fillRect(w.x, w.y, 16, 20);
    }
  }
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, 167, 160, 120, '#ffcf70', 0.5 * a);
  for (const v of G.vehicles) {
    const f = vehicleFront(v);
    glow(ctx, f.x + v.dir * 20, f.y + 4, 50 * v.scale, '#fff3b0', 0.5 * a);
  }
  ctx.globalCompositeOperation = 'source-over';
  circ(ctx, 167, 160, 6, rgba('#fff6d0', a));
}

function drawRain(ctx) {
  if (!G.rain.length) return;
  ctx.strokeStyle = 'rgba(200,220,255,0.55)'; ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (const d of G.rain) { ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - 4, d.y + d.len); }
  ctx.stroke();
}

// ---------------------------------------------------------------------
//  Stall structure
// ---------------------------------------------------------------------
function drawPillar(ctx, x) {
  const g = ctx.createLinearGradient(x, 0, x + 24, 0);
  g.addColorStop(0, '#5e3a1a'); g.addColorStop(0.5, '#9a6a35'); g.addColorStop(1, '#5e3a1a');
  ctx.fillStyle = g; ctx.fillRect(x, 60, 24, COUNTER_Y - 50);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  for (let y = 120; y < COUNTER_Y; y += 80) ctx.fillRect(x, y, 24, 4);
}
function drawStallBack(ctx, t) {
  drawPillar(ctx, 0);
  drawPillar(ctx, W - 24);
  if (has('bench')) {
    // wooden bench on the footpath
    ctx.fillStyle = '#7a4a22';
    ctx.fillRect(36, 396, 120, 10);
    ctx.fillRect(44, 406, 8, 26); ctx.fillRect(140, 406, 8, 26);
    ctx.fillStyle = '#93602f'; ctx.fillRect(36, 392, 120, 5);
    // radio on a shelf on the right pillar
    ctx.fillStyle = '#6b4220'; ctx.fillRect(1176, 298, 80, 7);
    box(ctx, 1186, 262, 58, 36, 6, '#b23a2b', '#5c1d14', 2);
    circ(ctx, 1202, 281, 10, '#2b2b2b'); circ(ctx, 1202, 281, 5, '#555');
    box(ctx, 1218, 270, 20, 8, 2, '#f1e3c0');
    circ(ctx, 1224, 288, 3, '#f1e3c0'); circ(ctx, 1234, 288, 3, '#f1e3c0');
    seg(ctx, 1236, 262, 1250, 236, '#999', 2);
  }
}

function drawAwning(ctx, t, dk) {
  const sw = 64;
  // shadow under scallops
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  for (let i = 0; i * sw < W; i++) { ctx.beginPath(); ctx.ellipse(i * sw + sw / 2, 62, sw / 2, 13, 0, 0, Math.PI); ctx.fill(); }
  for (let i = 0; i * sw < W; i++) {
    ctx.fillStyle = i % 2 ? '#f4ead2' : '#c8372d';
    ctx.fillRect(i * sw, 0, sw, 58);
    ctx.beginPath(); ctx.ellipse(i * sw + sw / 2, 57, sw / 2, 13, 0, 0, Math.PI); ctx.fill();
  }
  const g = ctx.createLinearGradient(0, 0, 0, 60);
  g.addColorStop(0, 'rgba(0,0,0,0.3)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, 60);
  if (dk > 0.01) { ctx.fillStyle = `rgba(8,12,40,${dk * 0.35})`; ctx.fillRect(0, 0, W, 72); }

  // festival bunting
  if (G.event === 'festival' && G.mode !== 'menu') {
    const cols = ['#e63946', '#f4a261', '#2a9d8f', '#ffd166', '#9b5de5'];
    for (let i = 0; i < 40; i++) {
      const x = i * 33 + 4, sag = Math.sin((x / W) * Math.PI * 4) * 4;
      ctx.fillStyle = cols[i % cols.length];
      ctx.beginPath(); ctx.moveTo(x, 74 + sag); ctx.lineTo(x + 26, 74 + sag); ctx.lineTo(x + 13, 94 + sag); ctx.closePath(); ctx.fill();
    }
  }
  // string lights
  if (has('lights')) {
    const cols = ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#ff9f1c'];
    ctx.strokeStyle = '#2b2b2b'; ctx.lineWidth = 1.5; ctx.beginPath();
    for (let x = 0; x <= W; x += 8) ctx.lineTo(x, 76 + Math.abs(Math.sin((x / 160) * Math.PI)) * 10);
    ctx.stroke();
    for (let i = 0; i < 32; i++) {
      const x = i * 40 + 20, y = 80 + Math.abs(Math.sin((x / 160) * Math.PI)) * 10;
      const col = cols[i % cols.length];
      const on = dk > 0.05 ? 0.6 + 0.4 * Math.sin(t * 3 + i) : 0.25;
      if (dk > 0.05) { ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, 22, col, 0.5 * on * clamp(dk * 2, 0, 1)); ctx.globalCompositeOperation = 'source-over'; }
      ell(ctx, x, y, 4, 6, mix(col, '#ffffff', on * 0.3));
    }
  }
  // hanging bulb
  seg(ctx, 640, 60, 640, 96, '#2b2b2b', 2);
  box(ctx, 634, 92, 12, 8, 2, '#555');
  circ(ctx, 640, 106, 9, dk > 0.05 ? '#fff4c2' : '#f2ecd8', '#c9b98a', 1.5);
}

function drawSign(ctx, t) {
  const fancy = has('signboard');
  const x = 456, y = 4, w = 368, h = 58;
  seg(ctx, x + 30, 0, x + 30, y + 4, '#2b2b2b', 3); seg(ctx, x + w - 30, 0, x + w - 30, y + 4, '#2b2b2b', 3);
  box(ctx, x, y, w, h, 10, fancy ? '#d9480f' : '#6b3a17', '#2a1408', 3);
  box(ctx, x + 5, y + 5, w - 10, h - 10, 7, null, fancy ? '#ffd166' : '#9a6a35', 2);
  if (fancy) {
    for (let i = 0; i < 18; i++) {
      const on = Math.floor(t * 4 + i) % 3 !== 0;
      const bx = x + 12 + i * ((w - 24) / 17);
      circ(ctx, bx, y + 3, 3, on ? '#fff3b0' : '#a37b2c');
      circ(ctx, bx, y + h - 3, 3, on ? '#a37b2c' : '#fff3b0');
    }
  }
  txt(ctx, 'CHAI WALA', 640, y + 25, { size: 30, color: '#ffd166', stroke: '#2a1408', lw: 6, weight: 900 });
  txt(ctx, '~  T E A   S H O P  ~', 640, y + 47, { size: 11, color: fancy ? '#fff3d6' : '#f3d9a4', weight: 700 });
}

// ---------------------------------------------------------------------
//  Customers
// ---------------------------------------------------------------------
function drawCustomer(ctx, c, t) {
  const L = c.look;
  const moving = c.state !== 'wait';
  const bob = moving ? -Math.abs(Math.sin(t * 9 + c.seed)) * 6 : Math.sin(t * 2 + c.seed) * 1.2;
  const sway = moving ? Math.sin(t * 9 + c.seed) * 0.03 : 0;
  const mood = customerMood(c);
  const shakeX = c.shake > 0 ? Math.sin(c.shake * 55) * 6 : 0;
  const skin = L.skin, shirt = L.shirt, hairC = L.hairColor;

  ctx.save();
  ctx.translate(c.x + shakeX, COUNTER_Y + 30 + bob);
  ctx.rotate(sway);
  ctx.scale(L.size, L.size);
  ctx.translate(0, -(COUNTER_Y + 30));

  // things behind the head
  if (L.scarf) box(ctx, -42, 232, 84, 100, 36, L.scarf);
  else if (L.hair === 'long') box(ctx, -38, 248, 76, 84, 24, hairC);

  // arms + torso
  box(ctx, -66, 318, 24, 130, 12, shade(shirt, -0.12));
  box(ctx, 42, 318, 24, 130, 12, shade(shirt, -0.12));
  box(ctx, -56, 304, 112, 170, 34, shirt);

  // clothing details
  ctx.save();
  rr(ctx, -56, 304, 112, 170, 34); ctx.clip();
  switch (L.kind) {
    case 'office':
      ctx.fillStyle = shade(shirt, 0.5);
      ctx.beginPath(); ctx.moveTo(-16, 304); ctx.lineTo(0, 322); ctx.lineTo(-4, 304); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(16, 304); ctx.lineTo(0, 322); ctx.lineTo(4, 304); ctx.closePath(); ctx.fill();
      ctx.fillStyle = L.accent;
      ctx.beginPath(); ctx.moveTo(0, 314); ctx.lineTo(-6, 324); ctx.lineTo(-5, 378); ctx.lineTo(0, 390); ctx.lineTo(5, 378); ctx.lineTo(6, 324); ctx.closePath(); ctx.fill();
      break;
    case 'driver':
      ctx.strokeStyle = shade(shirt, -0.25); ctx.lineWidth = 2;
      rr(ctx, -40, 338, 22, 18, 3); ctx.stroke(); rr(ctx, 18, 338, 22, 18, 3); ctx.stroke();
      seg(ctx, 0, 312, 0, 420, shade(shirt, -0.25), 2);
      ctx.fillStyle = shade(shirt, -0.15);
      ctx.beginPath(); ctx.moveTo(-18, 304); ctx.lineTo(0, 320); ctx.lineTo(18, 304); ctx.closePath(); ctx.fill();
      break;
    case 'elder':
      seg(ctx, 0, 310, 0, 372, shade(shirt, -0.2), 2);
      [322, 338, 354].forEach((y) => circ(ctx, 3, y, 2.2, shade(shirt, -0.35)));
      break;
    case 'lady':
      ctx.beginPath(); ctx.moveTo(-60, 306); ctx.quadraticCurveTo(-4, 352, 62, 430);
      ctx.lineWidth = 20; ctx.strokeStyle = L.accent; ctx.stroke();
      ctx.lineWidth = 2; ctx.strokeStyle = shade(L.accent, 0.4); ctx.stroke();
      break;
    case 'student':
      ctx.fillStyle = '#2f2f36';
      box(ctx, -42, 300, 10, 140, 4, '#2f2f36'); box(ctx, 32, 300, 10, 140, 4, '#2f2f36');
      circ(ctx, 0, 360, 14, shade(shirt, 0.35));
      starPath(ctx, 0, 360, 9); ctx.fillStyle = shade(shirt, -0.2); ctx.fill();
      break;
    case 'worker':
      ctx.strokeStyle = rgba('#000000', 0.15); ctx.lineWidth = 4;
      for (let x = -60; x < 60; x += 16) { ctx.beginPath(); ctx.moveTo(x, 300); ctx.lineTo(x, 480); ctx.stroke(); }
      for (let y = 310; y < 480; y += 16) { ctx.beginPath(); ctx.moveTo(-60, y); ctx.lineTo(60, y); ctx.stroke(); }
      break;
  }
  if (L.kind !== 'office' && L.kind !== 'driver') { circ(ctx, 0, 302, 13, skin); }
  ctx.restore();

  // neck, ears, head
  box(ctx, -11, 282, 22, 30, 8, shade(skin, -0.12));
  circ(ctx, -33, 266, 7, shade(skin, -0.05));
  circ(ctx, 33, 266, 7, shade(skin, -0.05));
  circ(ctx, 0, 262, 33, skin);

  // hair
  if (!L.scarf && L.head !== 'turban') {
    ctx.fillStyle = hairC;
    if (L.hair === 'bald') {
      ell(ctx, -30, 254, 7, 11, hairC); ell(ctx, 30, 254, 7, 11, hairC);
    } else {
      ctx.beginPath();
      ctx.arc(0, 262, 35, Math.PI * 1.06, Math.PI * 1.94);
      const ctrlX = L.hair === 'side' ? -18 : 8;
      ctx.quadraticCurveTo(ctrlX, 232, -34, 255);
      ctx.closePath(); ctx.fill();
      if (L.hair === 'spiky') {
        for (let i = -2; i <= 2; i++) {
          ctx.beginPath(); ctx.moveTo(i * 12 - 7, 232); ctx.lineTo(i * 12 + 2, 218 + Math.abs(i) * 3); ctx.lineTo(i * 12 + 8, 233); ctx.closePath(); ctx.fill();
        }
      }
      if (L.hair === 'bun') circ(ctx, 0, 226, 12, hairC);
    }
  }

  // face
  const blink = Math.sin(t * 1.3 + c.seed * 7) > 0.985;
  ctx.fillStyle = '#2a1a12';
  if (blink) { seg(ctx, -16, 263, -8, 263, '#2a1a12', 2); seg(ctx, 8, 263, 16, 263, '#2a1a12', 2); }
  else { circ(ctx, -12, 263, 3.4, '#2a1a12'); circ(ctx, 12, 263, 3.4, '#2a1a12'); circ(ctx, -11, 262, 1, '#ffffff'); circ(ctx, 13, 262, 1, '#ffffff'); }
  const browC = L.hair === 'bald' || L.hairColor === '#d9d9d9' ? '#8a8a8a' : '#2a1a12';
  if (mood === 'angry') { seg(ctx, -19, 250, -7, 255, browC, 3); seg(ctx, 19, 250, 7, 255, browC, 3); }
  else if (mood === 'worried') { seg(ctx, -19, 254, -7, 250, browC, 3); seg(ctx, 19, 254, 7, 250, browC, 3); }
  else { seg(ctx, -18, 252, -7, 251, browC, 3); seg(ctx, 18, 252, 7, 251, browC, 3); }
  // nose
  ctx.beginPath(); ctx.moveTo(0, 266); ctx.quadraticCurveTo(4, 273, -1, 274);
  ctx.lineWidth = 2; ctx.strokeStyle = shade(skin, -0.25); ctx.stroke();
  // mouth
  ctx.lineWidth = 2.6; ctx.strokeStyle = '#5a2a1a'; ctx.lineCap = 'round';
  ctx.beginPath();
  if (mood === 'happy') { ctx.arc(0, 278, 9, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); circ(ctx, -20, 274, 5, 'rgba(255,120,120,0.35)'); circ(ctx, 20, 274, 5, 'rgba(255,120,120,0.35)'); }
  else if (mood === 'angry') { ctx.arc(0, 292, 9, 1.2 * Math.PI, 1.8 * Math.PI); ctx.stroke(); }
  else if (mood === 'worried') { ctx.moveTo(-7, 284); ctx.quadraticCurveTo(-3, 281, 0, 284); ctx.quadraticCurveTo(3, 287, 7, 284); ctx.stroke(); }
  else { ctx.moveTo(-7, 283); ctx.quadraticCurveTo(0, 286, 7, 283); ctx.stroke(); }
  // facial hair
  if (L.beard) {
    ctx.fillStyle = L.hairColor === '#d9d9d9' ? '#e6e6e6' : hairC;
    ctx.beginPath(); ctx.moveTo(-28, 270); ctx.quadraticCurveTo(-24, 300, 0, 302); ctx.quadraticCurveTo(24, 300, 28, 270);
    ctx.quadraticCurveTo(18, 290, 0, 290); ctx.quadraticCurveTo(-18, 290, -28, 270); ctx.fill();
  }
  if (L.mustache) {
    ctx.fillStyle = L.hairColor === '#d9d9d9' ? '#e6e6e6' : '#1f1510';
    ctx.beginPath(); ctx.moveTo(-13, 279); ctx.quadraticCurveTo(-7, 272, 0, 276); ctx.quadraticCurveTo(7, 272, 13, 279); ctx.quadraticCurveTo(0, 279, -13, 279); ctx.fill();
  }
  if (L.glasses) {
    circ(ctx, -12, 263, 9, 'rgba(255,255,255,0.15)', '#2b2b2b', 2.2);
    circ(ctx, 12, 263, 9, 'rgba(255,255,255,0.15)', '#2b2b2b', 2.2);
    seg(ctx, -3, 262, 3, 262, '#2b2b2b', 2);
  }
  if (L.bindi) circ(ctx, 0, 247, 2.6, '#d62828');

  // headwear
  if (L.scarf) {
    ctx.fillStyle = L.scarf;
    ctx.beginPath(); ctx.arc(0, 262, 37, Math.PI * 1.02, Math.PI * 1.98); ctx.quadraticCurveTo(0, 236, -37, 258); ctx.closePath(); ctx.fill();
  } else if (L.head === 'turban') {
    ctx.fillStyle = L.turban;
    ctx.beginPath(); ctx.moveTo(-36, 254); ctx.quadraticCurveTo(-46, 204, 0, 206); ctx.quadraticCurveTo(46, 204, 36, 254); ctx.quadraticCurveTo(0, 240, -36, 254); ctx.fill();
    ctx.strokeStyle = shade(L.turban, -0.25); ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(-30, 246); ctx.quadraticCurveTo(0, 214, 32, 230); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-34, 232); ctx.quadraticCurveTo(0, 222, 30, 246); ctx.stroke();
  } else if (L.head === 'topi') {
    ctx.fillStyle = '#f7f7f2';
    ctx.beginPath(); ctx.moveTo(-30, 242); ctx.lineTo(-25, 222); ctx.lineTo(25, 222); ctx.lineTo(30, 242); ctx.quadraticCurveTo(0, 236, -30, 242); ctx.fill();
    seg(ctx, -26, 230, 26, 230, '#d9d9cf', 2);
  } else if (L.head === 'cap') {
    ctx.fillStyle = L.accent;
    ctx.beginPath(); ctx.arc(0, 250, 33, Math.PI, 0); ctx.closePath(); ctx.fill();
    ell(ctx, 0, 249, 42, 7, shade(L.accent, -0.2));
  }

  // angry steam puffs
  if (mood === 'angry' && c.state === 'wait') {
    const p = (t * 1.5) % 1;
    ctx.globalAlpha = 1 - p;
    circ(ctx, -40 - p * 10, 226 - p * 30, 6 + p * 6, '#ffffff');
    circ(ctx, 40 + p * 10, 226 - p * 30, 6 + p * 6, '#ffffff');
    ctx.globalAlpha = 1;
  }

  // happy customer walks away sipping chai
  if (c.state === 'out' && c.happy) {
    ctx.lineCap = 'round';
    seg(ctx, 52, 350, 30, 306, shade(shirt, -0.12), 20);
    const cup = c.cupLook || { drink: 'cutting', kulhad: false, age: 0 };
    drawCup(ctx, 26, 304, cup, 0.5, t, false);
    circ(ctx, 34, 300, 8, skin);
  }
  ctx.restore();
}

function drawOrderBubble(ctx, c, t) {
  const n = c.order.length;
  const bw = 222, lh = 30, bh = 16 + n * lh + 16;
  const shakeX = c.shake > 0 ? Math.sin(c.shake * 55) * 6 : 0;
  const bx = clamp(c.x - bw / 2, 30, W - 30 - bw) + shakeX;
  const by = 216 - bh;
  const tailX = clamp(c.x + shakeX, bx + 20, bx + bw - 20);
  box(ctx, bx + 3, by + 4, bw, bh, 14, 'rgba(0,0,0,0.25)');
  box(ctx, bx, by, bw, bh, 14, '#fffdf6', '#3b1f0e', 2.5);
  ctx.beginPath(); ctx.moveTo(tailX - 10, by + bh - 1.5); ctx.lineTo(tailX, by + bh + 12); ctx.lineTo(tailX + 10, by + bh - 1.5);
  ctx.fillStyle = '#fffdf6'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#3b1f0e'; ctx.stroke();

  c.order.forEach((it, i) => {
    const y = by + 14 + i * lh + lh / 2;
    let name;
    if (it.type === 'drink') {
      drawCup(ctx, bx + 22, y + 12, { drink: it.drink, kulhad: has('kulhad'), age: 0 }, 0.44, t, false);
      name = DRINKS[it.drink].name;
    } else {
      drawSnackIcon(ctx, it.snack, bx + 22, y, 0.62);
      name = SNACKS[it.snack].name;
    }
    const noSugar = it.type === 'drink' && !it.sugar;
    txt(ctx, name, bx + 42, y + 1, { size: 15, color: it.done ? '#a59886' : '#3b1f0e', align: 'left', weight: 800, max: noSugar ? 104 : 168 });
    if (noSugar) {
      box(ctx, bx + bw - 72, y - 9, 62, 18, 9, it.done ? '#d9a5a5' : '#e63946');
      txt(ctx, 'NO SUGAR', bx + bw - 41, y + 0.5, { size: 10, color: '#fff', weight: 800 });
    }
    if (it.done) {
      seg(ctx, bx + 40, y + 1, bx + (noSugar ? 146 : 190), y + 1, 'rgba(60,140,80,0.8)', 2.5);
      circ(ctx, bx + 22, y, 11, '#2d9d5c', '#ffffff', 2);
      ctx.beginPath(); ctx.moveTo(bx + 16, y); ctx.lineTo(bx + 21, y + 5); ctx.lineTo(bx + 29, y - 5);
      ctx.lineWidth = 3; ctx.strokeStyle = '#ffffff'; ctx.stroke();
    }
  });
  const r = clamp(c.patience / c.maxPatience, 0, 1);
  const px = bx + 12, pw = bw - 24, py = by + bh - 15;
  box(ctx, px, py, pw, 8, 4, '#eadfca');
  const col = r > 0.5 ? '#52b788' : r > 0.25 ? '#f4a261' : '#e63946';
  if (r > 0.02) box(ctx, px, py, pw * r, 8, 4, col);
}

function drawSpeech(ctx, c) {
  const s = c.say; if (!s) return;
  const a = clamp(s.t / 0.3, 0, 1);
  setFont(ctx, 15, 800);
  const w = ctx.measureText(s.text).width + 26;
  const y = 352;
  const x = clamp(c.x, w / 2 + 30, W - w / 2 - 30);
  ctx.globalAlpha = a;
  box(ctx, x - w / 2 + 2, y - 17 + 3, w, 34, 17, 'rgba(0,0,0,0.25)');
  box(ctx, x - w / 2, y - 17, w, 34, 17, s.color || '#ffffff', '#3b1f0e', 2.5);
  txt(ctx, s.text, x, y + 1, { size: 15, color: '#3b1f0e', weight: 800 });
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------------
//  Counter, stoves, pots
// ---------------------------------------------------------------------
function drawCounter(ctx) {
  const g = ctx.createLinearGradient(0, COUNTER_Y, 0, H);
  g.addColorStop(0, '#8d552a'); g.addColorStop(1, '#5a3317');
  ctx.fillStyle = g; ctx.fillRect(0, COUNTER_Y, W, H - COUNTER_Y);
  ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 2;
  for (const y of [505, 585, 665]) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(255,255,255,0.05)'; ctx.lineWidth = 1.5;
  for (let i = 0; i < 14; i++) {
    const y = 445 + i * 20;
    ctx.beginPath(); ctx.moveTo(0, y);
    for (let x = 0; x <= W; x += 80) ctx.quadraticCurveTo(x + 40, y + ((i * 37 + x) % 7) - 3, x + 80, y);
    ctx.stroke();
  }
  // far edge lip
  ctx.fillStyle = '#a8682f'; ctx.fillRect(0, COUNTER_Y - 8, W, 16);
  ctx.fillStyle = '#c4843f'; ctx.fillRect(0, COUNTER_Y - 8, W, 4);
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(0, COUNTER_Y + 8, W, 4);
}

function potLiquidColor(p) {
  if (p.servingsLeft > 0) return DRINKS[p.drink].color;
  const c = p.contents;
  if (!c.water && !c.milk) return null;
  let base = c.water && c.milk ? '#e9dcc2' : c.milk ? '#f7f0e0' : '#8cc4de';
  if (c.tea) {
    let target = c.milk ? (c.lemon ? '#c9c08a' : '#c98d55') : (c.lemon ? '#b8541c' : '#4a2410');
    if (c.milk && !c.lemon && c.masala) target = '#a1613a';
    else if (c.milk && !c.lemon && c.ginger) target = '#bb7b44';
    const k = c.water ? clamp(0.3 + p.boil / 75, 0.3, 1) : 0.45;
    base = mix(base, target, k);
  }
  return base;
}

function drawFlame(ctx, x, y, w, h) {
  ctx.beginPath();
  ctx.moveTo(x, y - h);
  ctx.quadraticCurveTo(x + w, y - h * 0.3, x, y);
  ctx.quadraticCurveTo(x - w, y - h * 0.3, x, y - h);
  ctx.fill();
}

function drawBurner(ctx, cx, y, on, t) {
  box(ctx, cx - 64, y + 2, 128, 50, 10, '#3a4047', '#1f2327', 2);
  box(ctx, cx - 58, y + 14, 116, 32, 6, '#4b525a');
  txt(ctx, 'GAS', cx - 34, y + 30, { size: 11, color: '#9aa3ab', weight: 800 });
  circ(ctx, cx + 38, y + 30, 10, '#1d2024', '#8a939b', 2);
  const ang = on ? -1.0 : 0.5;
  seg(ctx, cx + 38, y + 30, cx + 38 + Math.cos(ang - Math.PI / 2) * 8, y + 30 + Math.sin(ang - Math.PI / 2) * 8, on ? '#ff9f43' : '#cfd6dc', 3);
  ell(ctx, cx, y, 62, 11, '#1b1e21');
  ell(ctx, cx, y, 50, 7, null, '#555c63', 3);
  if (on) {
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, cx, y - 4, 70, '#ff9f43', 0.25);
    ctx.globalCompositeOperation = 'source-over';
    for (let k = 0; k < 11; k++) {
      const a = k / 10 - 0.5;
      const fx = cx + a * 112;
      const fh = 12 + Math.sin(t * 22 + k * 1.7) * 3.5;
      ctx.fillStyle = 'rgba(70,140,255,0.85)'; drawFlame(ctx, fx, y + 2, 5, fh);
      ctx.fillStyle = 'rgba(200,230,255,0.85)'; drawFlame(ctx, fx, y + 2, 2.5, fh * 0.55);
    }
  }
}

function drawPot(ctx, cx, R, p, t, heating) {
  const x = cx + (p.shake > 0 ? Math.sin(p.shake * 50) * 3 : 0);
  // handle
  seg(ctx, x + 50, R + 14, x + 68, R + 9, '#5b6670', 8);
  seg(ctx, x + 64, R + 10, x + 76, R + 7, '#3b2414', 11);
  // body
  ctx.beginPath();
  ctx.moveTo(x - 54, R); ctx.lineTo(x - 50, R + 50);
  ctx.quadraticCurveTo(x - 49, R + 58, x - 40, R + 58); ctx.lineTo(x + 40, R + 58);
  ctx.quadraticCurveTo(x + 49, R + 58, x + 50, R + 50); ctx.lineTo(x + 54, R); ctx.closePath();
  const g = ctx.createLinearGradient(x - 54, 0, x + 54, 0);
  g.addColorStop(0, '#6f7b86'); g.addColorStop(0.3, '#e6ecf1'); g.addColorStop(0.55, '#a9b4bd'); g.addColorStop(1, '#56616b');
  ctx.fillStyle = g; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = '#3c454d'; ctx.stroke();
  if (p.spilled) {
    ctx.fillStyle = 'rgba(40,25,12,0.55)'; ctx.fill();
    ctx.fillStyle = '#6b4423';
    for (let k = 0; k < 5; k++) box(ctx, x - 40 + k * 19, R + 2, 7, 18 + (k % 3) * 10, 4, '#6b4423');
  }
  // rim + inside
  ell(ctx, x, R, 54, 12, '#2f363c', '#d5dde3', 3);
  ell(ctx, x, R + 2, 48, 8, '#434b53');
  const col = potLiquidColor(p);
  if (col && !p.spilled) {
    ctx.save();
    ctx.beginPath(); ctx.ellipse(x, R, 51, 10.5, 0, 0, Math.PI * 2); ctx.clip();
    const count = Object.keys(p.contents).length;
    let lvl = p.servingsLeft ? 4 : clamp(7 - count * 0.8, 1.5, 7);
    if (heating) lvl -= Math.max(0, (p.boil - 85) / 4);
    const ly = R + lvl;
    ell(ctx, x, ly, 51, 10.5, col);
    ell(ctx, x - 12, ly - 2, 18, 3, 'rgba(255,255,255,0.18)');
    if (heating && p.boil > 25) {
      const n = Math.min(10, Math.floor(p.boil / 11));
      for (let k = 0; k < n; k++) {
        const ph = (t * (1.2 + (k % 3) * 0.4) + k * 0.37) % 1;
        const bx = x + Math.sin(k * 12.9898) * 36, by = ly + Math.cos(k * 7.1) * 5;
        circ(ctx, bx, by, 1.5 + ph * 3.5, null, `rgba(255,255,255,${0.6 * (1 - ph)})`, 1.4);
      }
    }
    if (heating && p.boil > 86) {
      const a = clamp((p.boil - 86) / 22, 0, 1);
      ell(ctx, x, ly, 51, 10.5, null, `rgba(255,248,236,${0.85 * a})`, 8);
      for (let k = 0; k < 9; k++) {
        const ang = (k / 9) * Math.PI * 2 + t;
        circ(ctx, x + Math.cos(ang) * 40, ly + Math.sin(ang) * 7, 4 + 3 * a, `rgba(255,248,236,${0.8 * a})`);
      }
    }
    ctx.restore();
    if (heating && p.boil > 108) {
      const a = clamp((p.boil - 108) / 12, 0, 1);
      for (let k = 0; k < 7; k++) {
        const fx = x - 45 + k * 15;
        circ(ctx, fx, R + 6 - Math.sin(t * 9 + k) * 2, 6 * a + 2, '#fff8ec');
        box(ctx, fx - 3, R + 6, 6, 22 * a * (0.5 + 0.5 * Math.sin(k * 3.3)), 3, rgba(mix(col, '#fff8ec', 0.4), 0.9));
      }
    }
  }
}

function drawMeter(ctx, x, y, w, h, p) {
  const sc = w / BOIL.spill;
  box(ctx, x - 2, y - 2, w + 4, h + 4, 7, '#2a1408');
  ctx.save(); rr(ctx, x, y, w, h, 5); ctx.clip();
  const zones = [[0, BOIL.pourMin, '#7d746a'], [BOIL.pourMin, BOIL.perfect, '#e9c46a'], [BOIL.perfect, BOIL.strong, '#52b788'], [BOIL.strong, BOIL.danger, '#f4a261'], [BOIL.danger, BOIL.spill, '#e63946']];
  for (const z of zones) { ctx.fillStyle = z[2]; ctx.fillRect(x + z[0] * sc, y, (z[1] - z[0]) * sc + 0.5, h); }
  ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.fillRect(x, y, w, h / 2.5);
  ctx.restore();
  if (p.contents.water && !p.servingsLeft && !p.spilled) {
    const nx = x + clamp(p.boil, 0, BOIL.spill) * sc;
    seg(ctx, nx, y - 1, nx, y + h + 1, '#ffffff', 3);
    ctx.beginPath(); ctx.moveTo(nx - 7, y - 9); ctx.lineTo(nx + 7, y - 9); ctx.lineTo(nx, y - 1); ctx.closePath();
    ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#2a1408'; ctx.stroke();
  }
}

function drawBinGlyph(ctx, x, y, s, color) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = color;
  ctx.fillRect(-9, -9, 18, 3); ctx.fillRect(-3, -12, 6, 3);
  ctx.beginPath(); ctx.moveTo(-7, -5); ctx.lineTo(7, -5); ctx.lineTo(5.5, 10); ctx.lineTo(-5.5, 10); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawStove(ctx, i, t) {
  const s = stoveRect(i), cx = s.x + s.w / 2;
  if (i >= stoveCount()) {
    ctx.setLineDash([8, 6]);
    box(ctx, s.x + 6, s.y + 6, s.w - 12, s.h - 12, 14, 'rgba(0,0,0,0.15)', 'rgba(255,233,194,0.35)', 2);
    ctx.setLineDash([]);
    drawLock(ctx, cx, s.y + 112, 1.6, 'rgba(255,233,194,0.6)');
    txt(ctx, i === 1 ? 'Second Stove' : 'Third Stove', cx, s.y + 150, { size: 14, color: 'rgba(255,233,194,0.75)', weight: 800 });
    txt(ctx, 'Buy in the Bazaar', cx, s.y + 170, { size: 12, color: 'rgba(255,233,194,0.55)' });
    return;
  }
  const p = G.pots[i];
  const sel = G.selectedPot === i;
  const hov = G.hover && (G.hover.type === 'pot') && G.hover.index === i;
  box(ctx, s.x, s.y, s.w, s.h, 14, sel ? 'rgba(255,209,102,0.16)' : hov ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.12)', sel ? '#ffd166' : 'rgba(0,0,0,0.25)', sel ? 3 : 2);
  if (!IS_TOUCH) {
    box(ctx, s.x + 6, s.y + 6, 20, 20, 5, 'rgba(0,0,0,0.35)');
    txt(ctx, 'QWE'[i], s.x + 16, s.y + 16.5, { size: 12, color: '#ffe9c2', weight: 800 });
  }

  const st = potStatus(p);
  const flash = st.flash ? 0.6 + 0.4 * Math.sin(t * 12) : 1;
  ctx.globalAlpha = flash;
  txt(ctx, st.text, cx + 8, s.y + 17, { size: 14, color: st.color, stroke: '#2a1408', lw: 4, weight: 800, max: s.w - 40 });
  ctx.globalAlpha = 1;

  // contents chips
  const keys = p.spilled ? [] : INGREDIENT_ORDER.filter((k) => p.contents[k]);
  const cw = 19, startX = cx - ((keys.length - 1) * cw) / 2;
  keys.forEach((k, j) => {
    circ(ctx, startX + j * cw, s.y + 40, 9.5, '#fff6e2', '#2a1408', 1.5);
    drawIngredientIcon(ctx, k, startX + j * cw, s.y + 40, 0.36);
  });

  const heating = isHeating(p);
  drawBurner(ctx, cx, 572, heating, t);
  drawPot(ctx, cx, 512, p, t, heating);
  drawMeter(ctx, s.x + 12, 636, s.w - 24, 12, p);

  const pb = pourBtn(i), can = canPour(p);
  const perfectNow = can && !p.servingsLeft && p.boil >= BOIL.perfect && p.boil < BOIL.strong;
  const hovP = G.hover && G.hover.type === 'pour' && G.hover.index === i;
  let fill = can ? (perfectNow ? '#2d9d5c' : '#c77d2a') : '#6b5a4a';
  if (hovP && can) fill = shade(fill, 0.15);
  if (perfectNow) { ctx.globalCompositeOperation = 'lighter'; glow(ctx, pb.x + pb.w / 2, pb.y + pb.h / 2, 70, '#52b788', 0.35 + 0.2 * Math.sin(t * 10)); ctx.globalCompositeOperation = 'source-over'; }
  box(ctx, pb.x, pb.y + 3, pb.w, pb.h, 10, 'rgba(0,0,0,0.35)');
  box(ctx, pb.x, pb.y, pb.w, pb.h, 10, fill, '#2a1408', 2.5);
  txt(ctx, p.servingsLeft ? `POUR ×${p.servingsLeft}` : 'POUR', pb.x + pb.w / 2, pb.y + (IS_TOUCH ? 25 : 20), { size: 17, color: can ? '#ffffff' : '#bfb3a5', weight: 900 });
  if (!IS_TOUCH) txt(ctx, sel ? 'Space' : 'click', pb.x + pb.w / 2, pb.y + 38, { size: 9, color: can ? 'rgba(255,255,255,0.75)' : 'rgba(255,255,255,0.35)', weight: 700 });
  const tb = trashBtn(i);
  const hovT = G.hover && G.hover.type === 'trashPot' && G.hover.index === i;
  box(ctx, tb.x, tb.y + 3, tb.w, tb.h, 8, 'rgba(0,0,0,0.35)');
  box(ctx, tb.x, tb.y, tb.w, tb.h, 8, hovT ? '#b43c3c' : '#8c2f2f', '#2a1408', 2.5);
  drawBinGlyph(ctx, tb.x + tb.w / 2, tb.y + tb.h / 2 + 1, 1.15, '#ffe9e0');
}

// ---------------------------------------------------------------------
//  Cups, tray, ingredients, snacks, bin
// ---------------------------------------------------------------------
function drawCup(ctx, cx, by, cup, s, t, steam = true) {
  const col = DRINKS[cup.drink].color;
  const cold = cup.age >= COLD_TIME;
  const liquid = cold ? mix(col, '#8899aa', 0.35) : col;
  ctx.save(); ctx.translate(cx, by); ctx.scale(s, s);
  if (cup.kulhad) {
    ctx.beginPath(); ctx.moveTo(-21, -44); ctx.quadraticCurveTo(-20, -14, -13, 0); ctx.lineTo(13, 0); ctx.quadraticCurveTo(20, -14, 21, -44); ctx.closePath();
    const g = ctx.createLinearGradient(-21, 0, 21, 0);
    g.addColorStop(0, '#8a3a18'); g.addColorStop(0.4, '#c9693a'); g.addColorStop(1, '#7a3214');
    ctx.fillStyle = g; ctx.fill();
    ell(ctx, 0, -44, 21, 5, '#d2793f');
    ell(ctx, 0, -43.5, 17, 3.6, liquid);
    ell(ctx, -5, -44, 5, 1.2, 'rgba(255,255,255,0.3)');
  } else {
    ctx.beginPath(); ctx.moveTo(-15, -38); ctx.lineTo(-13, 0); ctx.lineTo(13, 0); ctx.lineTo(15, -38); ctx.closePath();
    ctx.fillStyle = liquid; ctx.fill();
    ell(ctx, 0, -38, 15, 3.6, shade(liquid, 0.25));
    ctx.beginPath(); ctx.moveTo(-19, -50); ctx.lineTo(-14, 0); ctx.lineTo(14, 0); ctx.lineTo(19, -50); ctx.closePath();
    ctx.fillStyle = 'rgba(220,240,255,0.22)'; ctx.fill();
    ctx.lineWidth = 1.6; ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.2;
    for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.moveTo(k * 6.5, -46); ctx.lineTo(k * 5, -3); ctx.stroke(); }
    ell(ctx, 0, -50, 19, 4, null, 'rgba(255,255,255,0.8)', 1.6);
    ell(ctx, 0, 0, 14, 3, 'rgba(255,255,255,0.35)');
  }
  if (steam && !cold) {
    ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    for (let k = -1; k <= 1; k++) {
      const ph = (t * 0.8 + k * 0.33 + (cx % 7) * 0.1) % 1;
      ctx.strokeStyle = `rgba(255,255,255,${0.55 * Math.sin(ph * Math.PI)})`;
      ctx.beginPath();
      for (let j = 0; j <= 8; j++) {
        const yy = -52 - j * 3.5 - ph * 8;
        const xx = k * 8 + Math.sin(j * 0.8 + t * 3 + k) * 3;
        if (j === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
      }
      ctx.stroke();
    }
  } else if (steam && cold) {
    ctx.strokeStyle = '#7fc8ff'; ctx.lineWidth = 2.2;
    for (let k = 0; k < 3; k++) {
      const a = (k * Math.PI) / 3;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * 7, -62 + Math.sin(a) * 7); ctx.lineTo(-Math.cos(a) * 7, -62 - Math.sin(a) * 7); ctx.stroke();
    }
  }
  ctx.restore();
}

function drawTray(ctx, t) {
  const { x, y, w, h } = TRAY;
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#dde4ea'); g.addColorStop(1, '#98a3ad');
  box(ctx, x, y + 4, w, h, 16, 'rgba(0,0,0,0.3)');
  box(ctx, x, y, w, h, 16, g, '#5d6870', 3);
  box(ctx, x + 6, y + 6, w - 12, h - 12, 12, null, 'rgba(255,255,255,0.45)', 1.5);
  const holdingCup = G.held && G.held.kind === 'cup';
  for (let i = 0; i < 8; i++) {
    const r = traySlotRect(i), cx = r.x + r.w / 2;
    if (i >= traySize()) {
      ell(ctx, cx, 520, 20, 6, 'rgba(0,0,0,0.08)');
      drawLock(ctx, cx, 494, 0.8, 'rgba(70,80,90,0.35)');
      continue;
    }
    ell(ctx, cx, 520, 21, 6, 'rgba(0,0,0,0.16)');
    const cup = G.tray[i];
    if (!cup) continue;
    const held = holdingCup && G.held.slot === i;
    const hov = G.hover && G.hover.type === 'cup' && G.hover.index === i;
    ctx.globalAlpha = held ? 0.28 : 1;
    const pop = cup.pop > 0 ? 1 + cup.pop * 0.5 : 1;
    if (hov && !held) { ell(ctx, cx, 500, 27, 34, 'rgba(255,209,102,0.35)'); }
    drawCup(ctx, cx, 519 - (hov ? 3 : 0), cup, 0.86 * pop, t, true);
    ctx.globalAlpha = 1;
    txt(ctx, DRINKS[cup.drink].short + (cup.quality === 'perfect' ? '★' : ''), cx, 531, { size: 11, color: DRINKS[cup.drink].orderable ? '#2a1408' : '#8c2f2f', weight: 800, max: 58 });
    if (!cup.sugar) txt(ctx, 'no sugar', cx, 542, { size: 10, color: '#d62828', weight: 800 });
  }
}

function drawIngredientIcon(ctx, key, x, y, s = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  switch (key) {
    case 'water': {
      ctx.beginPath(); ctx.moveTo(0, -20); ctx.bezierCurveTo(8, -8, 15, 0, 15, 8); ctx.arc(0, 8, 15, 0, Math.PI); ctx.bezierCurveTo(-15, 0, -8, -8, 0, -20); ctx.closePath();
      const g = ctx.createLinearGradient(0, -20, 0, 23); g.addColorStop(0, '#9fdcff'); g.addColorStop(1, '#2b86c9');
      ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#1d5f8f'; ctx.stroke();
      ell(ctx, -5, 6, 3.5, 6, 'rgba(255,255,255,0.6)', null, 0, -0.3);
      break;
    }
    case 'tea': {
      ctx.beginPath(); ctx.moveTo(-19, 4); ctx.quadraticCurveTo(0, 26, 19, 4); ctx.closePath();
      ctx.fillStyle = '#aab3ba'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#5d6870'; ctx.stroke();
      ell(ctx, 0, 3, 17, 8, '#3d220f');
      ctx.fillStyle = '#6b3f1d';
      for (let k = 0; k < 9; k++) circ(ctx, -12 + (k * 13) % 24, -1 + (k * 7) % 7, 1.6, '#6b3f1d');
      ell(ctx, 8, -10, 6, 11, '#3f8a3a', '#2b5e27', 1.5, 0.8);
      seg(ctx, 2, -4, 13, -16, '#2b5e27', 1.2);
      break;
    }
    case 'milk': {
      box(ctx, -11, -10, 22, 30, 7, '#fffaf0', '#9e9888', 2);
      box(ctx, -7, -19, 14, 11, 3, '#fffaf0', '#9e9888', 2);
      box(ctx, -8, -23, 16, 6, 2, '#3a86ff');
      box(ctx, -11, 0, 22, 9, 0, '#8ecae6');
      ell(ctx, -5, -2, 2, 6, 'rgba(255,255,255,0.8)');
      break;
    }
    case 'sugar': {
      const cube = (cx, cy) => {
        ctx.beginPath(); ctx.moveTo(cx - 8, cy - 4); ctx.lineTo(cx, cy - 9); ctx.lineTo(cx + 8, cy - 4); ctx.lineTo(cx, cy + 1); ctx.closePath();
        ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = '#a7a7b5'; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx - 8, cy - 4); ctx.lineTo(cx, cy + 1); ctx.lineTo(cx, cy + 10); ctx.lineTo(cx - 8, cy + 5); ctx.closePath();
        ctx.fillStyle = '#e6e6ef'; ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx + 8, cy - 4); ctx.lineTo(cx, cy + 1); ctx.lineTo(cx, cy + 10); ctx.lineTo(cx + 8, cy + 5); ctx.closePath();
        ctx.fillStyle = '#d2d2de'; ctx.fill(); ctx.stroke();
      };
      cube(-8, 6); cube(8, 6); cube(0, -8);
      break;
    }
    case 'ginger': {
      const c1 = '#dcb672', c2 = '#9c7438';
      ell(ctx, -6, 4, 12, 8, c1, c2, 2, -0.2);
      ell(ctx, 8, -3, 9, 6, c1, c2, 2, -0.6);
      ell(ctx, 3, 11, 7, 5, c1, c2, 2, 0.3);
      ell(ctx, -15, -5, 5, 6, c1, c2, 2, 0.4);
      seg(ctx, -10, 0, -8, 9, c2, 1.2); seg(ctx, 4, -6, 6, 2, c2, 1.2);
      break;
    }
    case 'elaichi': {
      [[-10, 4, -0.5], [0, -2, 0], [10, 4, 0.5]].forEach(([px, py, r]) => {
        ell(ctx, px, py, 6, 12, '#88b84b', '#4f7a26', 2, r);
        ctx.save(); ctx.translate(px, py); ctx.rotate(r); seg(ctx, 0, -9, 0, 9, '#5f8f2f', 1.2); ctx.restore();
      });
      break;
    }
    case 'masala': {
      ctx.beginPath(); ctx.moveTo(-19, 2); ctx.quadraticCurveTo(0, 26, 19, 2); ctx.closePath();
      ctx.fillStyle = '#8b4a2b'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#5a2c16'; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-17, 3); ctx.quadraticCurveTo(0, -16, 17, 3); ctx.closePath();
      ctx.fillStyle = '#c4552b'; ctx.fill();
      starPath(ctx, 9, -12, 8, 0.38); ctx.fillStyle = '#4a2410'; ctx.fill();
      box(ctx, -18, -16, 18, 5, 2, '#8a5a32');
      break;
    }
    case 'lemon': {
      ell(ctx, -4, 0, 14, 11, '#f4d03f', '#b8941c', 2);
      ell(ctx, -18, 0, 3, 2.5, '#e6c22f'); ell(ctx, 10, 0, 3, 2.5, '#e6c22f');
      circ(ctx, 9, 9, 9, '#fff6c2', '#d9b52a', 2);
      ctx.strokeStyle = '#e0bd2e'; ctx.lineWidth = 1.3;
      for (let k = 0; k < 6; k++) { const a = (k * Math.PI) / 3; seg(ctx, 9, 9, 9 + Math.cos(a) * 7, 9 + Math.sin(a) * 7, '#e0bd2e', 1.3); }
      break;
    }
  }
  ctx.restore();
}

function drawIngredients(ctx) {
  const pot = G.pots[G.selectedPot];
  INGREDIENT_ORDER.forEach((key, i) => {
    const r = ingrRect(i), ing = INGREDIENTS[key];
    const locked = ing.unlock && !has(ing.unlock);
    const hov = G.hover && G.hover.type === 'ingredient' && G.hover.id === key;
    const inPot = pot && pot.contents[key];
    const press = G.pressFx && G.pressFx.key === key ? G.pressFx.t : 0;
    const dy = press > 0 ? 2 : 0;
    box(ctx, r.x, r.y + 4, r.w, r.h, 12, 'rgba(0,0,0,0.35)');
    box(ctx, r.x, r.y + dy, r.w, r.h, 12, locked ? '#6d5a4a' : hov ? '#fff6df' : '#f3e2be', inPot ? '#2d9d5c' : '#5a2f12', inPot ? 3 : 2.5);
    drawIngredientIcon(ctx, key, r.x + 30, r.y + 37 + dy, 0.95);
    txt(ctx, ing.name, r.x + 56, r.y + 25 + dy, { size: 14, color: '#3b1f0e', align: 'left', weight: 800, max: r.w - 60 });
    txt(ctx, ing.sub, r.x + 56, r.y + 42 + dy, { size: 11, color: '#8a5a32', align: 'left', weight: 600, max: r.w - 60 });
    txt(ctx, ing.cost ? `₹${ing.cost}` : 'free', r.x + 56, r.y + 59 + dy, { size: 11, color: '#5a7d3a', align: 'left', weight: 800 });
    if (!IS_TOUCH) {
      box(ctx, r.x + r.w - 22, r.y + 5 + dy, 17, 17, 4, 'rgba(59,31,14,0.8)');
      txt(ctx, String(i + 1), r.x + r.w - 13.5, r.y + 14 + dy, { size: 11, color: '#ffe9c2', weight: 800 });
    }
    if (inPot) {
      circ(ctx, r.x + r.w - 14, r.y + r.h - 14 + dy, 9, '#2d9d5c');
      ctx.beginPath(); ctx.moveTo(r.x + r.w - 19, r.y + r.h - 14 + dy); ctx.lineTo(r.x + r.w - 15, r.y + r.h - 10 + dy); ctx.lineTo(r.x + r.w - 9, r.y + r.h - 18 + dy);
      ctx.lineWidth = 2.5; ctx.strokeStyle = '#fff'; ctx.stroke();
    }
    if (locked) {
      box(ctx, r.x, r.y, r.w, r.h, 12, 'rgba(40,22,10,0.62)');
      drawLock(ctx, r.x + r.w / 2, r.y + 30, 1.1);
      txt(ctx, 'Bazaar', r.x + r.w / 2, r.y + 56, { size: 11, color: '#f6e6c4', weight: 800 });
    }
  });
}

function drawSnackIcon(ctx, key, x, y, s = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  if (key === 'biscuit') {
    for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2; circ(ctx, Math.cos(a) * 15, Math.sin(a) * 15, 3, '#d99a44'); }
    circ(ctx, 0, 0, 15, '#e3aa55', '#b07a2a', 1.5);
    circ(ctx, 0, 0, 10, null, 'rgba(160,100,30,0.5)', 1.2);
    [[-4, -4], [4, -4], [-4, 4], [4, 4]].forEach(([a, b]) => circ(ctx, a, b, 1.5, '#a86e25'));
  } else if (key === 'samosa') {
    ctx.beginPath(); ctx.moveTo(0, -17); ctx.quadraticCurveTo(3, -16, 18, 11); ctx.quadraticCurveTo(18, 15, 14, 15);
    ctx.lineTo(-14, 15); ctx.quadraticCurveTo(-18, 15, -18, 11); ctx.quadraticCurveTo(-3, -16, 0, -17); ctx.closePath();
    const g = ctx.createLinearGradient(0, -17, 0, 15); g.addColorStop(0, '#f0b65a'); g.addColorStop(1, '#b8732a');
    ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = '#8a5220'; ctx.stroke();
    for (let k = 0; k < 4; k++) circ(ctx, -8 + k * 5, 6 - (k % 2) * 4, 1.3, '#9a5e22');
    seg(ctx, -12, 13, 12, 13, '#c98a3a', 2);
  } else if (key === 'bunmaska') {
    box(ctx, -17, 4, 34, 10, 5, '#c98a45', '#8a5a22', 1.5);
    box(ctx, -16, 0, 32, 6, 2, '#ffe37a');
    ctx.beginPath(); ctx.arc(0, 2, 17, Math.PI, 0); ctx.closePath();
    const g = ctx.createLinearGradient(0, -15, 0, 2); g.addColorStop(0, '#e9a65a'); g.addColorStop(1, '#c47f35');
    ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#8a5a22'; ctx.stroke();
    ell(ctx, -5, -8, 6, 2.5, 'rgba(255,255,255,0.3)');
  }
  ctx.restore();
}

function drawSnacks(ctx) {
  SNACK_ORDER.forEach((key, i) => {
    const r = snackRect(i), sn = SNACKS[key];
    const locked = sn.unlock && !has(sn.unlock);
    const hov = G.hover && G.hover.type === 'snack' && G.hover.id === key;
    const held = G.held && G.held.kind === 'snack' && G.held.snack === key;
    box(ctx, r.x, r.y + 4, r.w, r.h, 12, 'rgba(0,0,0,0.35)');
    box(ctx, r.x, r.y, r.w, r.h, 12, locked ? '#6d5a4a' : hov || held ? '#fff6df' : '#f3e2be', held ? '#ffd166' : '#5a2f12', held ? 3.5 : 2.5);
    // glass jar
    box(ctx, r.x + 10, r.y + 14, r.w - 20, 62, 10, 'rgba(210,235,245,0.45)', 'rgba(90,110,120,0.6)', 2);
    box(ctx, r.x + 14, r.y + 8, r.w - 28, 9, 3, '#c0392b');
    drawSnackIcon(ctx, key, r.x + r.w / 2 - 9, r.y + 58, 0.62);
    drawSnackIcon(ctx, key, r.x + r.w / 2 + 9, r.y + 56, 0.62);
    drawSnackIcon(ctx, key, r.x + r.w / 2, r.y + 40, 0.66);
    txt(ctx, sn.name, r.x + r.w / 2, r.y + 94, { size: 12, color: '#3b1f0e', weight: 800, max: r.w - 8 });
    txt(ctx, `₹${sn.price}`, r.x + r.w / 2, r.y + 113, { size: 12, color: '#5a7d3a', weight: 800 });
    if (locked) {
      box(ctx, r.x, r.y, r.w, r.h, 12, 'rgba(40,22,10,0.62)');
      drawLock(ctx, r.x + r.w / 2, r.y + 50, 1.1);
      txt(ctx, 'Bazaar', r.x + r.w / 2, r.y + 80, { size: 11, color: '#f6e6c4', weight: 800 });
    }
  });
  txt(ctx, 'SNACKS', 1146, 591 - 10, { size: 10, color: 'rgba(255,233,194,0.55)', weight: 800 });
}

function drawBin(ctx, t) {
  const b = BIN;
  const active = !!(G.held && G.held.kind === 'cup');
  const hov = G.hover && G.hover.type === 'bin';
  const cx = b.x + b.w / 2;
  if (active) { ctx.globalCompositeOperation = 'lighter'; glow(ctx, cx, b.y + 60, 100, '#ff6b6b', hov ? 0.35 : 0.15 + 0.08 * Math.sin(t * 6)); ctx.globalCompositeOperation = 'source-over'; }
  ctx.beginPath();
  ctx.moveTo(cx - 52, b.y + 26); ctx.lineTo(cx + 52, b.y + 26); ctx.lineTo(cx + 42, b.y + 112); ctx.lineTo(cx - 42, b.y + 112); ctx.closePath();
  const g = ctx.createLinearGradient(cx - 52, 0, cx + 52, 0);
  g.addColorStop(0, '#2f6e47'); g.addColorStop(0.4, '#48a46c'); g.addColorStop(1, '#2a603f');
  ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#1b3f2a'; ctx.stroke();
  ell(ctx, cx, b.y + 26, 54, 9, hov && active ? '#1e2a24' : '#3b7f56', '#1b3f2a', 2.5);
  for (let k = -1; k <= 1; k++) seg(ctx, cx + k * 22, b.y + 44, cx + k * 19, b.y + 100, 'rgba(0,0,0,0.15)', 3);
  txt(ctx, 'DUSTBIN', cx, b.y + 66, { size: 14, color: '#eafff1', weight: 900, stroke: '#1b3f2a', lw: 3 });
  txt(ctx, active ? 'drop cup here' : 'throw cups', cx, b.y + 85, { size: 10, color: '#d4f5df', weight: 700 });
}

function drawWorkLight(ctx, dk) {
  if (dk <= 0.02) return;
  ctx.fillStyle = `rgba(10,10,30,${dk * 0.22})`;
  ctx.fillRect(0, COUNTER_Y - 8, W, H - COUNTER_Y + 8);
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, 640, 120, 760, '#ffb347', 0.12 * dk);
  glow(ctx, 640, 106, 60, '#fff4c2', 0.6 * dk);
  ctx.globalCompositeOperation = 'source-over';
}

// ---------------------------------------------------------------------
//  HUD
// ---------------------------------------------------------------------
function drawHudButton(ctx, b, t) {
  const hov = G.hover && G.hover.type === 'hud' && G.hover.id === b.id;
  box(ctx, b.x, b.y + 3, b.w, b.h, 12, 'rgba(0,0,0,0.35)');
  box(ctx, b.x, b.y, b.w, b.h, 12, hov ? '#4a2810' : 'rgba(45,22,8,0.9)', '#e9b96e', 2);
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2, c = '#ffe9c2';
  if (b.id === 'pause') {
    box(ctx, cx - 9, cy - 11, 6, 22, 2, c); box(ctx, cx + 3, cy - 11, 6, 22, 2, c);
  } else if (b.id === 'mute') {
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.moveTo(cx - 13, cy - 5); ctx.lineTo(cx - 7, cy - 5); ctx.lineTo(cx + 1, cy - 12); ctx.lineTo(cx + 1, cy + 12); ctx.lineTo(cx - 7, cy + 5); ctx.lineTo(cx - 13, cy + 5); ctx.closePath(); ctx.fill();
    if (Sound.muted) { seg(ctx, cx + 6, cy - 6, cx + 14, cy + 6, '#ff6b6b', 3); seg(ctx, cx + 14, cy - 6, cx + 6, cy + 6, '#ff6b6b', 3); }
    else { ctx.lineWidth = 2.5; ctx.strokeStyle = c; ctx.beginPath(); ctx.arc(cx + 2, cy, 7, -0.8, 0.8); ctx.stroke(); ctx.beginPath(); ctx.arc(cx + 2, cy, 12, -0.8, 0.8); ctx.stroke(); }
  } else if (b.id === 'fullscreen') {
    const fs = !!(document.fullscreenElement || document.webkitFullscreenElement);
    const e = fs ? 4 : 11, k = 6, d = fs ? -1 : 1;
    ctx.lineWidth = 3; ctx.strokeStyle = c; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => {
      const x0 = cx + sx * e, y0 = cy + sy * e;
      ctx.beginPath(); ctx.moveTo(x0, y0 - sy * k * d); ctx.lineTo(x0, y0); ctx.lineTo(x0 - sx * k * d, y0); ctx.stroke();
    });
  } else if (b.id === 'recipes') {
    box(ctx, cx - 14, cy - 11, 13, 22, 2, c); box(ctx, cx + 1, cy - 11, 13, 22, 2, c);
    seg(ctx, cx - 11, cy - 5, cx - 4, cy - 5, '#8a5a32', 1.5); seg(ctx, cx - 11, cy, cx - 4, cy, '#8a5a32', 1.5);
    seg(ctx, cx + 4, cy - 5, cx + 11, cy - 5, '#8a5a32', 1.5); seg(ctx, cx + 4, cy, cx + 11, cy, '#8a5a32', 1.5);
  }
}

function drawHUD(ctx, t) {
  drawSign(ctx, t);
  if (G.mode !== 'playing' && G.mode !== 'paused') return;
  // day & clock
  const h = hour();
  box(ctx, 12, 8, 300, 50, 12, 'rgba(45,22,8,0.9)', '#e9b96e', 2);
  txt(ctx, `DAY ${G.day}`, 28, 26, { size: 20, color: '#ffd166', align: 'left', weight: 900 });
  const night = h >= 19;
  if (night) { circ(ctx, 128, 26, 9, '#f1f4ff'); circ(ctx, 132, 23, 8, 'rgba(45,22,8,1)'); }
  else { circ(ctx, 128, 26, 8, '#ffd166'); for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4; seg(ctx, 128 + Math.cos(a) * 11, 26 + Math.sin(a) * 11, 128 + Math.cos(a) * 14, 26 + Math.sin(a) * 14, '#ffd166', 2); } }
  txt(ctx, G.closing ? 'CLOSING' : fmtClock(h), 148, 26, { size: 18, color: G.closing ? '#ff9f43' : '#fff3d6', align: 'left', weight: 800 });
  const pr = clamp(G.time / DAY_LENGTH, 0, 1);
  box(ctx, 28, 42, 150, 7, 3.5, 'rgba(255,255,255,0.15)');
  box(ctx, 28, 42, 150 * pr, 7, 3.5, G.closing ? '#ff9f43' : '#ffd166');
  const ev = EVENTS[G.event];
  txt(ctx, ev.name || (isRush() ? 'RUSH HOUR!' : 'Open 7AM–9PM'), 188, 46, { size: 11, color: isRush() ? '#ff9f43' : '#e9c99a', align: 'left', weight: 800, max: 118 });

  // money & rating
  const px0 = CAN_FULLSCREEN ? 818 : 872;
  box(ctx, px0, 8, 240, 50, 12, 'rgba(45,22,8,0.9)', '#e9b96e', 2);
  const mPulse = G.moneyFx > 0 ? 1 + G.moneyFx * 0.25 : 1;
  ctx.save(); ctx.translate(px0 + 14, 33); ctx.scale(mPulse, mPulse);
  txt(ctx, fmtMoney(G.money), 0, 0, { size: 24, color: G.money < 0 ? '#ff6b6b' : '#ffe08a', align: 'left', weight: 900 });
  ctx.restore();
  for (let k = 0; k < 5; k++) {
    const sx = px0 + 141 + k * 21, sy = 33;
    starPath(ctx, sx, sy, 10); ctx.fillStyle = '#5a4030'; ctx.fill();
    const f = clamp(G.rating - k, 0, 1);
    if (f > 0) {
      ctx.save(); ctx.beginPath(); ctx.rect(sx - 10, sy - 10, 20 * f, 20); ctx.clip();
      starPath(ctx, sx, sy, 10); ctx.fillStyle = '#ffd166'; ctx.fill(); ctx.restore();
    }
  }
  for (const b of hudButtons()) drawHudButton(ctx, b, t);
}

function drawHint(ctx) {
  const hint = currentHint();
  if (!hint) return;
  setFont(ctx, 14, 800);
  const w = Math.min(760, ctx.measureText(hint).width + 44);
  box(ctx, 640 - w / 2, 70, w, 26, 13, 'rgba(45,22,8,0.88)', '#ffd166', 1.5);
  txt(ctx, '💡 ' + hint, 640, 83.5, { size: 14, color: '#fff3d6', weight: 800, max: w - 20 });
}

function drawToast(ctx) {
  const tt = G.toast; if (!tt) return;
  const a = clamp(tt.t / 0.35, 0, 1);
  setFont(ctx, 17, 800);
  const w = ctx.measureText(tt.text).width + 44;
  ctx.globalAlpha = a;
  box(ctx, 640 - w / 2, 386, w, 36, 18, 'rgba(30,14,5,0.9)', tt.color || '#ffd166', 2);
  txt(ctx, tt.text, 640, 405, { size: 17, color: '#fff3d6', weight: 800 });
  ctx.globalAlpha = 1;
}

function drawIntro(ctx) {
  if (G.introT <= 0 || G.mode !== 'playing') return;
  const a = clamp(G.introT / 0.6, 0, 1) * clamp((3 - G.introT) / 0.3, 0, 1);
  ctx.globalAlpha = a;
  box(ctx, 390, 170, 500, 150, 20, 'rgba(45,22,8,0.92)', '#ffd166', 3);
  txt(ctx, `DAY ${G.day}`, 640, 215, { size: 44, color: '#ffd166', weight: 900, stroke: '#2a1408', lw: 6 });
  const ev = EVENTS[G.event];
  txt(ctx, ev.name ? `${ev.name}!` : 'Dukaan khul gayi! Shop is open!', 640, 260, { size: 19, color: '#fff3d6', weight: 800 });
  txt(ctx, ev.name ? ev.desc : 'Brew fast, serve right, earn those tips.', 640, 290, { size: 14, color: '#e9c99a', weight: 600, max: 470 });
  ctx.globalAlpha = 1;
}

function drawParticles(ctx, layer) {
  for (const p of G.particles) {
    if (p.layer !== layer) continue;
    const a = p.life / p.max;
    switch (p.type) {
      case 'steam': ctx.globalAlpha = a * 0.35; circ(ctx, p.x, p.y, p.size * (1.8 - a), '#ffffff'); break;
      case 'smoke': ctx.globalAlpha = a * 0.55; circ(ctx, p.x, p.y, p.size * (2 - a), '#3d3d3d'); break;
      case 'spark': ctx.globalAlpha = a; starPath(ctx, p.x, p.y, p.size * (0.5 + a * 0.5)); ctx.fillStyle = p.color || '#ffd166'; ctx.fill(); break;
      case 'drop': ctx.globalAlpha = a; circ(ctx, p.x, p.y, p.size, p.color); break;
      case 'note': ctx.globalAlpha = a; txt(ctx, '♪', p.x, p.y, { size: 20, color: '#fff3d6', stroke: '#3b1f0e', lw: 3 }); break;
    }
  }
  ctx.globalAlpha = 1;
}

function drawFloaters(ctx) {
  for (const f of G.floaters) {
    const a = clamp(f.life / 0.4, 0, 1);
    ctx.globalAlpha = a;
    txt(ctx, f.text, f.x, f.y, { size: f.size || 22, color: f.color, stroke: '#2a1408', lw: 5, weight: 900 });
  }
  ctx.globalAlpha = 1;
}

function drawHeld(ctx, t) {
  if (!G.held || G.mode !== 'playing') return;
  const p = G.pointer;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 8;
  if (G.held.kind === 'cup') {
    const cup = G.tray[G.held.slot];
    if (cup) drawCup(ctx, p.x, p.y + 26, cup, 1.05, t, true);
  } else {
    drawSnackIcon(ctx, G.held.snack, p.x, p.y, 1.1);
  }
  ctx.restore();
}

// ---------------------------------------------------------------------
//  Main render
// ---------------------------------------------------------------------
function render(ctx, t) {
  const h = displayHour();
  const dk = darknessAt(h);
  const rain = G.event === 'rain' && G.mode !== 'menu';
  drawSky(ctx, h, rain, t);
  drawSkyline(ctx, h, rain);
  drawStreet(ctx, t);
  const lanes = [...G.vehicles].sort((a, b) => a.y - b.y);
  for (const v of lanes) drawVehicle(ctx, v, t);
  drawNightLights(ctx, dk, t);
  drawRain(ctx);
  drawParticles(ctx, 'back');
  drawStallBack(ctx, t);

  const cs = [...G.customers].sort((a, b) => (a.state === 'wait') - (b.state === 'wait'));
  for (const c of cs) drawCustomer(ctx, c, t);

  drawCounter(ctx);
  for (let i = 0; i < 3; i++) drawStove(ctx, i, t);
  drawTray(ctx, t);
  drawIngredients(ctx);
  drawSnacks(ctx);
  drawBin(ctx, t);
  drawWorkLight(ctx, dk);
  drawParticles(ctx, 'front');

  for (const c of G.customers) if (c.state === 'wait') drawOrderBubble(ctx, c, t);
  for (const c of G.customers) drawSpeech(ctx, c);

  drawAwning(ctx, t, dk);
  drawHUD(ctx, t);
  drawFloaters(ctx);
  if (G.mode === 'playing') { drawHint(ctx); drawToast(ctx); drawIntro(ctx); }
  drawHeld(ctx, t);
}
