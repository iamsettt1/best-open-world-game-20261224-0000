// hud.js — quest panel, compass, bars, banners, dialogue, prompts, help and
// quest-log overlays. Text is deliberately BIG: it must read when shrunk.
import { VIEW_W, VIEW_H, roundRect, clamp, dist } from './config.js';
import { clockLabel } from './day-night.js';
import { compassOf } from './boat.js';
import { sideObjectives, litCount } from './quests.js';

function panel(ctx, x, y, w, h, alpha = 0.82) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.4)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 4;
  ctx.fillStyle = `rgba(28,38,34,${alpha})`;
  roundRect(ctx, x, y, w, h, 16); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,201,77,0.75)'; ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 16); ctx.stroke();
}

export function drawQuestPanel(ctx, state) {
  const obj = state.objective;
  const d = Math.round(dist(state.player.x, state.player.y, obj.x, obj.y) / 10);
  panel(ctx, 18, 16, 452, 118);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffc94d';
  ctx.font = '900 15px Georgia, serif';
  ctx.fillText('✦ MAIN QUEST', 38, 44);
  ctx.fillStyle = '#fff6e0';
  ctx.font = '900 25px Georgia, serif';
  ctx.fillText(obj.title, 38, 76);
  ctx.fillStyle = '#d8e8d0';
  ctx.font = '700 18.5px Georgia, serif';
  ctx.fillText(obj.detail, 38, 104);
  // distance + direction arrow chip
  const ang = Math.atan2(obj.y - state.player.y, obj.x - state.player.x);
  ctx.fillStyle = 'rgba(255,182,46,0.92)';
  roundRect(ctx, 376, 30, 82, 40, 20); ctx.fill();
  ctx.save();
  ctx.translate(398, 50); ctx.rotate(ang);
  ctx.fillStyle = '#5a3d10';
  ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(-7, 7); ctx.lineTo(-3, 0); ctx.lineTo(-7, -7); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#5a3d10';
  ctx.font = '900 17px Georgia, serif';
  ctx.fillText(`${d}m`, 412, 57);
  // shrine flames row
  for (let i = 0; i < 7; i++) {
    const fx = 44 + i * 34, fy = 124;
    ctx.fillStyle = i < litCount(state.quest) ? '#ffb62e' : 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.moveTo(fx, fy - 13);
    ctx.quadraticCurveTo(fx + 8, fy - 2, fx + 5, fy + 6);
    ctx.quadraticCurveTo(fx, fy + 10, fx - 5, fy + 6);
    ctx.quadraticCurveTo(fx - 8, fy - 2, fx, fy - 13);
    ctx.fill();
  }
}

export function drawCompass(ctx, state) {
  const w = 338, x = (VIEW_W - w) / 2, y = 14;
  panel(ctx, x, y, w, 44, 0.66);
  const heading = state.sailing ? state.boat.angle : state.driving ? state.vehicle.angle : state.player.angle;
  const dirs = [['N', -Math.PI / 2], ['NE', -Math.PI / 4], ['E', 0], ['SE', Math.PI / 4], ['S', Math.PI / 2], ['SW', 3 * Math.PI / 4], ['W', Math.PI], ['NW', -3 * Math.PI / 4]];
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const [label, a] of dirs) {
    let rel = a - heading;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    if (Math.abs(rel) > 1.25) continue;
    const sx = VIEW_W / 2 + (rel / 1.25) * (w / 2 - 26);
    const main = label.length === 1;
    ctx.fillStyle = label === 'N' ? '#ff8a70' : main ? '#fff6e0' : 'rgba(230,240,225,0.75)';
    ctx.font = main ? '900 24px Georgia, serif' : '800 16px Georgia, serif';
    ctx.fillText(label, sx, y + 23);
  }
  // task marker on compass
  const obj = state.objective;
  let rel = Math.atan2(obj.y - state.player.y, obj.x - state.player.x) - heading;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  if (Math.abs(rel) <= 1.25) {
    const sx = VIEW_W / 2 + (rel / 1.25) * (w / 2 - 26);
    ctx.fillStyle = '#ffcf3f';
    ctx.font = '900 22px Georgia, serif';
    ctx.fillText('★', sx, y + 22);
  }
  ctx.fillStyle = '#ffc94d';
  ctx.beginPath();
  ctx.moveTo(VIEW_W / 2 - 8, y + 44); ctx.lineTo(VIEW_W / 2 + 8, y + 44); ctx.lineTo(VIEW_W / 2, y + 54);
  ctx.closePath(); ctx.fill();
}

