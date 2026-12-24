// npcs.js — the people of the Vale: wandering villagers with names, dialogue
// and little quest hooks (parcels, shop, sheep, lantern run).
import { labelPill, dist } from './config.js';
import { drawCharacter } from './player.js';
import { projector } from './terrain-render.js';

export function makeNpcState(npcs) {
  return npcs.map((n, i) => ({
    ...n, homeX: n.x, homeY: n.y, face: i % 2 ? -1 : 1, moving: false,
    walkPhase: i * 2.1, phase: i * 1.37, wanderT: 2 + i, tx: n.x, ty: n.y,
  }));
}
export function updateNpcs(list, dt, t) {
  for (const n of list) {
    n.wanderT -= dt;
    if (n.wanderT <= 0) {
      n.wanderT = 3 + Math.random() * 4;
      n.tx = n.homeX + (Math.random() - 0.5) * 260;
      n.ty = n.homeY + (Math.random() - 0.5) * 200;
    }
    const d = dist(n.x, n.y, n.tx, n.ty);
    if (d > 14) {
      const sp = 62 * dt;
      n.x += ((n.tx - n.x) / d) * sp;
      n.y += ((n.ty - n.y) / d) * sp;
      n.face = n.tx >= n.x ? 1 : -1;
      n.moving = true;
      n.walkPhase += dt * 8;
    } else n.moving = false;
  }
}
export function drawNpc(ctx, cam, n, t, night, hasQuest) {
  const p = projector(cam);
  if (p.x(n.x) < -90 || p.x(n.x) > 1370 || p.y(n.y) < -60 || p.y(n.y) > 880) return;
  drawCharacter(ctx, cam, n, t, { cloak: n.color, scarf: n.hat, scale: 1.12, night });
  const x = p.x(n.x), y = p.y(n.y);
  const lx = Math.max(104, Math.min(1176, x));
  labelPill(ctx, lx, y - 138 * p.s - 16, n.name, { size: 14.5, bg: 'rgba(58,44,30,0.82)' });
  if (hasQuest) {
    ctx.fillStyle = '#ffc94d';
    ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 2;
    const badgeX = lx + n.name.length * 4.4 + 26;
    ctx.beginPath(); ctx.arc(badgeX, y - 138 * p.s - 16, 13, 0, 6.29); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#5a3d10';
    ctx.font = '900 17px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('!', badgeX, y - 138 * p.s - 15);
  }
}
export function nearestNpc(list, px, py, radius = 200) {
  let best = null, bd = radius;
  for (const n of list) {
    const d = dist(px, py, n.x, n.y);
    if (d < bd) { bd = d; best = n; }
  }
  return best;
}
