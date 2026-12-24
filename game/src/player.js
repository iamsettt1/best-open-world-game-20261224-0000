// player.js — the lantern-keeper: movement, sprint/stamina and the character art.
import { clamp } from './config.js';
import { projector } from './terrain-render.js';
import { shadow } from './entities.js';

export function makePlayer(x, y) {
  return {
    x, y, vx: 0, vy: 0, face: 1, angle: -0.6, moving: false, speedNow: 0,
    walkPhase: 0, stamina: 100, maxStamina: 100, health: 100, coins: 25,
    clickTarget: null,
  };
}

// dir: {x,y} normalized wish direction; sprint held; dt seconds.
// drainMul < 1 while well-fed from a campfire-cooked meal.
export function updatePlayer(pl, dir, sprint, dt, drainMul = 1) {
  const wantSprint = sprint && pl.stamina > 1 && (dir.x || dir.y);
  const top = wantSprint ? 560 : 330;
  const accel = 2400;
  pl.vx += clamp(dir.x * top - pl.vx, -accel * dt, accel * dt);
  pl.vy += clamp(dir.y * top - pl.vy, -accel * dt, accel * dt);
  pl.x += pl.vx * dt;
  pl.y += pl.vy * dt;
  pl.speedNow = Math.hypot(pl.vx, pl.vy);
  pl.moving = pl.speedNow > 24;
  if (pl.moving) {
    pl.angle = Math.atan2(pl.vy, pl.vx);
    if (Math.abs(pl.vx) > 20) pl.face = pl.vx > 0 ? 1 : -1;
    pl.walkPhase += dt * (wantSprint ? 15 : 10.5);
  }
  if (wantSprint && pl.moving) pl.stamina = clamp(pl.stamina - 26 * drainMul * dt, 0, pl.maxStamina);
  else pl.stamina = clamp(pl.stamina + 17 * dt, 0, pl.maxStamina);
}

