// main.js — Aurelia Vale game loop: state, camera, interactions, discovery,
// wolves, idle attract mode and the render pipeline. Starts playable on load.
import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, SQUASH, DAY_LENGTH, clamp, dist, labelPill } from './config.js';
import { LANDMARKS, NPCS, SHRINES, buildScatter, biomeAt, distToRiver, inLake, SEA_Y } from './world-data.js';
import { drawTerrain, projector, visible } from './terrain-render.js';
import { drawTree, drawPine, drawRock, drawCactus, drawHouse, drawLanternPost, drawShrine, drawSheep, drawShard, drawDeer, drawBirds } from './entities.js';
import { drawLandmark } from './landmarks.js';
import { makePlayer, updatePlayer, drawCharacter } from './player.js';
import { makeVehicle, updateVehicle, drawVehicle } from './vehicle.js';
import { makeQuestState, currentObjective, tryLightShrine, nearestLitShrine, nextLitShrineAfter, litCount } from './quests.js';
import { makeNpcState, updateNpcs, drawNpc, nearestNpc } from './npcs.js';
import { drawMinimap, drawFullMap } from './minimap.js';
import { drawQuestPanel, drawCompass, drawStatus, drawBars, drawControlsHint, drawBanner, drawPrompt, drawDialogue, drawQuestLog, drawHelp } from './hud.js';
import { drawSkyTint, drawWeather, drawVignette, darknessAt } from './day-night.js';
import { makeAudio } from './audio-synth.js';
import { makeInput } from './input.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const scatter = buildScatter(seed);
const audio = makeAudio();
const input = makeInput(canvas, () => audio.unlock());

const state = {
  t: 0, dayT: 0.36, region: 'Harbor Coast', discovered: new Set(['Harbor Coast']),
  player: makePlayer(2660, 3400),
  vehicle: makeVehicle(2470, 3520, -0.55),
  driving: false, onRoad: true,
  cam: { x: 2700, y: 3220, scale: 0.52 },
  quest: makeQuestState(),
  npcs: makeNpcState(NPCS),
  deer: [
    { x: 1050, y: 1050, face: 1, phase: 0 }, { x: 1750, y: 850, face: -1, phase: 2 },
    { x: 3900, y: 1900, face: 1, phase: 4 }, { x: 2450, y: 1500, face: -1, phase: 1 },
  ],
  wolves: [],
  banner: { title: 'AURELIA VALE', sub: 'The Lantern Road — light the 7 shrines', age: 0, ttl: 6 },
  dialogue: null, prompt: null,
  showMap: false, showQuests: false, showHelp: false,
  idleT: 0, attract: false, attractWaypoint: 0,
  shotMode: null, objective: null,
  computeObjective() { return currentObjective(this.quest); },
};
state.objective = state.computeObjective();
const shot = params.get('shot');
if (shot) applyShot(state, shot);

function banner(title, sub, ttl = 4.2) {
  if (state.shotMode) return;
  state.banner = { title, sub, age: 0, ttl };
}
function say(npc, line) {
  state.dialogue = { name: npc.name, text: npc.lines[line % npc.lines.length], npcId: npc.id, line };
  audio.chime('talk');
}