export function drawStatus(ctx, state) {
  const w = 300, x = VIEW_W - w - 18, y = 16;
  panel(ctx, x, y, w, 76);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.font = '900 23px Georgia, serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText(`◉ ${state.player.coins}`, x + 20, y + 36);
  ctx.fillStyle = '#ffe27a';
  ctx.fillText(`★ ${state.quest.shards}/30`, x + 128, y + 36);
  ctx.fillStyle = '#fff6e0';
  ctx.font = '800 20px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText(clockLabel(state.dayT), x + w - 18, y + 36);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#bfe3c8';
  ctx.font = '700 17px Georgia, serif';
  ctx.fillText(state.region, x + 20, y + 64);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#d8e8d0';
  ctx.fillText(state.sailing ? '⛵ sailboat' : state.driving ? '⛵ sail-cart' : '🥾 on foot', x + w - 18, y + 64);
}

export function drawBars(ctx, state) {
  const x = 18, y = VIEW_H - 96;
  panel(ctx, x, y, 330, 78, 0.72);
  const bar = (by, frac, color, label) => {
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    roundRect(ctx, x + 76, by, 232, 17, 8); ctx.fill();
    ctx.fillStyle = color;
    if (frac > 0.01) { roundRect(ctx, x + 76, by, Math.max(17, 232 * clamp(frac, 0, 1)), 17, 8); ctx.fill(); }
    ctx.fillStyle = '#fff6e0';
    ctx.font = '900 16px Georgia, serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(label, x + 18, by + 9);
  };
  bar(y + 14, state.player.health / 100, '#e85a6a', '♥ HP');
  bar(y + 44, state.player.stamina / state.player.maxStamina, '#5fd68a', '⚡ RUN');
  if (state.sailing) {
    // knots + live wind dial: arrow points where the wind blows toward,
    // boat tick shows your heading — run downwind for full speed
    const knots = (state.boat.speed * 0.021).toFixed(1);
    panel(ctx, x + 346, y - 58, 252, 88, 0.85);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff6e0';
    ctx.font = '900 44px Georgia, serif';
    ctx.fillText(knots, x + 438, y - 8);
    ctx.fillStyle = '#ffc94d';
    ctx.font = '800 16px Georgia, serif';
    ctx.fillText(`knots · sail ${Math.round(state.boat.sail * 100)}%`, x + 438, y + 18);
    const cx = x + 552, cy = y - 18;
    ctx.strokeStyle = 'rgba(255,246,224,0.55)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, 27, 0, 6.29); ctx.stroke();
    ctx.fillStyle = '#ff8a70'; ctx.font = '900 13px Georgia, serif';
    ctx.fillText('N', cx, cy - 33);
    const wa = state.wind ? state.wind.angle : 0;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(wa);
    ctx.strokeStyle = '#7ae0ff'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-20, 0); ctx.lineTo(16, 0); ctx.stroke();
    ctx.fillStyle = '#7ae0ff';
    ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(13, 7); ctx.lineTo(13, -7); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(state.boat.angle);
    ctx.fillStyle = '#ffc94d';
    ctx.beginPath(); ctx.moveTo(24, 0); ctx.lineTo(-8, 6); ctx.lineTo(-4, 0); ctx.lineTo(-8, -6); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#bfe9ff'; ctx.font = '800 13.5px Georgia, serif';
    ctx.fillText(`wind ${compassOf(wa)} ${Math.round(state.wind ? state.wind.knots : 0)}kn`, cx, cy + 42);
  } else if (state.driving) {
    const kmh = Math.round(Math.abs(state.vehicle.speed) * 0.09);
    panel(ctx, x + 346, y - 58, 210, 88, 0.82);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff6e0';
    ctx.font = '900 44px Georgia, serif';
    ctx.fillText(String(kmh), x + 451, y - 8);
    ctx.fillStyle = '#ffc94d';
    ctx.font = '800 16px Georgia, serif';
    ctx.fillText(state.onRoad ? 'km/h · LANTERN ROAD' : 'km/h · rough ground', x + 451, y + 18);
  }
}

