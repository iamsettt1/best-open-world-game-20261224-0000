// terrain-render.js — ground, biomes, sea/lake/river, the golden Lantern Road,
// fields, dunes, mesas and snowfields.
import { VIEW_W, VIEW_H, SQUASH, clamp, hash2 } from './config.js';
import { BIOMES, ROADS, RIVER, LAKE, SEA_Y } from './world-data.js';

// Project world -> screen for a camera {x,y,scale}.
export function projector(cam) {
  return {
    x: (wx) => (wx - cam.x) * cam.scale + VIEW_W / 2,
    y: (wy) => (wy - cam.y) * cam.scale * SQUASH + VIEW_H / 2,
    s: cam.scale,
  };
}
export function visible(cam, wx, wy, pad = 260) {
  const p = projector(cam);
  const sx = p.x(wx), sy = p.y(wy);
  return sx > -pad && sx < VIEW_W + pad && sy > -pad && sy < VIEW_H + pad;
}

function ellipse(ctx, p, cx, cy, rx, ry, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(p.x(cx), p.y(cy), rx * p.s, ry * p.s * SQUASH, 0, 0, 6.29);
  ctx.fill();
}
function polyline(ctx, p, line, width, color, dash) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width * p.s;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.setLineDash(dash || []);
  ctx.beginPath();
  line.forEach(([x, y], i) => (i ? ctx.lineTo(p.x(x), p.y(y)) : ctx.moveTo(p.x(x), p.y(y))));
  ctx.stroke();
  ctx.setLineDash([]);
}