// ---- interactions ---------------------------------------------------------
function interact() {
  const pl = state.player;
  if (state.dialogue) { // advance / close dialogue, with quest hooks on close
    const npc = state.npcs.find((n) => n.id === state.dialogue.npcId);
    const next = state.dialogue.line + 1;
    if (npc && next < npc.lines.length) { say(npc, next); return; }
    state.dialogue = null;
    if (npc) npcQuestHook(npc);
    return;
  }
  const lit = tryLightShrine(state.quest, pl.x, pl.y);
  if (lit) {
    pl.coins += 40;
    state.objective = state.computeObjective();
    audio.chime('shrine');
    banner(`Shrine Lantern Lit!  ${litCount(state.quest)}/7`,
      state.quest.finished ? 'The whole Lantern Road shines — you did it!' : `+40 coins · next: ${state.objective.detail.split('—')[0].replace('Reach the ', '')}`, 5);
    return;
  }
  const npc = nearestNpc(state.npcs, pl.x, pl.y);
  if (npc) { say(npc, 0); return; }
}
function npcQuestHook(npc) {
  const q = state.quest, pl = state.player;
  if (npc.id === 'tomas' && q.parcel === 'none') {
    q.parcel = 'to-wren';
    banner('Parcel received', 'Deliver it to Elder Wren at the Giant Elder Tree');
  } else if (npc.id === 'wren' && q.parcel === 'to-wren') {
    q.parcel = 'to-sana'; pl.coins += 35; audio.chime('shrine');
    banner('Parcel delivered! +35 coins', 'Carry Wren\u2019s reply to Sana in the Ember Desert');
  } else if (npc.id === 'sana' && q.parcel === 'to-sana') {
    q.parcel = 'done'; pl.coins += 50; audio.chime('shrine');
    banner('Reply delivered! +50 coins', 'Sana marks a shortcut on your map');
  } else if (npc.id === 'mira' && pl.coins >= 50 && pl.maxStamina < 160) {
    pl.coins -= 50; pl.maxStamina += 30; pl.stamina = pl.maxStamina;
    banner('Stamina sash stitched!', 'You can sprint much farther now');
  } else if (npc.id === 'pip' && !q.run) {
    q.run = { x: 4550, y: 1900, timeLeft: 75 };
    banner('Lantern Run!', 'Reach the Castle Shrine marker in 75 seconds — take the sail-cart!');
  }
}
function toggleVehicle() {
  const pl = state.player, v = state.vehicle;
  if (state.driving) {
    state.driving = false; v.occupied = false;
    pl.x = v.x + Math.cos(v.angle + Math.PI / 2) * 90;
    pl.y = v.y + Math.sin(v.angle + Math.PI / 2) * 90;
    pl.vx = pl.vy = 0;
  } else if (dist(pl.x, pl.y, v.x, v.y) < 230) {
    state.driving = true; v.occupied = true;
    pl.clickTarget = null;
    banner('Sail-cart', 'W/S drive · A/D steer · roads are fastest', 2.6);
  }
}
function fastTravel() {
  const here = nearestLitShrine(state.quest, state.player.x, state.player.y);
  if (!here) return;
  const dest = nextLitShrineAfter(state.quest, here.id);
  if (!dest) { banner('Fast travel', 'Light another shrine first'); return; }
  state.player.x = dest.x + 120; state.player.y = dest.y + 90;
  state.cam.x = state.player.x; state.cam.y = state.player.y;
  audio.chime('shrine');
  banner(dest.name, 'Travelled along the lantern light');
}