export function drawCharacter(ctx, cam, who, t, opts = {}) {
  const p = projector(cam);
  const x = p.x(who.x), y = p.y(who.y);
  const s = p.s * (opts.scale || 1.46); // hero reads big on screen
  const face = who.face || 1;
  const moving = who.moving;
  const bob = moving ? Math.abs(Math.sin(who.walkPhase || 0)) * 5 * s : Math.sin(t * 2 + (who.phase || 0)) * 1.6 * s;
  const swing = moving ? Math.sin(who.walkPhase || 0) * 13 * s : 0;
  shadow(ctx, x, y, 26 * s);
  const cloak = opts.cloak || '#14707e';
  const scarf = opts.scarf || '#d84a3a';
  // legs / boots
  ctx.strokeStyle = '#3a3f4a'; ctx.lineCap = 'round'; ctx.lineWidth = 8.5 * s;
  ctx.beginPath(); ctx.moveTo(x - 6 * s, y - 26 * s - bob * 0.4); ctx.lineTo(x - 6 * s + swing, y - 2 * s); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 7 * s, y - 26 * s - bob * 0.4); ctx.lineTo(x + 7 * s - swing, y - 2 * s); ctx.stroke();
  ctx.fillStyle = '#5a3d24';
  ctx.beginPath(); ctx.ellipse(x - 6 * s + swing + face * 3 * s, y - 2 * s, 8 * s, 4.4 * s, 0, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x + 7 * s - swing + face * 3 * s, y - 2 * s, 8 * s, 4.4 * s, 0, 0, 6.29); ctx.fill();
  // cloak body (flares when running)
  const flare = moving ? 6 * s : 0;
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(x - 17 * s - flare, y - 18 * s - bob);
  ctx.quadraticCurveTo(x - 19 * s, y - 58 * s - bob, x - 10 * s, y - 72 * s - bob);
  ctx.lineTo(x + 12 * s, y - 72 * s - bob);
  ctx.quadraticCurveTo(x + 20 * s, y - 56 * s - bob, x + 18 * s + flare, y - 18 * s - bob);
  ctx.quadraticCurveTo(x, y - 10 * s - bob, x - 17 * s - flare, y - 18 * s - bob);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.moveTo(x - 14 * s, y - 20 * s - bob);
  ctx.quadraticCurveTo(x - 16 * s, y - 56 * s - bob, x - 8 * s, y - 70 * s - bob);
  ctx.lineTo(x - 1 * s, y - 70 * s - bob);
  ctx.quadraticCurveTo(x - 5 * s, y - 44 * s - bob, x - 4 * s, y - 18 * s - bob);
  ctx.closePath(); ctx.fill();
  // belt + satchel
  ctx.fillStyle = '#7a5230'; ctx.fillRect(x - 15 * s, y - 40 * s - bob, 31 * s, 6 * s);
  ctx.fillStyle = '#ffc94d'; ctx.fillRect(x - 3 * s, y - 40 * s - bob, 7 * s, 6 * s);
  ctx.fillStyle = '#a9744a';
  ctx.beginPath(); ctx.roundRect(x - face * 22 * s - 8 * s, y - 38 * s - bob, 16 * s, 15 * s, 4 * s); ctx.fill();
  // arm holding the lantern forward
  const handX = x + face * 24 * s, handY = y - 44 * s - bob + Math.sin(t * 3.1) * 2 * s;
  ctx.strokeStyle = cloak; ctx.lineWidth = 9 * s;
  ctx.beginPath(); ctx.moveTo(x + face * 10 * s, y - 64 * s - bob); ctx.lineTo(handX, handY); ctx.stroke();
  ctx.strokeStyle = cloak;
  ctx.beginPath(); ctx.moveTo(x - face * 11 * s, y - 64 * s - bob); ctx.lineTo(x - face * 18 * s + swing * 0.6, y - 40 * s - bob); ctx.stroke();
  // head, hood, face, scarf
  const headY = y - 88 * s - bob;
  ctx.fillStyle = cloak;
  ctx.beginPath(); ctx.arc(x, headY - 2 * s, 17.5 * s, 0, 6.29); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - 4 * s, headY - 18 * s); ctx.lineTo(x - face * 20 * s, headY - 4 * s); ctx.lineTo(x - 2 * s, headY + 4 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath(); ctx.arc(x + face * 3 * s, headY + 1 * s, 12.5 * s, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#5a3d24';
  ctx.beginPath(); ctx.arc(x + face * 2 * s, headY - 6 * s, 12 * s, Math.PI * 1.02, Math.PI * 1.98); ctx.fill();
  ctx.fillStyle = '#22303c';
  ctx.beginPath(); ctx.arc(x + face * 8 * s, headY + 1 * s, 2.1 * s, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#b8704f'; ctx.lineWidth = 1.8 * s;
  ctx.beginPath(); ctx.arc(x + face * 7 * s, headY + 6 * s, 4.4 * s, 0.15 * Math.PI, 0.75 * Math.PI); ctx.stroke();
  ctx.fillStyle = 'rgba(255,140,120,0.55)';
  ctx.beginPath(); ctx.arc(x + face * 11 * s, headY + 5 * s, 3.6 * s, 0, 6.29); ctx.fill();
  ctx.fillStyle = scarf;
  ctx.beginPath(); ctx.ellipse(x, y - 70 * s - bob, 14 * s, 6.5 * s, 0, 0, 6.29); ctx.fill();
  const flutter = Math.sin(t * 6 + (who.walkPhase || 0)) * 4 * s;
  ctx.beginPath();
  ctx.moveTo(x - face * 10 * s, y - 70 * s - bob);
  ctx.lineTo(x - face * (30 + (moving ? 12 : 0)) * s, y - 60 * s - bob + flutter);
  ctx.lineTo(x - face * 12 * s, y - 56 * s - bob);
  ctx.closePath(); ctx.fill();
  // the lantern itself + glow (lanternMul > 1 while crafted oil burns)
  drawHandLantern(ctx, handX, handY, s, t, opts.night || 0, opts.lanternMul || 1);
  return { x, y, handX, handY };
}
export function drawHandLantern(ctx, x, y, s, t, night, lanternMul = 1) {
  const flick = 0.9 + Math.sin(t * 8) * 0.1;
  const R = (night > 0.15 ? 120 : 56) * s * flick * lanternMul;
  const g = ctx.createRadialGradient(x, y + 12 * s, 2, x, y + 12 * s, R);
  g.addColorStop(0, `rgba(255,190,90,${0.55 + night * 0.3})`);
  g.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y + 12 * s, R, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#4a3423'; ctx.lineWidth = 2.6 * s;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 5 * s); ctx.stroke();
  ctx.fillStyle = '#ffb347';
  ctx.beginPath(); ctx.ellipse(x, y + 14 * s, 8.5 * s, 10.5 * s, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath(); ctx.ellipse(x, y + 13 * s, 4.6 * s, 6.4 * s, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#6d4a2c'; ctx.lineWidth = 2 * s;
  ctx.beginPath(); ctx.ellipse(x, y + 14 * s, 8.5 * s, 10.5 * s, 0, 0, 6.29); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - 8.5 * s, y + 14 * s); ctx.lineTo(x + 8.5 * s, y + 14 * s); ctx.stroke();
}