export function drawTerrain(ctx, cam, t) {
  const p = projector(cam);
  // base grass with a soft vertical light falloff
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, '#86c05f'); g.addColorStop(1, '#6cab4e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  for (const b of BIOMES) { // soft-edged biome wash, no hard ellipse rim
    ctx.globalAlpha = 0.34; ellipse(ctx, p, b.x, b.y, b.rx * 1.07, b.ry * 1.07, b.color);
    ctx.globalAlpha = 0.55; ellipse(ctx, p, b.x, b.y, b.rx, b.ry, b.color);
    ctx.globalAlpha = 0.85; ellipse(ctx, p, b.x, b.y, b.rx * 0.9, b.ry * 0.9, b.color);
    ctx.globalAlpha = 1;
  }
  ellipse(ctx, p, 3300, 1400, 760, 470, '#8fbf6a'); // lake meadow ring

  // farmland patchwork (west)
  const crops = ['#e5c95c', '#9cc45e', '#c9a44a', '#7fb069', '#e8d98a', '#a8c45e'];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
    const wx = 780 + c * 360, wy = 2520 + r * 300;
    if (!visible(cam, wx + 170, wy + 140, 420)) continue;
    ctx.fillStyle = crops[(r * 4 + c) % crops.length];
    ctx.fillRect(p.x(wx), p.y(wy), 340 * p.s, 280 * p.s * SQUASH);
    ctx.strokeStyle = 'rgba(90,70,30,0.35)'; ctx.lineWidth = 2;
    for (let i = 1; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(p.x(wx), p.y(wy + i * 46));
      ctx.lineTo(p.x(wx + 340), p.y(wy + i * 46));
      ctx.stroke();
    }
  }
  // desert dunes + canyon mesas (east)
  ctx.strokeStyle = 'rgba(196,150,80,0.55)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    const wx = 4700 + hash2(i, 21) * 1550, wy = 1750 + hash2(i, 22) * 1650;
    if (!visible(cam, wx, wy, 320)) continue;
    ctx.beginPath();
    ctx.arc(p.x(wx), p.y(wy), (90 + hash2(i, 23) * 110) * p.s, 3.4, 5.9);
    ctx.stroke();
  }
  for (const [mx, my, mw, mh] of [[4920, 2050, 520, 210], [5850, 2150, 620, 260], [5300, 3050, 480, 190], [6100, 2900, 520, 230]]) {
    if (!visible(cam, mx, my, 520)) continue;
    const x = p.x(mx), y = p.y(my), w = mw * p.s, h = mh * p.s;
    ctx.fillStyle = '#b06a42';
    ctx.beginPath();
    ctx.moveTo(x - w / 2, y); ctx.lineTo(x - w * 0.34, y - h); ctx.lineTo(x + w * 0.34, y - h); ctx.lineTo(x + w / 2, y);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c97e50';
    ctx.beginPath();
    ctx.moveTo(x - w * 0.34, y - h); ctx.lineTo(x + w * 0.34, y - h); ctx.lineTo(x + w * 0.42, y - h * 0.72); ctx.lineTo(x - w * 0.42, y - h * 0.72);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(90,45,25,0.35)';
    ctx.fillRect(x - w * 0.4, y - h * 0.45, w * 0.8, h * 0.1);
    ctx.fillRect(x - w * 0.46, y - h * 0.2, w * 0.92, h * 0.09);
    ctx.fillStyle = '#e0a468'; // sunlit flat top with scrub dots
    ctx.beginPath(); ctx.ellipse(x, y - h, w * 0.34, h * 0.1, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = 'rgba(120,70,40,0.5)';
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.ellipse(x + (hash2(mx, i) - 0.5) * w * 0.55, y - h + (hash2(i, my) - 0.5) * h * 0.12, 7, 3.4, 0, 0, 6.29);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(90,45,25,0.4)'; ctx.lineWidth = 3;
    for (let i = 0; i < 5; i++) { // cliff cracks
      const cx2 = x + (hash2(my, i + 9) - 0.5) * w * 0.7;
      ctx.beginPath(); ctx.moveTo(cx2, y - h * 0.68); ctx.lineTo(cx2 + 8, y - h * 0.3); ctx.stroke();
    }
  }
  // snowfield sparkle + pine-forest floor shading
  ellipse(ctx, p, 5550, 650, 1050, 780, 'rgba(244,248,251,0.92)');
  ellipse(ctx, p, 950, 950, 1180, 970, 'rgba(52,110,58,0.55)');

  // ground speckle / grass tufts (deterministic grid hash)
  const step = 90;
  const x0 = Math.floor((cam.x - VIEW_W / 2 / p.s) / step) * step;
  const y0 = Math.floor((cam.y - VIEW_H / 2 / p.s / SQUASH) / step) * step;
  for (let wx = x0; wx < x0 + VIEW_W / p.s + step; wx += step)
    for (let wy = y0; wy < y0 + VIEW_H / p.s / SQUASH + step; wy += step) {
      const h = hash2(wx, wy);
      if (h < 0.45 || wy > SEA_Y) continue;
      const sx = p.x(wx + h * 60), sy = p.y(wy + hash2(wy, wx) * 60);
      ctx.strokeStyle = h > 0.8 ? 'rgba(255,244,180,0.5)' : 'rgba(46,96,44,0.4)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx, sy); ctx.lineTo(sx - 3, sy - 7);
      ctx.moveTo(sx + 3, sy); ctx.lineTo(sx + 5, sy - 8);
      ctx.stroke();
    }

  drawWater(ctx, cam, t);
  drawRoads(ctx, cam, t);
}

