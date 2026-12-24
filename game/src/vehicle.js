// vehicle.js — the sail-cart: a wind trike you can enter (E), drive fast along
// the Lantern Road (or anywhere), and park. Dust trail, billowing sail, headlight.
import { clamp } from './config.js';
import { projector } from './terrain-render.js';
import { shadow } from './entities.js';
import { distToRoad } from './world-data.js';

export function makeVehicle(x, y, angle = -0.5) {
  return { x, y, angle, speed: 0, wheel: 0, occupied: false, dust: [] };
}

// input: {throttle -1..1, steer -1..1}; roads are faster than rough ground.
// speedMul > 1 once sail patches are crafted at a campfire.
export function updateVehicle(v, input, dt, speedMul = 1) {
  const onRoad = distToRoad(v.x, v.y) < 70;
  const top = (onRoad ? 980 : 640) * speedMul;
  const accel = input.throttle > 0 ? 620 : input.throttle < 0 ? -520 : 0;
  v.speed += accel * dt;
  v.speed -= v.speed * (input.throttle ? 0.22 : 0.85) * dt; // drag / coast-down
  v.speed = clamp(v.speed, -260, top);
  if (Math.abs(v.speed) < 4 && !input.throttle) v.speed = 0;
  const grip = clamp(Math.abs(v.speed) / 420, 0, 1);
  v.angle += input.steer * 1.85 * grip * dt * (v.speed < 0 ? -1 : 1);
  v.x += Math.cos(v.angle) * v.speed * dt;
  v.y += Math.sin(v.angle) * v.speed * dt;
  v.wheel += (v.speed * dt) / 26;
  if (Math.abs(v.speed) > 240) {
    v.dust.push({ x: v.x - Math.cos(v.angle) * 60, y: v.y - Math.sin(v.angle) * 60, age: 0, r: 12 + Math.random() * 14 });
    if (v.dust.length > 90) v.dust.shift();
  }
  for (const d of v.dust) { d.age += dt; d.r += dt * 46; d.y -= dt * 26; }
  v.dust = v.dust.filter((d) => d.age < 1.15);
  return onRoad;
}