export function drawControlsHint(ctx, state) {
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.font = '700 15.5px Georgia, serif';
  const text = state.sailing
    ? 'W raise sail · S furl · A/D steer · E step ashore · M map · H help'
    : state.driving
      ? 'W/S drive · A/D steer · E step off · M map · Q quests · H help'
      : 'WASD move · E cart / boat · SPACE talk / light / fish 🎣 · T trade ⚖ · I satchel · M map · H help';
  const w = ctx.measureText(text).width + 36;
  ctx.fillStyle = 'rgba(28,38,34,0.62)';
  roundRect(ctx, VIEW_W / 2 - w / 2, VIEW_H - 42, w, 32, 16); ctx.fill();
  ctx.fillStyle = 'rgba(255,246,224,0.94)';
  ctx.fillText(text, VIEW_W / 2, VIEW_H - 20);
}

// Persistent storm chip under the compass while a front is overhead.
export function drawStormChip(ctx, state) {
  if (!state.storm || state.storm < 0.12) return;
  const text = '⛈ Storm over the Vale — mind the gusts!';
  ctx.font = '900 19px Georgia, serif';
  const w = ctx.measureText(text).width + 44;
  const x = VIEW_W / 2 - w / 2, y = 66;
  ctx.fillStyle = 'rgba(30,38,56,0.88)';
  roundRect(ctx, x, y, w, 38, 19); ctx.fill();
  ctx.strokeStyle = 'rgba(150,200,255,0.9)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#eaf4ff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, VIEW_W / 2, y + 20);
}

export function drawBanner(ctx, state) {
  if (!state.banner) return;
  const { title, sub, age, ttl } = state.banner;
  const a = clamp(Math.min(age / 0.45, (ttl - age) / 0.7), 0, 1);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.65)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 4;
  ctx.fillStyle = '#ffc94d';
  ctx.font = '900 21px Georgia, serif';
  ctx.fillText('✦  ✦  ✦', VIEW_W / 2, 148);
  ctx.fillStyle = '#fff8e6';
  ctx.font = '900 52px Georgia, serif';
  ctx.fillText(title, VIEW_W / 2, 202);
  if (sub) {
    ctx.fillStyle = '#ffe9b8';
    ctx.font = '700 24px Georgia, serif';
    ctx.fillText(sub, VIEW_W / 2, 238);
  }
  ctx.restore();
}

export function drawPrompt(ctx, state) {
  if (!state.prompt) return;
  ctx.font = '800 20px Georgia, serif';
  const w = ctx.measureText(state.prompt).width + 44;
  const x = VIEW_W / 2 - w / 2, y = VIEW_H - 150;
  ctx.fillStyle = 'rgba(28,38,34,0.88)';
  roundRect(ctx, x, y, w, 42, 21); ctx.fill();
  ctx.strokeStyle = 'rgba(255,201,77,0.9)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#fff6e0'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(state.prompt, VIEW_W / 2, y + 22);
}

