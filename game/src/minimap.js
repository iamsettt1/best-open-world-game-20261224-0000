// minimap.js — corner minimap and the full parchment map (M). Both draw the
// same geography as the world: biomes, sea, lake, river, golden road, landmarks.
import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, roundRect, clamp } from './config.js';
import { BIOMES, ROADS, RIVER, LAKE, SEA_Y, LANDMARKS, SHRINES, LANTERN_ISLE } from './world-data.js';
import { MARKETS, marketById, goodById, EVENT_KINDS } from './systems.js';

function mapProjector(x, y, w, h) {
  return { x: (wx) => x + (wx / WORLD_W) * w, y: (wy) => y + (wy / WORLD_H) * h, sx: w / WORLD_W, sy: h / WORLD_H };
}
function drawGeography(ctx, x, y, w, h, parchment) {
  const p = mapProjector(x, y, w, h);
  ctx.fillStyle = parchment ? '#c3d69a' : '#79b657';
  ctx.fillRect(x, y, w, h);
  for (const b of BIOMES) {
    ctx.fillStyle = b.color;
    ctx.beginPath();
    ctx.ellipse(p.x(b.x), p.y(b.y), b.rx * 0.78 * p.sx, b.ry * 0.78 * p.sy, 0, 0, 6.29);
    ctx.fill();
  }
  // texture: forest dots, peak triangles, dune arcs (deterministic)
  const hash = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
  ctx.fillStyle = 'rgba(38,96,52,0.55)';
  for (let i = 0; i < 90; i++) {
    const wx = 250 + hash(i, 1) * 2100, wy = 250 + hash(i, 2) * 1900;
    ctx.beginPath(); ctx.arc(p.x(wx), p.y(wy), Math.max(1.6, 34 * p.sx), 0, 6.29); ctx.fill();
  }
  ctx.fillStyle = 'rgba(120,140,160,0.8)';
  for (let i = 0; i < 14; i++) {
    const wx = 4950 + hash(i, 3) * 1250, wy = 220 + hash(i, 4) * 950, r = Math.max(4, 90 * p.sx);
    ctx.beginPath();
    ctx.moveTo(p.x(wx) - r, p.y(wy) + r * 0.7); ctx.lineTo(p.x(wx), p.y(wy) - r); ctx.lineTo(p.x(wx) + r, p.y(wy) + r * 0.7);
    ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(180,130,70,0.65)'; ctx.lineWidth = Math.max(1.4, 22 * p.sx); ctx.lineCap = 'round';
  for (let i = 0; i < 16; i++) {
    const wx = 4750 + hash(i, 5) * 1500, wy = 1800 + hash(i, 6) * 1500;
    ctx.beginPath(); ctx.arc(p.x(wx), p.y(wy), Math.max(5, 110 * p.sx), 3.5, 5.9); ctx.stroke();
  }
  ctx.fillStyle = '#3f9fc4'; // sea + lake + river
  ctx.fillRect(x, p.y(SEA_Y), w, y + h - p.y(SEA_Y));
  // Lantern Isle in the sea: sand rim, grass heart, lantern dot
  ctx.fillStyle = '#e8c98a';
  ctx.beginPath();
  ctx.ellipse(p.x(LANTERN_ISLE.x), p.y(LANTERN_ISLE.y), (LANTERN_ISLE.rx + 30) * p.sx, (LANTERN_ISLE.ry + 26) * p.sy, 0, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = '#79b657';
  ctx.beginPath();
  ctx.ellipse(p.x(LANTERN_ISLE.x), p.y(LANTERN_ISLE.y), LANTERN_ISLE.rx * 0.82 * p.sx, LANTERN_ISLE.ry * 0.8 * p.sy, 0, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = '#ffb347'; ctx.strokeStyle = '#8a5a10'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(p.x(LANTERN_ISLE.x - 26), p.y(LANTERN_ISLE.y - 60), Math.max(2.6, 34 * p.sx), 0, 6.29); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(p.x(LAKE.x), p.y(LAKE.y), LAKE.rx * p.sx, LAKE.ry * p.sy, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#3f9fc4'; ctx.lineWidth = Math.max(2, 120 * p.sx); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath();
  RIVER.forEach(([rx, ry], i) => (i ? ctx.lineTo(p.x(rx), p.y(ry)) : ctx.moveTo(p.x(rx), p.y(ry))));
  ctx.stroke();
  // golden road
  for (const road of ROADS) {
    ctx.strokeStyle = '#a97c50'; ctx.lineWidth = Math.max(2.4, 90 * p.sx);
    ctx.beginPath();
    road.forEach(([rx, ry], i) => (i ? ctx.lineTo(p.x(rx), p.y(ry)) : ctx.moveTo(p.x(rx), p.y(ry))));
    ctx.stroke();
    ctx.strokeStyle = '#ffc94d'; ctx.lineWidth = Math.max(1.2, 26 * p.sx);
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    road.forEach(([rx, ry], i) => (i ? ctx.lineTo(p.x(rx), p.y(ry)) : ctx.moveTo(p.x(rx), p.y(ry))));
    ctx.stroke(); ctx.setLineDash([]);
  }
  return p;
}
function drawMarkers(ctx, p, state, big) {
  for (const s of SHRINES) {
    const lit = state.quest.lit.has(s.id);
    ctx.fillStyle = lit ? '#ffb62e' : 'rgba(90,90,100,0.85)';
    ctx.strokeStyle = '#5a3d10'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(p.x(s.x), p.y(s.y), big ? 8 : 4.2, 0, 6.29); ctx.fill(); ctx.stroke();
    if (lit) {
      ctx.fillStyle = '#fff3c4';
      ctx.beginPath(); ctx.arc(p.x(s.x), p.y(s.y), big ? 3.6 : 2, 0, 6.29); ctx.fill();
    }
  }
  // task star with pulse
  const obj = state.objective;
  if (obj) {
    const pulse = 1 + Math.sin(state.t * 4) * 0.18;
    const sx = p.x(obj.x), sy = p.y(obj.y), R = (big ? 17 : 10) * pulse;
    ctx.fillStyle = '#ffcf3f'; ctx.strokeStyle = '#8a5a10'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * 6.283 - Math.PI / 2, r = i % 2 ? R * 0.45 : R;
      const px = sx + Math.cos(a) * r, py = sy + Math.sin(a) * r;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  // trade markets: little ⚖ coins; the in-demand market pulses gold
  if (state.sys) {
    for (const m of MARKETS) {
      const hot = state.sys.demand && state.sys.demand.marketId === m.id;
      ctx.fillStyle = hot ? '#ffcf3f' : 'rgba(255,246,224,0.92)';
      ctx.strokeStyle = '#8a5a10'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(p.x(m.x), p.y(m.y), (big ? 9 : 5.5) * (hot ? 1 + Math.sin(state.t * 5) * 0.22 : 1), 0, 6.29);
      ctx.fill(); ctx.stroke();
      if (big) {
        ctx.fillStyle = '#5a3d10'; ctx.font = '900 12px Georgia, serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('⚖', p.x(m.x), p.y(m.y) + 1);
      }
    }
    // active world event: pulsing orange ◆
    const ev = state.sys.event;
    if (ev) {
      const ex = p.x(ev.x), ey = p.y(ev.y);
      const R = (big ? 17 : 11) * (1 + Math.sin(state.t * 5) * 0.2);
      ctx.save(); ctx.translate(ex, ey); ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#ff8c3c'; ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 2.4;
      ctx.fillRect(-R * 0.72, -R * 0.72, R * 1.44, R * 1.44);
      ctx.strokeRect(-R * 0.72, -R * 0.72, R * 1.44, R * 1.44);
      ctx.restore();
      if (big) {
        ctx.font = '900 19px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(EVENT_KINDS[ev.kind].icon, ex, ey + 1);
      }
    }
  }
  // vehicle dot
  ctx.fillStyle = '#fff6e0'; ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(p.x(state.vehicle.x), p.y(state.vehicle.y), big ? 6 : 3.6, 0, 6.29); ctx.fill(); ctx.stroke();
  // sailboat: little white sail triangle, turned to its heading
  if (state.boat) {
    const bx = p.x(state.boat.x), by = p.y(state.boat.y), r = big ? 13 : 8;
    ctx.save(); ctx.translate(bx, by); ctx.rotate(state.boat.angle);
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#1f7a72'; ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(r, 0); ctx.lineTo(-r * 0.7, r * 0.55); ctx.lineTo(-r * 0.7, -r * 0.55);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath(); ctx.arc(-r * 0.25, 0, big ? 3 : 2, 0, 6.29); ctx.fill();
    ctx.restore();
  }
  // player arrow
  const px = p.x(state.player.x), py = p.y(state.player.y);
  const ang = state.sailing ? state.boat.angle : state.driving ? state.vehicle.angle : state.player.angle;
  ctx.save(); ctx.translate(px, py); ctx.rotate(ang);
  ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#14707e'; ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(big ? 15 : 10, 0); ctx.lineTo(big ? -10 : -7, big ? 8 : 5.5); ctx.lineTo(big ? -5 : -3.5, 0); ctx.lineTo(big ? -10 : -7, big ? -8 : -5.5);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}

export function drawMinimap(ctx, state) {
  const w = 264, h = 182, x = VIEW_W - w - 18, y = VIEW_H - h - 18;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 4;
  ctx.fillStyle = '#f3e2b8';
  roundRect(ctx, x - 7, y - 7, w + 14, h + 14, 16); ctx.fill();
  ctx.restore();
  ctx.save();
  roundRect(ctx, x, y, w, h, 11); ctx.clip();
  const p = drawGeography(ctx, x, y, w, h, false);
  // route line player -> task
  if (state.objective) {
    ctx.strokeStyle = 'rgba(255,120,40,0.95)'; ctx.lineWidth = 2.6; ctx.setLineDash([7, 6]);
    ctx.lineDashOffset = -state.t * 26;
    ctx.beginPath();
    ctx.moveTo(p.x(state.player.x), p.y(state.player.y));
    ctx.lineTo(p.x(state.objective.x), p.y(state.objective.y));
    ctx.stroke(); ctx.setLineDash([]);
  }
  drawMarkers(ctx, p, state, false);
  ctx.restore();
  ctx.strokeStyle = 'rgba(122,92,52,0.9)'; ctx.lineWidth = 2.4;
  roundRect(ctx, x - 7, y - 7, w + 14, h + 14, 16); ctx.stroke();
  ctx.fillStyle = 'rgba(243,226,184,0.94)';
  roundRect(ctx, x + 6, y + 6, 196, 26, 13); ctx.fill();
  ctx.strokeStyle = 'rgba(140,110,60,0.8)'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.fillStyle = '#5a4632';
  ctx.font = '800 14.5px Georgia, serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('AURELIA VALE · M = map', x + 16, y + 20);
  ctx.fillStyle = 'rgba(243,226,184,0.94)';
  ctx.beginPath(); ctx.arc(x + w - 22, y + 20, 15, 0, 6.29); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#8a3a2a'; ctx.font = '900 15px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('N↑', x + w - 22, y + 21);
}

export function drawFullMap(ctx, state) {
  ctx.fillStyle = 'rgba(24,30,26,0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const w = 1040, h = 594, x = (VIEW_W - w) / 2, y = 84;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 10;
  ctx.fillStyle = '#f3e2b8';
  roundRect(ctx, x - 16, y - 16, w + 32, h + 32, 22); ctx.fill();
  ctx.restore();
  ctx.save();
  roundRect(ctx, x, y, w, h, 14); ctx.clip();
  const p = drawGeography(ctx, x, y, w, h, true);
  // biome names
  ctx.fillStyle = 'rgba(70,58,36,0.75)';
  ctx.font = 'italic 700 19px Georgia, serif'; ctx.textAlign = 'center';
  for (const b of BIOMES) {
    if (b.name === 'Harbor Coast') continue;
    const dy = b.name === 'Volcano Isle' ? -64 : b.name === 'Snowpeak' ? 96 : 58;
    ctx.fillText(b.name, p.x(b.x), p.y(b.y) + dy);
  }
  ctx.font = 'italic 700 21px Georgia, serif';
  ctx.fillText('The Shimmering Sea', p.x(2050), p.y(4210));
  // route line
  if (state.objective) {
    ctx.strokeStyle = 'rgba(255,110,30,0.95)'; ctx.lineWidth = 4; ctx.setLineDash([12, 9]);
    ctx.lineDashOffset = -state.t * 40;
    ctx.beginPath();
    ctx.moveTo(p.x(state.player.x), p.y(state.player.y));
    ctx.lineTo(p.x(state.objective.x), p.y(state.objective.y));
    ctx.stroke(); ctx.setLineDash([]);
  }
  drawMarkers(ctx, p, state, true);
  // landmark labels with icons
  const icons = { lighthouse: '♜', town: '⌂', windmill: '✳', elder: '♣', waterfall: '≋', bridge: '⌒', castle: '♞', cave: '◆', observatory: '★', volcano: '▲', isle: '⛵' };
  for (const lm of LANDMARKS) {
    const lx = clamp(p.x(lm.x), x + 86, x + w - 86), ly = clamp(p.y(lm.y), y + 30, y + h - 18);
    ctx.font = '900 21px Georgia, serif';
    const tw = ctx.measureText(lm.name).width;
    ctx.fillStyle = 'rgba(255,248,228,0.92)';
    roundRect(ctx, lx - tw / 2 - 26, ly - 17, tw + 52, 34, 17); ctx.fill();
    ctx.strokeStyle = 'rgba(140,110,60,0.8)'; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.fillStyle = '#8a5a10'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(icons[lm.kind] || '•', lx - tw / 2 - 12, ly + 1);
    ctx.fillStyle = '#3d3120';
    ctx.fillText(lm.name, lx + 12, ly + 1);
  }
  ctx.restore();
  ctx.strokeStyle = '#a97c50'; ctx.lineWidth = 3.4;
  roundRect(ctx, x - 16, y - 16, w + 32, h + 32, 22); ctx.stroke();
  ctx.fillStyle = '#ffe9b8';
  ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 8;
  ctx.font = '900 34px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.fillText('✦  AURELIA VALE  ✦', VIEW_W / 2, 50);
  ctx.shadowBlur = 0;
  // legend
  const ly = y + h + 46;
  ctx.font = '700 18px Georgia, serif'; ctx.textAlign = 'left';
  const items = [['#ffcf3f', '★ task'], ['#ffb62e', '● lit shrine'], ['#ffffff', '➤ you'], ['#fff6e0', '⚖ market'], ['#ff8c3c', '◆ world event'], ['#bfe9ff', '⛵ sailboat']];
  let lx = 130;
  for (const [c, label] of items) {
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.arc(lx, ly - 6, 9, 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'rgba(90,70,40,0.7)'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = '#fff3d6';
    ctx.fillText(label, lx + 16, ly);
    lx += ctx.measureText(label).width + 54;
  }
  ctx.fillStyle = '#ffe9b8';
  ctx.font = '700 17px Georgia, serif'; ctx.textAlign = 'right';
  ctx.fillText('M / Esc — close', VIEW_W - 40, ly);
  // trade-route price hints: where each harbor good sells dearest
  if (state.sys) {
    const hot = state.sys.demand;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffcf3f';
    ctx.font = '900 17.5px Georgia, serif';
    ctx.fillText(
      `⚖ Buy at Harbor: Silk→Castle 64◉ · Spice→Volcano 52◉ · Timber→Observatory 30◉ · Salt→Observatory 19◉` +
      ` · 🔥 ${goodById(hot.goodId).name} ×1.5 at ${marketById(hot.marketId).name.replace(' Market', '')}`,
      VIEW_W / 2, ly + 32);
  }
}
