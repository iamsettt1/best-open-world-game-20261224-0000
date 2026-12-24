// boat.js — Mira's sailboat: board it at the Harbor dock (E), raise sail with
// W, steer with A/D, and cross the Shimmering Sea (or thread the river up to
// the lake). The wind is real: downwind is fast, beating into it is slow, and
// a storm gust can shove the hull sideways. Wake, bow spray, stern lantern.
import { clamp } from './config.js';
import { projector } from './terrain-render.js';

// Wind direction is where the wind blows TOWARD. It veers slowly all day;
// a storm front piles on strength and hard gusts.
export function windAt(t, storm = 0) {
  const angle = 0.55 + Math.sin(t * 0.021) * 0.95 + Math.sin(t * 0.0073 + 2.1) * 0.5;
  const gust = storm > 0 ? (0.65 + 0.35 * Math.sin(t * 2.7) * Math.sin(t * 1.31 + 1.7)) : 0;
  const knots = 7.5 + Math.sin(t * 0.045 + 1.2) * 2.6 + storm * (11 + 7 * gust);
  return { angle, knots, gust: storm * gust };
}
export const COMPASS8 = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];
export function compassOf(angle) {
  const i = Math.round(((angle % (Math.PI * 2)) + Math.PI * 2) / (Math.PI / 4)) % 8;
  return COMPASS8[i];
}

export function makeBoat(x, y, angle = 0.35) {
  return { x, y, angle, speed: 0, sail: 0, occupied: false, wake: [], spray: [], heel: 0 };
}

// input: {throttle -1..1 (raise/lower sail), steer -1..1}
// canFloat(x,y): water test from world-data, so the hull grounds on shores.
export function updateBoat(b, input, dt, wind, storm = 0, canFloat = () => true, speedMul = 1) {
  b.sail = clamp(b.sail + input.throttle * dt * 0.85, 0, 1);
  // point of sail: 1 = running downwind, -1 = head to wind (slow, tacking)
  const point = Math.cos(b.angle - wind.angle);
  const efficiency = 0.34 + 0.66 * Math.pow((point + 1) / 2, 0.75);
  const top = (240 + wind.knots * 30) * efficiency * b.sail * speedMul; // sail patches help
  b.speed += clamp(top - b.speed, -340 * dt, 300 * dt) * (b.sail > 0.02 || b.speed > 0 ? 1 : 0);
  if (b.sail < 0.02) b.speed -= b.speed * 0.55 * dt; // coast down, sail furled
  b.speed = clamp(b.speed, 0, 1150);
  const steerage = clamp(Math.abs(b.speed) / 380, 0.12, 1);
  b.angle += input.steer * 1.35 * steerage * dt;
  b.heel += ((point * 0.5 + 0.5) * b.sail * clamp(b.speed / 800, 0, 1) - b.heel) * Math.min(1, dt * 2.2);

  // storm gusts shove the hull downwind even with the sail furled
  const drift = storm * wind.gust * 150;
  const vx = Math.cos(b.angle) * b.speed + Math.cos(wind.angle) * drift;
  const vy = Math.sin(b.angle) * b.speed + Math.sin(wind.angle) * drift;
  const nx = b.x + vx * dt, ny = b.y + vy * dt;
  if (canFloat(nx, ny)) { b.x = nx; b.y = ny; }
  else if (canFloat(nx, b.y)) { b.x = nx; b.speed *= 0.55; }        // scrape along shore
  else if (canFloat(b.x, ny)) { b.y = ny; b.speed *= 0.55; }
  else b.speed *= Math.max(0, 1 - dt * 3.2);                        // aground: bleed speed

  // wake: foam puffs astern + bow spray when moving well
  if (b.speed > 90) {
    b.wake.push({
      x: b.x - Math.cos(b.angle) * 78, y: b.y - Math.sin(b.angle) * 78,
      age: 0, r: 14 + b.speed * 0.02, a: b.angle,
    });
    if (b.wake.length > 110) b.wake.shift();
    if (b.speed > 430 && Math.random() < 0.75)
      b.spray.push({ x: b.x + Math.cos(b.angle) * 84, y: b.y + Math.sin(b.angle) * 84, age: 0, vx: (Math.random() - 0.5) * 90, vy: -60 - Math.random() * 70 });
  }
  for (const w of b.wake) { w.age += dt; w.r += dt * 58; }
  b.wake = b.wake.filter((w) => w.age < 1.7);
  for (const s of b.spray) { s.age += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 330 * dt; }
  b.spray = b.spray.filter((s) => s.age < 0.55);
  return { efficiency, knots: b.speed * 0.021 };
}