// ---- update ---------------------------------------------------------------
const ATTRACT_ROUTE = [[2750, 3620], [3250, 2820], [3300, 1750], [3250, 1220], [1950, 1080], [1400, 1220], [1650, 2620], [2500, 3400]];
function update(dt) {
  state.t += dt;
  if (!state.shotMode) state.dayT = (state.dayT + dt / DAY_LENGTH) % 1;
  if (state.banner) {
    state.banner.age += dt;
    if (state.banner.age > state.banner.ttl) state.banner = null;
  }
  const pl = state.player, v = state.vehicle;

  if (input.wasPressed('KeyM')) state.showMap = !state.showMap;
  if (input.wasPressed('KeyQ')) state.showQuests = !state.showQuests;
  if (input.wasPressed('KeyH')) state.showHelp = !state.showHelp;
  if (input.wasPressed('Escape')) { state.showMap = state.showQuests = state.showHelp = false; state.dialogue = null; }
  if (input.wasPressed('Digit0')) banner(audio.toggleMute() ? 'Music off' : 'Music on', '', 1.6);
  if (input.wasPressed('KeyE') && !state.showMap) toggleVehicle();
  if (input.wasPressed('Space') && !state.showMap && !state.driving) interact();
  if (input.wasPressed('KeyF') && !state.driving) fastTravel();

  // idle attract: after 20s without input a gentle autopilot walks the road
  const dir = input.moveDir();
  const anyInput = dir.active || input.anyPressed() || input.mouse.down;
  state.idleT = anyInput ? 0 : state.idleT + dt;
  if (state.idleT > 20 && !state.shotMode) state.attract = true;
  if (anyInput) state.attract = false;

  const frozen = state.showMap || state.showQuests || state.showHelp;
  if (!frozen && !state.shotMode) {
    if (state.driving) {
      const throttle = (input.isDown('KeyW', 'ArrowUp') ? 1 : 0) + (input.isDown('KeyS', 'ArrowDown') ? -1 : 0);
      const steer = (input.isDown('KeyD', 'ArrowRight') ? 1 : 0) + (input.isDown('KeyA', 'ArrowLeft') ? -1 : 0);
      state.onRoad = updateVehicle(v, { throttle, steer }, dt);
      pl.x = v.x; pl.y = v.y; pl.angle = v.angle; pl.face = Math.cos(v.angle) >= 0 ? 1 : -1;
      pl.stamina = clamp(pl.stamina + 14 * dt, 0, pl.maxStamina);
    } else {
      let wish = dir;
      const click = input.takeClick();
      if (click && !state.dialogue) {
        pl.clickTarget = {
          x: state.cam.x + (click.x - VIEW_W / 2) / state.cam.scale,
          y: state.cam.y + (click.y - VIEW_H / 2) / (state.cam.scale * SQUASH),
        };
      }
      if (state.attract) {
        const [wx, wy] = ATTRACT_ROUTE[state.attractWaypoint % ATTRACT_ROUTE.length];
        if (dist(pl.x, pl.y, wx, wy) < 160) state.attractWaypoint++;
        const a = Math.atan2(wy - pl.y, wx - pl.x);
        wish = { x: Math.cos(a), y: Math.sin(a), active: true };
      } else if (!dir.active && pl.clickTarget) {
        const d = dist(pl.x, pl.y, pl.clickTarget.x, pl.clickTarget.y);
        if (d < 36) pl.clickTarget = null;
        else wish = { x: (pl.clickTarget.x - pl.x) / d, y: (pl.clickTarget.y - pl.y) / d, active: true };
      }
      if (dir.active) pl.clickTarget = null;
      updatePlayer(pl, wish, input.isDown('ShiftLeft', 'ShiftRight'), dt);
    }
    // world bounds + water slows you (bridges/roads exempt via road check in vehicle)
    pl.x = clamp(pl.x, 90, WORLD_W - 90);
    pl.y = clamp(pl.y, 90, SEA_Y + 130);
    v.x = clamp(v.x, 90, WORLD_W - 90);
    v.y = clamp(v.y, 90, SEA_Y + 60);
    updateNpcs(state.npcs, dt, state.t);
    updatePickups(dt);
    updateWolves(dt);
    updateDiscovery();
    if (state.quest.run) {
      state.quest.run.timeLeft -= dt;
      if (dist(pl.x, pl.y, state.quest.run.x, state.quest.run.y) < 220) {
        pl.coins += 80; state.quest.run = null; audio.chime('shrine');
        banner('Lantern Run complete! +80 coins', 'Pip owes you a fish supper');
      } else if (state.quest.run.timeLeft <= 0) {
        state.quest.run = null;
        banner('Lantern Run faded', 'Talk to Pip at the Stone Bridge to try again');
      }
    }
  } else {
    input.takeClick();
  }

  // prompt line
  state.prompt = null;
  if (!state.shotMode && !frozen) {
    if (state.driving) state.prompt = 'E — step off the sail-cart';
    else if (dist(pl.x, pl.y, v.x, v.y) < 230) state.prompt = 'E — ride the sail-cart ⛵';
    else {
      const dark = SHRINES.find((s) => !state.quest.lit.has(s.id) && dist(pl.x, pl.y, s.x, s.y) < 190);
      const npc = nearestNpc(state.npcs, pl.x, pl.y);
      if (dark) state.prompt = `SPACE — light the ${dark.name} 🔥`;
      else if (npc && !state.dialogue) state.prompt = `SPACE — talk to ${npc.name}`;
      else if (nearestLitShrine(state.quest, pl.x, pl.y)) state.prompt = 'F — fast-travel to the next lit shrine';
    }
  }

  // camera follows with lookahead
  const focus = state.driving ? v : pl;
  const lookX = state.driving ? Math.cos(v.angle) * clamp(Math.abs(v.speed) * 0.34, 0, 320) : pl.vx * 0.32;
  const lookY = state.driving ? Math.sin(v.angle) * clamp(Math.abs(v.speed) * 0.34, 0, 320) : pl.vy * 0.32;
  if (!state.shotMode) {
    const k = 1 - Math.exp(-dt * 3.4);
    state.cam.x += (focus.x + lookX - state.cam.x) * k;
    state.cam.y += (focus.y + lookY - 60 - state.cam.y) * k;
    state.cam.x = clamp(state.cam.x, 700, WORLD_W - 700);
    state.cam.y = clamp(state.cam.y, 520, WORLD_H - 420);
  }
  audio.update();
  input.endFrame();
}