export function drawVehicle(ctx, cam, v, t, night, driver) {
  const p = projector(cam);
  const x = p.x(v.x), y = p.y(v.y), s = p.s * 1.4;
  // dust behind (screen space, soft)
  for (const d of v.dust) {
    ctx.fillStyle = `rgba(232,210,170,${0.52 * (1 - d.age / 1.15)})`;
    ctx.beginPath(); ctx.ellipse(p.x(d.x), p.y(d.y) - 8, d.r * p.s, d.r * 0.55 * p.s, 0, 0, 6.29); ctx.fill();
  }
  shadow(ctx, x, y + 6 * s, 74 * s, 20 * s);
  if (Math.abs(v.speed) > 480) { // speed streaks trailing the sail
    ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineCap = 'round';
    for (let i = 0; i < 7; i++) {
      const back = 90 + i * 34, off = (i % 3 - 1) * 30;
      const sx2 = x - Math.cos(v.angle) * back * p.s - Math.sin(v.angle) * off;
      const sy2 = y - 70 * p.s - Math.sin(v.angle) * back * p.s * 0.74 + Math.cos(v.angle) * off * 0.5;
      ctx.lineWidth = 3.4 - i * 0.3;
      ctx.beginPath(); ctx.moveTo(sx2, sy2);
      ctx.lineTo(sx2 - Math.cos(v.angle) * 62, sy2 - Math.sin(v.angle) * 30);
      ctx.stroke();
    }
  }
  const face = Math.cos(v.angle) >= 0 ? 1 : -1;
  const lean = clamp(Math.sin(v.angle) * 0.1, -0.1, 0.1);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(face, 1);
  ctx.rotate(lean * face);
  // headlight cone at night
  if (night > 0.18) {
    const g = ctx.createLinearGradient(52 * s, -26 * s, 330 * s, -10 * s);
    g.addColorStop(0, `rgba(255,225,150,${0.5 * night})`); g.addColorStop(1, 'rgba(255,225,150,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(52 * s, -30 * s); ctx.lineTo(340 * s, -64 * s); ctx.lineTo(340 * s, 44 * s); ctx.lineTo(52 * s, -16 * s);
    ctx.closePath(); ctx.fill();
  }
  // wheels (two big rear, one front) with spokes
  for (const [wx, wr] of [[-46, 25], [50, 19]]) {
    ctx.fillStyle = '#3a2f28';
    ctx.beginPath(); ctx.arc(wx * s, -wr * s + 4 * s, wr * s, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 3.4 * s;
    for (let i = 0; i < 4; i++) {
      const a = v.wheel + (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(wx * s - Math.cos(a) * (wr - 4) * s, (-wr + 4) * s - Math.sin(a) * (wr - 4) * s);
      ctx.lineTo(wx * s + Math.cos(a) * (wr - 4) * s, (-wr + 4) * s + Math.sin(a) * (wr - 4) * s);
      ctx.stroke();
    }
    ctx.fillStyle = '#8a6420';
    ctx.beginPath(); ctx.arc(wx * s, (-wr + 4) * s, 6 * s, 0, 6.29); ctx.fill();
  }
  // wooden hull
  ctx.fillStyle = '#a9744a';
  ctx.beginPath();
  ctx.moveTo(-66 * s, -34 * s); ctx.lineTo(58 * s, -34 * s); ctx.lineTo(74 * s, -52 * s);
  ctx.lineTo(62 * s, -22 * s); ctx.lineTo(-52 * s, -16 * s); ctx.lineTo(-70 * s, -24 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c98d5a';
  ctx.beginPath();
  ctx.moveTo(-66 * s, -34 * s); ctx.lineTo(58 * s, -34 * s); ctx.lineTo(74 * s, -52 * s); ctx.lineTo(-52 * s, -52 * s);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,58,32,0.55)'; ctx.lineWidth = 2.2 * s;
  for (const dy of [-28, -40]) { ctx.beginPath(); ctx.moveTo(-60 * s, dy * s); ctx.lineTo(64 * s, dy * s); ctx.stroke(); }
  ctx.fillStyle = '#d84a3a'; ctx.fillRect(-66 * s, -56 * s, 128 * s, 6 * s);
  // seat + crates + rolled map
  ctx.fillStyle = '#6d4a2c'; ctx.fillRect(-30 * s, -64 * s, 34 * s, 12 * s);
  ctx.fillStyle = '#b8834f'; ctx.fillRect(-62 * s, -66 * s, 26 * s, 24 * s);
  ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 2.4 * s; ctx.strokeRect(-62 * s, -66 * s, 26 * s, 24 * s);
  ctx.fillStyle = '#f3e2b8';
  ctx.beginPath(); ctx.ellipse(30 * s, -56 * s, 18 * s, 6 * s, -0.25, 0, 6.29); ctx.fill();
  // mast + billowing sail with sun emblem
  const speedK = clamp(Math.abs(v.speed) / 900, 0, 1);
  const billow = (14 + speedK * 30 + Math.sin(t * 3.2) * 4) * s;
  ctx.strokeStyle = '#6d4a2c'; ctx.lineWidth = 6 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(6 * s, -50 * s); ctx.lineTo(6 * s, -196 * s); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(6 * s, -70 * s); ctx.lineTo(-58 * s, -58 * s); ctx.stroke();
  const sailGrad = ctx.createLinearGradient(0, -196 * s, 0, -60 * s);
  sailGrad.addColorStop(0, '#fff8e6'); sailGrad.addColorStop(1, '#f3ddae');
  ctx.fillStyle = sailGrad;
  ctx.beginPath();
  ctx.moveTo(10 * s, -194 * s);
  ctx.quadraticCurveTo((52 + billow / s) * s, -140 * s, 12 * s, -72 * s);
  ctx.lineTo(-54 * s, -62 * s);
  ctx.quadraticCurveTo(-30 * s, -140 * s, 10 * s, -194 * s);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(160,120,70,0.7)'; ctx.lineWidth = 2.4 * s; ctx.stroke();
  ctx.strokeStyle = 'rgba(216,74,58,0.85)'; ctx.lineWidth = 4 * s;
  ctx.beginPath(); ctx.arc(-8 * s + billow * 0.35, -132 * s, 19 * s, 0, 6.29); ctx.stroke();
  ctx.fillStyle = '#ffc94d';
  ctx.beginPath(); ctx.arc(-8 * s + billow * 0.35, -132 * s, 10 * s, 0, 6.29); ctx.fill();
  // pennant
  ctx.fillStyle = '#d84a3a';
  ctx.beginPath();
  ctx.moveTo(6 * s, -196 * s);
  ctx.lineTo((44 + Math.sin(t * 9) * 6) * s, -188 * s);
  ctx.lineTo(6 * s, -178 * s);
  ctx.closePath(); ctx.fill();
  // front lantern
  ctx.fillStyle = '#ffb347';
  ctx.beginPath(); ctx.arc(66 * s, -58 * s, 8 * s, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath(); ctx.arc(66 * s, -58 * s, 4 * s, 0, 6.29); ctx.fill();
  ctx.restore();
  // driver seated (drawn un-flipped via character art at seat position)
  if (driver) {
    driver.x = v.x - Math.cos(v.angle) * 14;
    driver.y = v.y - 6;
    driver.face = face;
    driver.moving = false;
  }
}
