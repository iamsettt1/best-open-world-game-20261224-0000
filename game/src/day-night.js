// day-night.js — sun cycle, golden hour, night darkness, stars, weather and
// drifting particles (fireflies, leaves, snow, rain, embers).
import { VIEW_W, VIEW_H, clamp, hash2 } from './config.js';

// dayT in [0,1): 0.25 sunrise, 0.5 noon, 0.78 golden hour, 0.86 sunset, 0.0 midnight.
export function darknessAt(dayT) {
  const sun = Math.sin((dayT - 0.25) * Math.PI * 2); // -1 midnight .. 1 noon-ish
  return clamp(0.82 - (sun + 1) * 0.62, 0, 0.82);
}
export function goldenAt(dayT) {
  const d = Math.min(Math.abs(dayT - 0.78), Math.abs(dayT - 0.27));
  return clamp(1 - d / 0.09, 0, 1);
}
export function clockLabel(dayT) {
  const h = Math.floor(dayT * 24), m = Math.floor((dayT * 24 - h) * 60);
  const icon = darknessAt(dayT) > 0.45 ? '\u263E' : '\u2600';
  return `${icon} ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function drawSkyTint(ctx, dayT, t) {
  const dark = darknessAt(dayT), gold = goldenAt(dayT);
  if (gold > 0.02) {
    const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    g.addColorStop(0, `rgba(255,150,70,${0.20 * gold})`);
    g.addColorStop(0.55, `rgba(255,180,90,${0.16 * gold})`);
    g.addColorStop(1, `rgba(190,90,110,${0.10 * gold})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // low sun glow, upper right
    const sg = ctx.createRadialGradient(918, 118, 8, 918, 118, 300);
    sg.addColorStop(0, `rgba(255,220,150,${0.85 * gold})`);
    sg.addColorStop(0.18, `rgba(255,180,90,${0.45 * gold})`);
    sg.addColorStop(1, 'rgba(255,160,80,0)');
    ctx.fillStyle = sg; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = `rgba(255,244,210,${0.9 * gold})`;
    ctx.beginPath(); ctx.arc(918, 118, 17, 0, 6.29); ctx.fill();
  }
  if (dark > 0.02) {
    ctx.fillStyle = `rgba(16,24,58,${dark * 0.52})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // stars
    for (let i = 0; i < 150; i++) {
      const sx = hash2(i, 41) * VIEW_W, sy = hash2(i, 42) * VIEW_H * 0.72;
      const tw = 0.5 + 0.5 * Math.sin(t * 2.4 + i * 1.7);
      ctx.fillStyle = `rgba(255,250,220,${dark * (0.35 + 0.65 * tw)})`;
      const r = hash2(i, 43) > 0.85 ? 2.4 : 1.4;
      ctx.beginPath(); ctx.arc(sx, sy, r, 0, 6.29); ctx.fill();
    }
    // moon
    ctx.fillStyle = `rgba(245,242,220,${Math.min(1, dark * 1.6)})`;
    ctx.beginPath(); ctx.arc(918, 128, 28, 0, 6.29); ctx.fill();
    ctx.fillStyle = `rgba(210,205,185,${Math.min(1, dark * 1.4)})`;
    for (const [cx, cy, r] of [[908, 118, 6], [926, 138, 4.5], [920, 112, 3.6]]) {
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.29); ctx.fill();
    }
  }
}

// region: biome name at player; particles are screen-space and cheap.
export function drawWeather(ctx, region, dayT, t, camX, camY) {
  const dark = darknessAt(dayT);
  if (region === 'Snowpeak') {
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    for (let i = 0; i < 130; i++) {
      const sx = ((hash2(i, 51) * VIEW_W + t * (22 + hash2(i, 52) * 30)) % VIEW_W);
      const sy = ((hash2(i, 53) * VIEW_H + t * (46 + hash2(i, 54) * 60)) % VIEW_H);
      ctx.beginPath(); ctx.arc(sx, sy, 1.6 + hash2(i, 55) * 2.4, 0, 6.29); ctx.fill();
    }
  } else if (region === 'Marsh of Reeds' || region === 'Pine Forest') {
    ctx.strokeStyle = 'rgba(190,225,250,0.55)'; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < 150; i++) {
      const sx = ((hash2(i, 61) * (VIEW_W + 200) + t * 130) % (VIEW_W + 200)) - 100;
      const sy = ((hash2(i, 62) * VIEW_H + t * 560) % VIEW_H);
      ctx.moveTo(sx, sy); ctx.lineTo(sx - 5, sy + 17);
    }
    ctx.stroke();
  } else if (region === 'Volcano Isle') {
    for (let i = 0; i < 60; i++) {
      const sx = (hash2(i, 71) * VIEW_W + Math.sin(t + i) * 22);
      const sy = VIEW_H - ((hash2(i, 72) * VIEW_H + t * (26 + hash2(i, 73) * 40)) % VIEW_H);
      ctx.fillStyle = `rgba(255,${140 + Math.floor(hash2(i, 74) * 80)},60,0.85)`;
      ctx.beginPath(); ctx.arc(sx, sy, 1.8 + hash2(i, 75) * 2.2, 0, 6.29); ctx.fill();
    }
  }
  if (dark > 0.3) { // fireflies everywhere at night
    for (let i = 0; i < 46; i++) {
      const sx = hash2(i, 81) * VIEW_W + Math.sin(t * 0.9 + i * 2.3) * 36;
      const sy = 140 + hash2(i, 82) * (VIEW_H - 220) + Math.cos(t * 1.2 + i * 1.9) * 26;
      const pulse = Math.max(0, Math.sin(t * 2.2 + i * 2.7));
      const g = ctx.createRadialGradient(sx, sy, 0.5, sx, sy, 15);
      g.addColorStop(0, `rgba(220,255,150,${0.9 * pulse * dark})`);
      g.addColorStop(1, 'rgba(220,255,150,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(sx, sy, 15, 0, 6.29); ctx.fill();
    }
  } else { // drifting leaves / pollen by day
    for (let i = 0; i < 34; i++) {
      const sx = ((hash2(i, 91) * VIEW_W + t * 34) % VIEW_W);
      const sy = 90 + hash2(i, 92) * (VIEW_H - 160) + Math.sin(t * 1.6 + i * 2.1) * 20;
      ctx.fillStyle = i % 3 ? 'rgba(255,246,200,0.65)' : 'rgba(150,220,130,0.7)';
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(t * 1.8 + i);
      ctx.beginPath(); ctx.ellipse(0, 0, 5, 2.6, 0, 0, 6.29); ctx.fill();
      ctx.restore();
    }
  }
}

// ---- storm front ----------------------------------------------------------
// A storm rolls over the Vale on a fixed cycle: first front ~55s in, then a
// 37-second blow every 150 seconds, ramping in and out over ~6 seconds.
// Intensity 0..1 drives darkness, rain, gusts (boat/cart drift) and thunder.
export function stormAt(t) {
  const phase = t % 150;
  if (phase < 55 || phase > 92) return 0;
  const ramp = Math.min((phase - 55) / 6, (92 - phase) / 6, 1);
  return clamp(ramp, 0, 1) * (0.82 + 0.18 * Math.sin(t * 0.9));
}

// Dark scudding clouds, slanted rain, occasional lightning flash + bolt.
// flash is 0..1 (decays in main); boltSeed picks the bolt's shape/position.
export function drawStorm(ctx, t, intensity, windAngle = 0.6, flash = 0, boltSeed = 0) {
  if (intensity <= 0.01 && flash <= 0.01) return;
  // storm gloom — lanterns matter now
  ctx.fillStyle = `rgba(24,32,48,${0.42 * intensity})`;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // cloud deck: layered dark puffs racing downwind
  const drift = (t * (46 + 70 * intensity)) % (VIEW_W + 520);
  for (let layer = 0; layer < 2; layer++) {
    for (let i = 0; i < 9; i++) {
      const cx = ((hash2(i, 101 + layer) * (VIEW_W + 520) + drift * (layer ? 1.35 : 1)) % (VIEW_W + 520)) - 260;
      const cy = 26 + layer * 64 + hash2(i, 103 + layer) * 54;
      const r = (120 + hash2(i, 105 + layer) * 130) * (layer ? 0.8 : 1.15);
      const g = ctx.createRadialGradient(cx, cy, r * 0.15, cx, cy, r);
      const a = (layer ? 0.44 : 0.62) * intensity;
      g.addColorStop(0, `rgba(38,46,62,${a})`);
      g.addColorStop(1, 'rgba(38,46,62,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(cx, cy, r, r * 0.42, 0, 0, 6.29); ctx.fill();
    }
  }
  // rain streaks, slanted by the wind
  const slant = Math.cos(windAngle) * 13;
  ctx.strokeStyle = `rgba(196,226,250,${0.62 * intensity})`;
  ctx.lineWidth = 2; ctx.lineCap = 'round';
  ctx.beginPath();
  const drops = Math.floor(240 * intensity);
  for (let i = 0; i < drops; i++) {
    const sx = ((hash2(i, 111) * (VIEW_W + 240) + t * (180 + slant * 9)) % (VIEW_W + 240)) - 120;
    const sy = ((hash2(i, 112) * VIEW_H + t * 880) % VIEW_H);
    ctx.moveTo(sx, sy); ctx.lineTo(sx + slant, sy + 26);
  }
  ctx.stroke();
  // wind-blown spray flecks low over the ground
  ctx.strokeStyle = `rgba(255,255,255,${0.3 * intensity})`;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  for (let i = 0; i < 40 * intensity; i++) {
    const sx = ((hash2(i, 121) * (VIEW_W + 300) + t * 620) % (VIEW_W + 300)) - 150;
    const sy = 300 + hash2(i, 122) * (VIEW_H - 340);
    ctx.moveTo(sx, sy); ctx.lineTo(sx + 44, sy + Math.sin(windAngle) * 10);
  }
  ctx.stroke();
  if (flash > 0.02) {
    ctx.fillStyle = `rgba(235,242,255,${0.5 * flash})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    if (flash > 0.35) { // jagged bolt from the cloud deck
      const bx = 140 + hash2(boltSeed, 131) * (VIEW_W - 280);
      ctx.strokeStyle = `rgba(255,252,220,${0.95 * flash})`;
      ctx.lineWidth = 4.5; ctx.lineJoin = 'round';
      ctx.shadowColor = 'rgba(190,210,255,0.9)'; ctx.shadowBlur = 22;
      ctx.beginPath();
      let px = bx, py = 30;
      ctx.moveTo(px, py);
      for (let i = 0; i < 7; i++) {
        px += (hash2(boltSeed * 7 + i, 132) - 0.5) * 92;
        py += 52 + hash2(boltSeed * 7 + i, 133) * 40;
        ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;
    }
  }
}

export function drawVignette(ctx) {
  const g = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.42, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.98);
  g.addColorStop(0, 'rgba(20,26,20,0)');
  g.addColorStop(1, 'rgba(20,26,20,0.30)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}