function updatePickups(dt) {
  const pl = state.player;
  for (const sh of scatter.shards) {
    if (!sh.got && dist(pl.x, pl.y, sh.x, sh.y) < (state.driving ? 130 : 95)) {
      sh.got = true; state.quest.shards++; pl.coins += 6;
      audio.chime('pickup');
      banner(`Star-shard ${state.quest.shards}/30`, '+6 coins', 1.8);
    }
  }
  for (const sh of scatter.sheep) {
    if (!sh.found && dist(pl.x, pl.y, sh.x, sh.y) < 120) {
      sh.found = true; state.quest.sheepFound++; pl.coins += 12;
      audio.chime('pickup');
      banner(`Lost sheep found! ${state.quest.sheepFound}/5`, '+12 coins · Tomas will be thrilled', 2.4);
    }
  }
  pl.health = clamp(pl.health + (inLake(pl.x, pl.y) || distToRiver(pl.x, pl.y) < 80 ? 2.2 : 0.55) * dt, 0, 100);
}
function updateDiscovery() {
  const region = biomeAt(state.player.x, state.player.y);
  if (region !== state.region) {
    state.region = region;
    if (!state.discovered.has(region)) {
      state.discovered.add(region);
      banner(`Discovered: ${region}`, '', 3);
    }
  }
  for (const lm of LANDMARKS) {
    const key = `lm:${lm.id}`;
    if (!state.discovered.has(key) && dist(state.player.x, state.player.y, lm.x, lm.y) < 620) {
      state.discovered.add(key);
      banner(`Discovered: ${lm.name}`, '', 3);
    }
  }
}
function updateWolves(dt) {
  const night = darknessAt(state.dayT);
  const pl = state.player;
  if (night > 0.5 && state.wolves.length < 3 && Math.random() < dt * 0.05 && !state.driving) {
    const a = Math.random() * 6.28;
    state.wolves.push({ x: pl.x + Math.cos(a) * 900, y: pl.y + Math.sin(a) * 700, phase: Math.random() * 6, hp: 1 });
  }
  for (const w of state.wolves) {
    const d = dist(w.x, w.y, pl.x, pl.y);
    const dirSign = d < 300 ? -1 : 1; // lantern keeps them at bay
    if (d > 60) {
      w.x += ((pl.x - w.x) / d) * 215 * dirSign * dt;
      w.y += ((pl.y - w.y) / d) * 215 * dirSign * dt;
    }
    w.face = pl.x >= w.x ? 1 : -1;
    if (d < 95 && !state.driving) pl.health = clamp(pl.health - 7 * dt, 1, 100);
  }
  if (night < 0.25) state.wolves = [];
  else state.wolves = state.wolves.filter((w) => dist(w.x, w.y, pl.x, pl.y) < 2400);
}
function drawWolf(ctx2, cam, w, t) {
  const p = projector(cam), x = p.x(w.x), y = p.y(w.y), s = p.s * 1.15, f = w.face || 1;
  ctx2.fillStyle = 'rgba(30,40,40,0.3)';
  ctx2.beginPath(); ctx2.ellipse(x, y, 34 * s, 10 * s, 0, 0, 6.29); ctx2.fill();
  ctx2.fillStyle = '#4a5058';
  ctx2.beginPath(); ctx2.ellipse(x, y - 30 * s, 36 * s, 18 * s, 0, 0, 6.29); ctx2.fill();
  ctx2.strokeStyle = '#3d434b'; ctx2.lineWidth = 6 * s; ctx2.lineCap = 'round';
  for (const dx of [-24, -14, 16, 26]) {
    const step = Math.sin(t * 10 + w.phase + dx) * 7 * s;
    ctx2.beginPath(); ctx2.moveTo(x + dx * s, y - 18 * s); ctx2.lineTo(x + dx * s + step, y); ctx2.stroke();
  }
  ctx2.beginPath(); ctx2.moveTo(x - f * 34 * s, y - 38 * s); ctx2.lineTo(x - f * 56 * s, y - 22 * s); ctx2.stroke();
  ctx2.fillStyle = '#565e68';
  ctx2.beginPath(); ctx2.ellipse(x + f * 40 * s, y - 42 * s, 17 * s, 12 * s, f * 0.25, 0, 6.29); ctx2.fill();
  ctx2.fillStyle = '#454c55';
  for (const e of [-6, 7]) {
    ctx2.beginPath();
    ctx2.moveTo(x + f * (32 + e) * s, y - 50 * s);
    ctx2.lineTo(x + f * (36 + e) * s, y - 66 * s);
    ctx2.lineTo(x + f * (42 + e) * s, y - 50 * s);
    ctx2.closePath(); ctx2.fill();
  }
  ctx2.fillStyle = '#ffd166';
  ctx2.beginPath(); ctx2.arc(x + f * 46 * s, y - 44 * s, 2.8 * s, 0, 6.29); ctx2.fill();
}