export function drawBoat(ctx, cam, b, t, night, wind) {
  const p = projector(cam);
  const x = p.x(b.x), y = p.y(b.y) + Math.sin(t * 1.7 + b.x * 0.01) * 2.6;
  const s = p.s * 1.5;
  // wake foam + V-wake, under the hull
  for (const w of b.wake) {
    const k = 1 - w.age / 1.7;
    ctx.fillStyle = `rgba(240,252,255,${0.5 * k})`;
    ctx.beginPath();
    ctx.ellipse(p.x(w.x), p.y(w.y), w.r * p.s, w.r * 0.42 * p.s, 0, 0, 6.29);
    ctx.fill();
  }
  if (b.speed > 200) {
    ctx.strokeStyle = `rgba(255,255,255,${clamp(b.speed / 1400, 0, 0.55)})`;
    ctx.lineWidth = 3.2; ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      const a = b.angle + Math.PI + side * 0.42;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(b.angle) * 60 * p.s, y + Math.sin(b.angle) * 44 * p.s);
      ctx.lineTo(x + Math.cos(a) * 300 * p.s, y + Math.sin(a) * 220 * p.s);
      ctx.stroke();
    }
  }
  const face = Math.cos(b.angle) >= 0 ? 1 : -1;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(face, 1);
  ctx.rotate(clamp(Math.sin(b.angle) * 0.07, -0.07, 0.07) * face + b.heel * 0.05 * face);
  // hull reflection / waterline shadow
  ctx.fillStyle = 'rgba(18,70,95,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 16 * s, 92 * s, 17 * s, 0, 0, 6.29); ctx.fill();
  // hull: warm planks, teal stripe, raised bow
  ctx.fillStyle = '#8a5a34';
  ctx.beginPath();
  ctx.moveTo(-88 * s, -26 * s); ctx.lineTo(66 * s, -26 * s);
  ctx.quadraticCurveTo(98 * s, -34 * s, 104 * s, -52 * s); // bow curls up
  ctx.quadraticCurveTo(88 * s, -8 * s, 58 * s, 8 * s);
  ctx.quadraticCurveTo(0, 24 * s, -62 * s, 8 * s);
  ctx.quadraticCurveTo(-90 * s, -4 * s, -88 * s, -26 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#a9744a';
  ctx.beginPath();
  ctx.moveTo(-88 * s, -26 * s); ctx.lineTo(66 * s, -26 * s);
  ctx.quadraticCurveTo(98 * s, -34 * s, 104 * s, -52 * s);
  ctx.lineTo(84 * s, -14 * s); ctx.lineTo(-80 * s, -14 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#1f7a72'; ctx.fillRect(-86 * s, -20 * s, 168 * s, 8 * s);
  ctx.strokeStyle = 'rgba(90,58,32,0.5)'; ctx.lineWidth = 2 * s;
  for (const dy of [-4, 6]) { ctx.beginPath(); ctx.moveTo(-72 * s, dy * s); ctx.lineTo(66 * s, dy * s); ctx.stroke(); }
  // deck, bench, barrel + crate cargo
  ctx.fillStyle = '#c98d5a'; ctx.fillRect(-80 * s, -32 * s, 152 * s, 8 * s);
  ctx.fillStyle = '#6d4a2c'; ctx.fillRect(-34 * s, -46 * s, 40 * s, 13 * s);
  ctx.fillStyle = '#b8834f'; ctx.fillRect(-74 * s, -58 * s, 28 * s, 26 * s);
  ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 2.4 * s; ctx.strokeRect(-74 * s, -58 * s, 28 * s, 26 * s);
  ctx.fillStyle = '#9c6a3e';
  ctx.beginPath(); ctx.ellipse(52 * s, -44 * s, 15 * s, 17 * s, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#6d4a2c';
  for (const dy of [-54, -44, -34]) { ctx.beginPath(); ctx.moveTo(38 * s, dy * s); ctx.lineTo(66 * s, dy * s); ctx.stroke(); }
  // mast + boom
  ctx.strokeStyle = '#6d4a2c'; ctx.lineWidth = 6.5 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(4 * s, -30 * s); ctx.lineTo(4 * s, -218 * s); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(4 * s, -44 * s); ctx.lineTo(-78 * s, -36 * s); ctx.stroke();
  // mainsail: billow grows with sail trim + speed; furled = a slim bundle
  const trim = b.occupied ? Math.max(b.sail, 0.12) : 0.12;
  const billow = (10 + trim * 52 + clamp(b.speed / 900, 0, 1) * 26 + Math.sin(t * 3.4) * 4) * s;
  const sailGrad = ctx.createLinearGradient(0, -218 * s, 0, -40 * s);
  sailGrad.addColorStop(0, '#fff8e6'); sailGrad.addColorStop(1, '#f0d9a8');
  ctx.fillStyle = sailGrad;
  ctx.beginPath();
  ctx.moveTo(8 * s, -214 * s);
  ctx.quadraticCurveTo((30 + billow / s) * s, -140 * s, 8 * s, -48 * s);
  ctx.lineTo(-74 * s, -40 * s);
  ctx.quadraticCurveTo(-44 * s, -140 * s, 8 * s, -214 * s);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(160,120,70,0.7)'; ctx.lineWidth = 2.4 * s; ctx.stroke();
  // teal lantern emblem on the sail
  ctx.strokeStyle = 'rgba(31,122,114,0.9)'; ctx.lineWidth = 4 * s;
  ctx.beginPath(); ctx.ellipse(-16 * s + billow * 0.32, -132 * s, 17 * s, 23 * s, 0, 0, 6.29); ctx.stroke();
  ctx.fillStyle = '#ffb347';
  ctx.beginPath(); ctx.ellipse(-16 * s + billow * 0.32, -132 * s, 9 * s, 13 * s, 0, 0, 6.29); ctx.fill();
  // jib toward the bow
  ctx.fillStyle = 'rgba(255,244,214,0.96)';
  ctx.beginPath();
  ctx.moveTo(10 * s, -206 * s);
  ctx.quadraticCurveTo((52 + billow * 0.4 / s) * s, -120 * s, 92 * s, -48 * s);
  ctx.lineTo(12 * s, -52 * s);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(160,120,70,0.55)'; ctx.lineWidth = 2 * s; ctx.stroke();
  // rigging
  ctx.strokeStyle = 'rgba(70,52,34,0.65)'; ctx.lineWidth = 1.8 * s;
  ctx.beginPath();
  ctx.moveTo(4 * s, -216 * s); ctx.lineTo(100 * s, -50 * s);
  ctx.moveTo(4 * s, -216 * s); ctx.lineTo(-84 * s, -34 * s);
  ctx.stroke();
  // pennant streams downwind (screen-relative, so it reads as a wind tell)
  const wx = wind ? Math.cos(wind.angle) * face : 1;
  const wy = wind ? Math.sin(wind.angle) : 0;
  ctx.fillStyle = '#d84a3a';
  ctx.beginPath();
  ctx.moveTo(4 * s, -218 * s);
  ctx.lineTo((4 + wx * 46) * s, (-212 + wy * 16 + Math.sin(t * 9) * 3) * s);
  ctx.lineTo(4 * s, -204 * s);
  ctx.closePath(); ctx.fill();
  // stern lantern — glows harder at night / in a storm
  const flick = 0.88 + Math.sin(t * 7.5) * 0.12;
  if (night > 0.1) {
    const g = ctx.createRadialGradient(-84 * s, -52 * s, 2, -84 * s, -52 * s, 86 * s * flick);
    g.addColorStop(0, `rgba(255,190,90,${0.6 * night})`); g.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(-84 * s, -52 * s, 86 * s * flick, 0, 6.29); ctx.fill();
  }
  ctx.strokeStyle = '#4a3423'; ctx.lineWidth = 3 * s;
  ctx.beginPath(); ctx.moveTo(-84 * s, -30 * s); ctx.lineTo(-84 * s, -60 * s); ctx.stroke();
  ctx.fillStyle = '#ffb347';
  ctx.beginPath(); ctx.ellipse(-84 * s, -52 * s, 8 * s, 10.5 * s, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath(); ctx.ellipse(-84 * s, -53 * s, 4.2 * s, 6 * s, 0, 0, 6.29); ctx.fill();
  ctx.restore();
  // bow spray droplets (screen space)
  ctx.fillStyle = 'rgba(245,253,255,0.9)';
  for (const sp of b.spray) {
    ctx.beginPath(); ctx.arc(p.x(sp.x), p.y(sp.y) - 8, 3.2, 0, 6.29); ctx.fill();
  }
}