function drawWater(ctx, cam, t) {
  const p = projector(cam);
  // sea (south) with animated wave scallops + sun glitter
  const seaTop = p.y(SEA_Y);
  if (seaTop < VIEW_H) {
    const g = ctx.createLinearGradient(0, seaTop, 0, VIEW_H);
    g.addColorStop(0, '#3aa7c9'); g.addColorStop(1, '#1d6f9e');
    ctx.fillStyle = g;
    ctx.fillRect(0, seaTop, VIEW_W, VIEW_H - seaTop);
    ctx.fillStyle = '#f0dfae';
    ctx.fillRect(0, seaTop - 7, VIEW_W, 9);
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (let row = 0; row < 4; row++)
      for (let i = 0; i < 16; i++) {
        const sx = ((i * 173 + row * 61 + Math.sin(t * 0.9 + i) * 14) % (VIEW_W + 120)) - 60;
        const sy = seaTop + 26 + row * 42;
        if (sy > VIEW_H - 8) continue;
        ctx.beginPath(); ctx.arc(sx, sy, 22, 3.5, 5.9); ctx.stroke();
      }
    // little sailboats
    for (const [bx, by, ph] of [[2250, 4180, 0], [3600, 4260, 2], [1500, 4300, 4]]) {
      if (!visible(cam, bx, by, 200)) continue;
      const x = p.x(bx), y = p.y(by) + Math.sin(t * 1.4 + ph) * 3;
      ctx.fillStyle = '#7a4a2e';
      ctx.beginPath(); ctx.moveTo(x - 34, y); ctx.lineTo(x + 34, y); ctx.lineTo(x + 22, y + 13); ctx.lineTo(x - 22, y + 13); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff6e0';
      ctx.beginPath(); ctx.moveTo(x, y - 52); ctx.lineTo(x, y - 4); ctx.lineTo(x + 30, y - 4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd9a0';
      ctx.beginPath(); ctx.moveTo(x - 3, y - 44); ctx.lineTo(x - 3, y - 4); ctx.lineTo(x - 24, y - 4); ctx.closePath(); ctx.fill();
    }
  }
  // lake
  ellipse(ctx, p, LAKE.x, LAKE.y, LAKE.rx + 26, LAKE.ry + 20, '#e8d9a8');
  ellipse(ctx, p, LAKE.x, LAKE.y, LAKE.rx, LAKE.ry, '#3f9fc4');
  ellipse(ctx, p, LAKE.x - 90, LAKE.y - 40, LAKE.rx * 0.62, LAKE.ry * 0.6, 'rgba(140,220,240,0.5)');
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 2.5;
  for (let i = 0; i < 7; i++) {
    const wx = LAKE.x - 380 + hash2(i, 31) * 760, wy = LAKE.y - 170 + hash2(i, 32) * 340;
    ctx.beginPath(); ctx.arc(p.x(wx), p.y(wy), 18 + (i % 3) * 8, 3.5, 5.9); ctx.stroke();
  }
  // river
  polyline(ctx, p, RIVER, 168, '#e8d9a8');
  polyline(ctx, p, RIVER, 138, '#3f9fc4');
  polyline(ctx, p, RIVER, 60, 'rgba(150,225,245,0.65)');
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 3; ctx.setLineDash([16, 30]);
  ctx.lineDashOffset = -t * 46;
  ctx.beginPath();
  RIVER.forEach(([x, y], i) => (i ? ctx.lineTo(p.x(x), p.y(y)) : ctx.moveTo(p.x(x), p.y(y))));
  ctx.stroke(); ctx.setLineDash([]);
}

function drawRoads(ctx, cam, t) {
  const p = projector(cam);
  for (const road of ROADS) {
    polyline(ctx, p, road, 104, 'rgba(122,92,52,0.55)');
    polyline(ctx, p, road, 88, '#dec493');
    polyline(ctx, p, road, 62, '#ecd9a8');
  }
  // golden dashed route thread down the middle of every road
  ctx.save();
  ctx.shadowColor = 'rgba(255,180,60,0.8)'; ctx.shadowBlur = 7;
  for (const road of ROADS) polyline(ctx, p, road, 7, '#ffb62e', [20, 16]);
  ctx.restore();
  // stepping-stone speckle on roads
  for (const road of ROADS)
    for (let i = 0; i + 1 < road.length; i++) {
      const [ax, ay] = road[i], [bx, by] = road[i + 1];
      for (let k = 0; k < 7; k++) {
        const tt = (k + hash2(i * 9 + k, road.length)) / 7;
        const wx = ax + (bx - ax) * tt + (hash2(k, i) - 0.5) * 56;
        const wy = ay + (by - ay) * tt + (hash2(i, k) - 0.5) * 56;
        if (!visible(cam, wx, wy, 60)) continue;
        ctx.fillStyle = 'rgba(160,128,78,0.5)';
        ctx.beginPath(); ctx.ellipse(p.x(wx), p.y(wy), 7 * p.s + 2, 4 * p.s + 1.5, 0, 0, 6.29); ctx.fill();
      }
    }
}
export { clamp };