export function drawDialogue(ctx, state) {
  if (!state.dialogue) return;
  const { name, text } = state.dialogue;
  const w = 716, h = 124, x = (VIEW_W - w) / 2, y = VIEW_H - h - 100;
  panel(ctx, x, y, w, h, 0.92);
  ctx.fillStyle = '#ffc94d';
  ctx.font = '900 23px Georgia, serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillText(name, x + 30, y + 42);
  ctx.fillStyle = '#fff6e0';
  ctx.font = '600 23px Georgia, serif';
  wrapText(ctx, text, x + 30, y + 78, w - 60, 30);
  ctx.fillStyle = 'rgba(255,233,184,0.85)';
  ctx.font = '700 16px Georgia, serif'; ctx.textAlign = 'right';
  ctx.fillText('SPACE ▸', x + w - 26, y + h - 16);
}
function wrapText(ctx, text, x, y, maxW, lh) {
  const words = text.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) { ctx.fillText(line, x, yy); line = word; yy += lh; }
    else line = test;
  }
  ctx.fillText(line, x, yy);
}

export function drawQuestLog(ctx, state) {
  ctx.fillStyle = 'rgba(24,30,26,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const w = 640, h = 478, x = (VIEW_W - w) / 2, y = 128;
  panel(ctx, x, y, w, h, 0.94);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffc94d';
  ctx.font = '900 32px Georgia, serif';
  ctx.fillText('✦ Quest Log', x + 36, y + 58);
  ctx.fillStyle = '#fff6e0';
  ctx.font = '900 23px Georgia, serif';
  ctx.fillText(state.objective.title, x + 36, y + 106);
  ctx.font = '600 20px Georgia, serif';
  ctx.fillStyle = '#d8e8d0';
  ctx.fillText(state.objective.detail, x + 36, y + 138);
  ctx.fillStyle = '#ffc94d';
  ctx.font = '900 20px Georgia, serif';
  ctx.fillText('Side tasks', x + 36, y + 192);
  ctx.fillStyle = '#fff6e0';
  ctx.font = '600 20px Georgia, serif';
  sideObjectives(state.quest, state.sys).forEach((line, i) => ctx.fillText(`•  ${line}`, x + 44, y + 230 + i * 34));
  ctx.fillStyle = 'rgba(255,233,184,0.85)';
  ctx.font = '700 16px Georgia, serif'; ctx.textAlign = 'right';
  ctx.fillText('Q / Esc — close', x + w - 28, y + h - 22);
}

export function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(24,30,26,0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const w = 780, h = 612, x = (VIEW_W - w) / 2, y = 84;
  panel(ctx, x, y, w, h, 0.95);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffc94d';
  ctx.font = '900 34px Georgia, serif';
  ctx.fillText('AURELIA VALE — The Lantern Road', x + 40, y + 58);
  ctx.fillStyle = '#fff6e0';
  ctx.font = '600 20px Georgia, serif';
  const lines = [
    'Light the 7 shrine lanterns scattered across the Vale.',
    '',
    'WASD / arrows — walk        SHIFT — sprint (stamina)    Click — walk there',
    'E — sail-cart, or Mira’s sailboat at the Harbor dock',
    'W/S + A/D — drive / raise & furl sail, steer (wind matters!)',
    'SPACE — talk, light shrines, open chests, help at ◆ events',
    'SPACE at water — cast a line 🎣; SPACE on the bite to reel (gold = perfect)',
    'SPACE at a campfire 🔥 — cook meals, render lantern oil, patch sails',
    'T at a market stall ⚖ — trade cargo    I — satchel    U — pour lantern oil',
    'M — full map      Q — quest log      F — fast-travel (at a lit shrine)',
    'H — this help     0 — mute music     Esc — close panels',
    '',
    'Buy salt, silk, spice & timber cheap at the Harbor Market and sell',
    'where they are scarce — silk→Castle, spice→Volcano, timber→Desert.',
    'A market “in demand” pays ×1.5. ◆ World events rotate: rescue a',
    'traveler, scatter wolves, claim a meteor shard, escort a caravan.',
    'Sail east to Lantern Isle for treasure. Storms shove cart and boat.',
    'Wolves hunt at night. Find 30 star-shards and 5 lost sheep.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, x + 40, y + 104 + i * 29));
}