// ---- render ---------------------------------------------------------------
function render() {
  const cam = state.cam, t = state.t;
  const night = darknessAt(state.dayT);
  drawTerrain(ctx, cam, t);
  const p = projector(cam);

  // waypoint beacon to the current task
  const obj = state.objective;
  if (visible(cam, obj.x, obj.y, 80)) {
    const bx = p.x(obj.x), by = p.y(obj.y);
    const g = ctx.createLinearGradient(0, by - 340, 0, by);
    g.addColorStop(0, 'rgba(255,207,63,0)'); g.addColorStop(1, 'rgba(255,207,63,0.5)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(bx - 16, by); ctx.lineTo(bx - 30, by - 340); ctx.lineTo(bx + 30, by - 340); ctx.lineTo(bx + 16, by);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffcf3f';
    ctx.font = '900 34px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('★', bx, by - 120 + Math.sin(t * 3) * 8);
  }
  // flowers + reeds (ground detail, under entities)
  for (const f of scatter.flowers) {
    if (!visible(cam, f.x, f.y, 30)) continue;
    ctx.fillStyle = f.c;
    ctx.beginPath(); ctx.arc(p.x(f.x), p.y(f.y), 3.4, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath(); ctx.arc(p.x(f.x), p.y(f.y), 1.4, 0, 6.29); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(70,140,90,0.9)'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
  for (const r of scatter.reeds) {
    if (!visible(cam, r.x, r.y, 40)) continue;
    const x = p.x(r.x), y = p.y(r.y), sway = Math.sin(t * 1.8 + r.x * 0.02) * 4;
    ctx.beginPath();
    ctx.moveTo(x, y); ctx.lineTo(x + sway, y - 30 * r.s);
    ctx.moveTo(x + 6, y); ctx.lineTo(x + 6 - sway, y - 24 * r.s);
    ctx.stroke();
  }
  if (state.player.clickTarget && !state.driving) {
    const x = p.x(state.player.clickTarget.x), y = p.y(state.player.clickTarget.y);
    ctx.strokeStyle = 'rgba(255,201,77,0.95)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(x, y, 18 + Math.sin(t * 6) * 4, 8, 0, 0, 6.29); ctx.stroke();
  }

  // depth-sorted world entities
  const drawables = [];
  const push = (y, fn) => drawables.push({ y, fn });
  for (const tr of scatter.trees) if (visible(cam, tr.x, tr.y, 200)) push(tr.y, () => drawTree(ctx, cam, tr, t));
  for (const tr of scatter.pines) if (visible(cam, tr.x, tr.y, 200)) push(tr.y, () => drawPine(ctx, cam, tr, t));
  for (const r of scatter.rocks) if (visible(cam, r.x, r.y, 140)) push(r.y, () => drawRock(ctx, cam, r));
  for (const c of scatter.cacti) if (visible(cam, c.x, c.y, 140)) push(c.y, () => drawCactus(ctx, cam, c));
  for (const h of scatter.houses) if (visible(cam, h.x, h.y, 280)) push(h.y, () => drawHouse(ctx, cam, h, t, night));
  for (const post of scatter.lanternPosts) if (visible(cam, post.x, post.y, 110)) push(post.y, () => drawLanternPost(ctx, cam, post, t, night));
  for (const sh of scatter.shards) if (!sh.got && visible(cam, sh.x, sh.y, 90)) push(sh.y, () => drawShard(ctx, cam, sh, t));
  for (const sh of scatter.sheep) if (!sh.found && visible(cam, sh.x, sh.y, 120)) push(sh.y, () => drawSheep(ctx, cam, sh, t));
  for (const d of state.deer) push(d.y, () => drawDeer(ctx, cam, d, t));
  for (const w of state.wolves) push(w.y, () => drawWolf(ctx, cam, w, t));
  for (const s of SHRINES) push(s.y, () => drawShrine(ctx, cam, s, state.quest.lit.has(s.id), t, night));
  for (const lm of LANDMARKS) if (visible(cam, lm.x, lm.y, 620)) push(lm.y + (lm.kind === 'bridge' ? -40 : 0), () => drawLandmark(ctx, cam, lm, t, night));
  const questNpcIds = new Set(['tomas', 'wren', 'sana', 'mira', 'pip']);
  for (const n of state.npcs) push(n.y, () => drawNpc(ctx, cam, n, t, night, questNpcIds.has(n.id)));
  push(state.vehicle.y, () => {
    drawVehicle(ctx, cam, state.vehicle, t, night, state.driving ? state.player : null);
    if (state.driving) {
      const seat = { ...state.player, y: state.player.y - 68, moving: false };
      drawCharacter(ctx, cam, seat, t, { scale: 1.26, night });
    }
  });
  if (!state.driving) push(state.player.y, () => drawCharacter(ctx, cam, state.player, t, { night }));
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.fn();

  if (state.attract) labelPill(ctx, VIEW_W / 2, VIEW_H - 196, '✦ attract mode — press any key to play ✦', { size: 18 });
  drawSkyTint(ctx, state.dayT, t);
  drawWeather(ctx, state.region, state.dayT, t, cam.x, cam.y);
  if (night < 0.55) drawBirds(ctx, t, state.dayT);
  drawVignette(ctx);

  const overlay = state.showMap || state.showQuests || state.showHelp;
  if (!overlay) {
    drawQuestPanel(ctx, state);
    drawCompass(ctx, state);
    drawStatus(ctx, state);
    drawBars(ctx, state);
    drawMinimap(ctx, state);
    drawControlsHint(ctx, state);
    drawBanner(ctx, state);
    drawPrompt(ctx, state);
    drawDialogue(ctx, state);
  }
  if (state.showMap) drawFullMap(ctx, state);
  if (state.showQuests) drawQuestLog(ctx, state);
  if (state.showHelp) drawHelp(ctx);
}

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  update(state.shotMode ? 0.016 : dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
