// entities.js — everything standing in the world: trees, houses, landmarks,
// shrines, lantern posts, sheep and wildlife. All drawn upright (oblique view)
// with soft shadows, depth-sorted by the caller.
import { labelPill, hash2 } from './config.js';
import { projector, visible } from './terrain-render.js';

export function shadow(ctx, x, y, rx, ry = rx * 0.32) {
  ctx.fillStyle = 'rgba(30,50,30,0.28)';
  ctx.beginPath(); ctx.ellipse(x + rx * 0.25, y, rx, ry, 0, 0, 6.29); ctx.fill();
}

export function drawTree(ctx, cam, tr, t) {
  if (!visible(cam, tr.x, tr.y, 160)) return;
  const p = projector(cam), x = p.x(tr.x), y = p.y(tr.y), s = tr.s * p.s * 0.86;
  shadow(ctx, x, y, 34 * s);
  ctx.fillStyle = '#6d4a2c';
  ctx.fillRect(x - 5 * s, y - 34 * s, 10 * s, 34 * s);
  const greens = ['#3e8f46', '#57a84e', '#2f7d4f', '#6cb85a'];
  const base = greens[Math.floor(tr.hue * 4) % 4];
  const sway = Math.sin(t * 1.1 + tr.x * 0.01) * 2.5 * s;
  for (const [dx, dy, r, c] of [[-24, -52, 30, base], [24, -54, 31, base], [0, -86, 38, '#4da354'], [-13, -70, 26, '#65b95e'], [15, -72, 25, '#3e8f46']]) {
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.arc(x + dx * s + sway, y + dy * s, r * s, 0, 6.29); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,210,0.35)';
  ctx.beginPath(); ctx.arc(x - 12 * s + sway, y - 92 * s, 15 * s, 0, 6.29); ctx.fill();
  if (tr.hue > 0.72) { // fruit dots
    ctx.fillStyle = '#ff7a59';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc(x + (hash2(tr.x, i) - 0.5) * 62 * s + sway, y - (55 + hash2(i, tr.y) * 45) * s, 3.4 * s, 0, 6.29);
      ctx.fill();
    }
  }
}
export function drawPine(ctx, cam, tr, t) {
  if (!visible(cam, tr.x, tr.y, 160)) return;
  const p = projector(cam), x = p.x(tr.x), y = p.y(tr.y), s = tr.s * p.s;
  shadow(ctx, x, y, 28 * s);
  ctx.fillStyle = '#5a3d24'; ctx.fillRect(x - 4 * s, y - 26 * s, 8 * s, 26 * s);
  const sway = Math.sin(t + tr.x * 0.013) * 2 * s;
  for (let i = 0; i < 3; i++) {
    const w = (44 - i * 11) * s, top = y - (52 + i * 34) * s, bot = y - (16 + i * 30) * s;
    ctx.fillStyle = ['#2c6e46', '#357a4e', '#3f8a58'][i];
    ctx.beginPath();
    ctx.moveTo(x - w + sway * i * 0.4, bot); ctx.lineTo(x + sway, top); ctx.lineTo(x + w + sway * i * 0.4, bot);
    ctx.closePath(); ctx.fill();
    if (tr.snow) {
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath();
      ctx.moveTo(x - w * 0.42 + sway, top + (bot - top) * 0.42); ctx.lineTo(x + sway, top); ctx.lineTo(x + w * 0.42 + sway, top + (bot - top) * 0.42);
      ctx.closePath(); ctx.fill();
    }
  }
}
export function drawRock(ctx, cam, r) {
  if (!visible(cam, r.x, r.y, 120)) return;
  const p = projector(cam), x = p.x(r.x), y = p.y(r.y), s = r.s * p.s;
  shadow(ctx, x, y, 26 * s);
  ctx.fillStyle = '#8d97a3';
  ctx.beginPath();
  ctx.moveTo(x - 28 * s, y); ctx.lineTo(x - 16 * s, y - 24 * s); ctx.lineTo(x + 6 * s, y - 34 * s);
  ctx.lineTo(x + 28 * s, y - 14 * s); ctx.lineTo(x + 24 * s, y); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#aeb9c4';
  ctx.beginPath();
  ctx.moveTo(x - 16 * s, y - 24 * s); ctx.lineTo(x + 6 * s, y - 34 * s); ctx.lineTo(x + 10 * s, y - 12 * s); ctx.lineTo(x - 8 * s, y - 10 * s);
  ctx.closePath(); ctx.fill();
}
export function drawCactus(ctx, cam, c) {
  if (!visible(cam, c.x, c.y, 120)) return;
  const p = projector(cam), x = p.x(c.x), y = p.y(c.y), s = c.s * p.s;
  shadow(ctx, x, y, 20 * s);
  ctx.strokeStyle = '#3f8a58'; ctx.lineCap = 'round';
  ctx.lineWidth = 15 * s;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 58 * s); ctx.stroke();
  ctx.lineWidth = 10 * s;
  ctx.beginPath(); ctx.moveTo(x, y - 34 * s); ctx.lineTo(x - 20 * s, y - 34 * s); ctx.lineTo(x - 20 * s, y - 50 * s); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x, y - 44 * s); ctx.lineTo(x + 20 * s, y - 44 * s); ctx.lineTo(x + 20 * s, y - 60 * s); ctx.stroke();
  ctx.fillStyle = '#ff8fab';
  ctx.beginPath(); ctx.arc(x, y - 64 * s, 5 * s, 0, 6.29); ctx.fill();
}
export function drawHouse(ctx, cam, h, t, night) {
  if (!visible(cam, h.x, h.y, 240)) return;
  const p = projector(cam), x = p.x(h.x), y = p.y(h.y), s = h.s * p.s;
  shadow(ctx, x, y, 62 * s);
  ctx.fillStyle = '#f6ead2'; ctx.fillRect(x - 48 * s, y - 62 * s, 96 * s, 62 * s);
  ctx.fillStyle = 'rgba(160,120,80,0.35)'; ctx.fillRect(x + 22 * s, y - 62 * s, 26 * s, 62 * s);
  ctx.fillStyle = h.roof;
  ctx.beginPath();
  ctx.moveTo(x - 60 * s, y - 60 * s); ctx.lineTo(x, y - 112 * s); ctx.lineTo(x + 60 * s, y - 60 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath();
  ctx.moveTo(x - 60 * s, y - 60 * s); ctx.lineTo(x, y - 112 * s); ctx.lineTo(x - 6 * s, y - 60 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8a8f96'; ctx.fillRect(x + 28 * s, y - 104 * s, 13 * s, 30 * s); // chimney
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  for (let i = 0; i < 3; i++) {
    const ph = (t * 0.35 + i / 3 + hash2(h.x, h.y)) % 1;
    ctx.beginPath(); ctx.arc(x + 35 * s + ph * 16 * s, y - (112 + ph * 42) * s, (5 + ph * 8) * s, 0, 6.29); ctx.fill();
  }
  ctx.fillStyle = '#6d4a2c'; ctx.fillRect(x - 11 * s, y - 38 * s, 22 * s, 38 * s);
  ctx.fillStyle = '#ffc94d'; ctx.beginPath(); ctx.arc(x + 6 * s, y - 19 * s, 2.6 * s, 0, 6.29); ctx.fill();
  for (const wx of [-34, 26]) {
    ctx.fillStyle = night > 0.35 ? '#ffd97a' : '#9fd4e8';
    ctx.fillRect(x + wx * s, y - 48 * s, 17 * s, 17 * s);
    ctx.strokeStyle = '#6d4a2c'; ctx.lineWidth = 2 * s; ctx.strokeRect(x + wx * s, y - 48 * s, 17 * s, 17 * s);
  }
}
export function drawLanternPost(ctx, cam, post, t, night) {
  if (!visible(cam, post.x, post.y, 90)) return;
  const p = projector(cam), x = p.x(post.x), y = p.y(post.y), s = p.s;
  ctx.strokeStyle = '#5a4632'; ctx.lineWidth = 4.5 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 62 * s); ctx.lineTo(x + 16 * s, y - 62 * s); ctx.stroke();
  const flick = 0.85 + Math.sin(t * 7 + post.x) * 0.15;
  ctx.fillStyle = '#ffb347';
  ctx.beginPath(); ctx.arc(x + 16 * s, y - 52 * s, 7.5 * s, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath(); ctx.arc(x + 16 * s, y - 52 * s, 3.6 * s, 0, 6.29); ctx.fill();
  if (night > 0.12) {
    const g = ctx.createRadialGradient(x + 16 * s, y - 52 * s, 2, x + 16 * s, y - 52 * s, 62 * s * flick);
    g.addColorStop(0, `rgba(255,180,80,${0.4 * night})`); g.addColorStop(1, 'rgba(255,180,80,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x + 16 * s, y - 52 * s, 62 * s * flick, 0, 6.29); ctx.fill();
  }
}
export function drawShrine(ctx, cam, shrine, lit, t, night) {
  if (!visible(cam, shrine.x, shrine.y, 220)) return;
  const p = projector(cam), x = p.x(shrine.x), y = p.y(shrine.y), s = p.s;
  shadow(ctx, x, y, 46 * s);
  ctx.fillStyle = '#9aa3ad';
  ctx.fillRect(x - 34 * s, y - 14 * s, 68 * s, 14 * s);
  ctx.fillRect(x - 24 * s, y - 26 * s, 48 * s, 13 * s);
  for (const dx of [-20, 20]) ctx.fillRect(x + dx * s - 5 * s, y - 78 * s, 10 * s, 54 * s);
  ctx.fillStyle = '#7d8791';
  ctx.beginPath();
  ctx.moveTo(x - 38 * s, y - 76 * s); ctx.lineTo(x, y - 106 * s); ctx.lineTo(x + 38 * s, y - 76 * s);
  ctx.closePath(); ctx.fill();
  // the great lantern
  const flick = 0.9 + Math.sin(t * 6 + shrine.x * 0.01) * 0.1;
  if (lit) {
    const R = (night > 0.2 ? 150 : 84) * s * flick;
    const g = ctx.createRadialGradient(x, y - 56 * s, 4, x, y - 56 * s, R);
    g.addColorStop(0, 'rgba(255,190,80,0.75)'); g.addColorStop(1, 'rgba(255,190,80,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y - 56 * s, R, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath(); ctx.ellipse(x, y - 56 * s, 15 * s, 19 * s, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath(); ctx.ellipse(x, y - 58 * s, 8 * s, 11 * s, 0, 0, 6.29); ctx.fill();
  } else {
    ctx.fillStyle = '#5a6068';
    ctx.beginPath(); ctx.ellipse(x, y - 56 * s, 14 * s, 18 * s, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.font = `900 ${30 * s + 8}px Georgia, serif`; ctx.textAlign = 'center';
    ctx.fillText('!', x, y - 122 * s + Math.sin(t * 3) * 4);
  }
  ctx.strokeStyle = '#4a5058'; ctx.lineWidth = 2.4 * s;
  ctx.beginPath(); ctx.ellipse(x, y - 56 * s, 15 * s, 19 * s, 0, 0, 6.29); ctx.stroke();
}
export function drawSheep(ctx, cam, sh, t) {
  if (sh.found || !visible(cam, sh.x, sh.y, 100)) return;
  const p = projector(cam), x = p.x(sh.x), y = p.y(sh.y), s = p.s;
  const bob = Math.sin(t * 2 + sh.phase) * 2;
  shadow(ctx, x, y, 24 * s);
  ctx.fillStyle = '#fffaf0';
  for (const [dx, dy, r] of [[-14, -16, 15], [0, -22, 18], [15, -15, 14]])
    { ctx.beginPath(); ctx.arc(x + dx * s, y + dy * s + bob * 0.3, r * s, 0, 6.29); ctx.fill(); }
  ctx.fillStyle = '#4a4038';
  ctx.beginPath(); ctx.ellipse(x + 26 * s, y - 18 * s + bob * 0.3, 8 * s, 10 * s, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#4a4038'; ctx.lineWidth = 3.4 * s;
  for (const dx of [-14, 12]) { ctx.beginPath(); ctx.moveTo(x + dx * s, y - 6 * s); ctx.lineTo(x + dx * s, y); ctx.stroke(); }
}
export function drawShard(ctx, cam, sh, t) {
  if (sh.got || !visible(cam, sh.x, sh.y, 80)) return;
  const p = projector(cam), x = p.x(sh.x), y = p.y(sh.y) - 26 * p.s + Math.sin(t * 2.4 + sh.phase) * 5, s = p.s;
  const g = ctx.createRadialGradient(x, y, 1, x, y, 34 * s);
  g.addColorStop(0, 'rgba(255,220,120,0.8)'); g.addColorStop(1, 'rgba(255,220,120,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 34 * s, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#ffe27a';
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 6.283 + t * 1.2, r = (i % 2 ? 6 : 15) * s;
    const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
    i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
  }
  ctx.closePath(); ctx.fill();
}
export function drawDeer(ctx, cam, d, t) {
  if (!visible(cam, d.x, d.y, 140)) return;
  const p = projector(cam), x = p.x(d.x), y = p.y(d.y), s = p.s, f = d.face || 1;
  shadow(ctx, x, y, 30 * s);
  ctx.fillStyle = '#a9744a';
  ctx.beginPath(); ctx.ellipse(x, y - 34 * s, 30 * s, 17 * s, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#fff3e0';
  for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(x + (hash2(d.x, i) - 0.5) * 40 * s, y - (28 + hash2(i, d.y) * 14) * s, 3.4 * s, 0, 6.29); ctx.fill(); }
  ctx.strokeStyle = '#8a5a38'; ctx.lineWidth = 5 * s; ctx.lineCap = 'round';
  for (const dx of [-20, -12, 14, 22]) { ctx.beginPath(); ctx.moveTo(x + dx * s, y - 22 * s); ctx.lineTo(x + dx * s, y); ctx.stroke(); }
  const graze = Math.sin(t * 0.7 + d.phase) > 0.2;
  const hx = x + f * 34 * s, hy = y - (graze ? 30 : 58) * s;
  ctx.strokeStyle = '#a9744a'; ctx.lineWidth = 11 * s;
  ctx.beginPath(); ctx.moveTo(x + f * 24 * s, y - 42 * s); ctx.lineTo(hx, hy); ctx.stroke();
  ctx.fillStyle = '#b98357';
  ctx.beginPath(); ctx.ellipse(hx + f * 6 * s, hy, 12 * s, 8 * s, f * 0.4, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#6d4a2c'; ctx.lineWidth = 3 * s;
  for (const sgn of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(hx, hy - 6 * s); ctx.lineTo(hx - f * 4 * s, hy - 26 * s);
    ctx.moveTo(hx - f * 2 * s, hy - 17 * s); ctx.lineTo(hx + sgn * 9 * s, hy - 26 * s);
    ctx.stroke();
  }
}
// The Lantern Isle treasure chest: SPACE opens it for coins + a star-shard.
export function drawChest(ctx, cam, chest, opened, t) {
  if (!visible(cam, chest.x, chest.y, 220)) return;
  const p = projector(cam), x = p.x(chest.x), y = p.y(chest.y), s = p.s * 1.25;
  shadow(ctx, x, y, 52 * s);
  // dug-up sand mound + scattered coins
  ctx.fillStyle = '#e0c184';
  ctx.beginPath(); ctx.ellipse(x, y + 4 * s, 66 * s, 18 * s, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#ffd166';
  for (let i = 0; i < 9; i++) {
    ctx.beginPath();
    ctx.ellipse(x + (hash2(i, 141) - 0.5) * 120 * s, y + (hash2(i, 142) * 16 - 2) * s, 6 * s, 3.4 * s, 0, 0, 6.29);
    ctx.fill();
  }
  if (!opened) { // inviting sparkle + glow so sailors spot it from the pier
    const pulse = 0.7 + Math.sin(t * 3.2) * 0.3;
    const g = ctx.createRadialGradient(x, y - 34 * s, 2, x, y - 34 * s, 92 * s);
    g.addColorStop(0, `rgba(255,215,110,${0.5 * pulse})`);
    g.addColorStop(1, 'rgba(255,215,110,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y - 34 * s, 92 * s, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ffe27a';
    ctx.font = `900 ${30 * s + 8}px Georgia, serif`; ctx.textAlign = 'center';
    ctx.fillText('★', x, y - 104 * s + Math.sin(t * 3) * 5);
  }
  // chest body with iron bands
  ctx.fillStyle = '#7a4a26';
  ctx.fillRect(x - 44 * s, y - 42 * s, 88 * s, 42 * s);
  ctx.fillStyle = '#8f5a30';
  ctx.fillRect(x - 44 * s, y - 42 * s, 88 * s, 12 * s);
  ctx.strokeStyle = 'rgba(60,36,16,0.6)'; ctx.lineWidth = 2 * s;
  for (const dy of [-28, -14]) { ctx.beginPath(); ctx.moveTo(x - 44 * s, y + dy * s); ctx.lineTo(x + 44 * s, y + dy * s); ctx.stroke(); }
  ctx.fillStyle = '#4a5058';
  for (const dx of [-38, 30]) ctx.fillRect(x + dx * s, y - 42 * s, 9 * s, 42 * s);
  if (opened) {
    // lid thrown back, gold heaped inside
    ctx.fillStyle = '#6d4020';
    ctx.beginPath();
    ctx.moveTo(x - 44 * s, y - 42 * s); ctx.lineTo(x - 62 * s, y - 88 * s);
    ctx.lineTo(x + 26 * s, y - 88 * s); ctx.lineTo(x + 44 * s, y - 42 * s);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.ellipse(x, y - 44 * s, 40 * s, 13 * s, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ffe9a0';
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.ellipse(x + (hash2(i, 143) - 0.5) * 64 * s, y - (46 + hash2(i, 144) * 8) * s, 6.5 * s, 3.6 * s, 0, 0, 6.29);
      ctx.fill();
    }
  } else {
    // domed lid, padlock
    ctx.fillStyle = '#8f5a30';
    ctx.beginPath();
    ctx.moveTo(x - 44 * s, y - 42 * s);
    ctx.quadraticCurveTo(x, y - 86 * s, x + 44 * s, y - 42 * s);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#4a5058';
    for (const dx of [-38, 30]) ctx.fillRect(x + dx * s, y - 62 * s, 9 * s, 22 * s);
    ctx.fillStyle = '#ffc94d';
    ctx.beginPath(); ctx.roundRect(x - 11 * s, y - 52 * s, 22 * s, 24 * s, 5 * s); ctx.fill();
    ctx.strokeStyle = '#8a6420'; ctx.lineWidth = 3.4 * s;
    ctx.beginPath(); ctx.arc(x, y - 52 * s, 8 * s, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = '#5a3d10';
    ctx.beginPath(); ctx.arc(x, y - 41 * s, 3.6 * s, 0, 6.29); ctx.fill();
  }
}

export function drawBirds(ctx, t, dayT) {
  ctx.strokeStyle = 'rgba(40,55,70,0.8)'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
  for (let flock = 0; flock < 2; flock++)
    for (let i = 0; i < 6; i++) {
      const bx = ((t * (26 + flock * 9) + i * 46 + flock * 700) % 1500) - 110;
      const by = 92 + flock * 74 + Math.sin(t * 1.3 + i * 1.7) * 16 + (i % 3) * 15;
      const flap = Math.sin(t * 9 + i * 2.1) * 7;
      ctx.beginPath();
      ctx.moveTo(bx - 13, by - flap); ctx.quadraticCurveTo(bx, by + 4, bx + 1, by);
      ctx.quadraticCurveTo(bx + 3, by + 4, bx + 15, by - flap);
      ctx.stroke();
    }
}
export { labelPill };
