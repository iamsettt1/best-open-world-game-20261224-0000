// main.js — Aurelia Vale game loop: state, camera, interactions, discovery,
// wolves, idle attract mode and the render pipeline. Starts playable on load.
import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, SQUASH, DAY_LENGTH, clamp, dist, labelPill } from './config.js';
import { LANDMARKS, NPCS, SHRINES, buildScatter, biomeAt, distToRiver, inLake, inWater, inIsle, onDock, walkableLand, BOAT_HOME, ISLE_CHEST, SEA_Y } from './world-data.js';
import { drawTerrain, projector, visible } from './terrain-render.js';
import { drawTree, drawPine, drawRock, drawCactus, drawHouse, drawLanternPost, drawShrine, drawSheep, drawShard, drawDeer, drawBirds, drawChest } from './entities.js';
import { drawLandmark } from './landmarks.js';
import { makePlayer, updatePlayer, drawCharacter } from './player.js';
import { makeVehicle, updateVehicle, drawVehicle } from './vehicle.js';
import { makeBoat, updateBoat, drawBoat, windAt } from './boat.js';
import { makeQuestState, currentObjective, tryLightShrine, nearestLitShrine, nextLitShrineAfter, litCount } from './quests.js';
import { makeNpcState, updateNpcs, drawNpc, nearestNpc } from './npcs.js';
import { drawMinimap, drawFullMap } from './minimap.js';
import { drawQuestPanel, drawCompass, drawStatus, drawBars, drawControlsHint, drawBanner, drawPrompt, drawDialogue, drawQuestLog, drawHelp, drawStormChip } from './hud.js';
import { drawSkyTint, drawWeather, drawVignette, darknessAt, stormAt, drawStorm } from './day-night.js';
import { makeAudio } from './audio-synth.js';
import { makeInput } from './input.js';
import { applyShot } from './shots.js';
import {
  makeSystems, waterKindAt, castLine, stepFishing, reelIn, craft, eatMeal, useOil,
  buyGood, sellGood, buySatchel, stepEvents, stepBuffs, tryEventInteract, eventLabel,
  EVENT_KINDS, CAMPFIRES, MARKETS, nearestCampfire, nearestMarket,
  drawCampfire, drawMarketStall, drawFishing, drawEventWorld,
  drawSatchelStrip, drawEventChip, drawReelBar, drawInventory, drawTradePanel,
  drawCampfirePanel, speedMul, lanternMul,
} from './systems.js';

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
  boat: makeBoat(BOAT_HOME.x, BOAT_HOME.y, BOAT_HOME.angle),
  driving: false, sailing: false, onRoad: true,
  wind: windAt(0, 0), storm: 0, stormWas: 0, flash: 0, boltSeed: 1, nextBolt: 4,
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
  sys: makeSystems(), // fishing/crafting, trade cargo, world events
  showMap: false, showQuests: false, showHelp: false,
  showInv: false, showCampfire: false, tradeMarketId: null,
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
  if (state.sys.fishing) { // SPACE again: reel in / strike on the bite
    const res = reelIn(state.sys);
    if (res && res.type === 'caught') {
      pl.coins += res.perfect ? 6 : 0;
      audio.chime('pickup');
      banner(`${res.perfect ? 'Perfect catch! ' : 'Caught: '}${res.fish.icon} ${res.fish.name}`,
        `In your satchel (I) · cook it at a campfire 🔥${res.perfect ? ' · +6◉ style bonus' : ''}`, 3.2);
    } else if (res && res.type === 'escaped') {
      banner('It slipped the hook…', 'Stop the marker in the gold zone next bite 🎣', 2.4);
    }
    return;
  }
  if (!state.quest.chestOpened && dist(pl.x, pl.y, ISLE_CHEST.x, ISLE_CHEST.y) < 190) {
    state.quest.chestOpened = true;
    pl.coins += 120;
    state.quest.shards = Math.min(30, state.quest.shards + 1);
    audio.chime('shrine');
    banner('Treasure of Lantern Isle!', '+120 coins · +1 star-shard · the isle lantern burns bright', 5);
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
  const evDone = tryEventInteract(state.sys, pl);
  if (evDone) { payEvent(evDone.event); return; }
  if (nearestCampfire(pl.x, pl.y)) { state.showCampfire = true; audio.chime('talk'); return; }
  const npc = nearestNpc(state.npcs, pl.x, pl.y);
  if (npc) { say(npc, 0); return; }
  if (waterKindAt(pl.x, pl.y)) { // cast a line at the water's edge
    castLine(state.sys, pl);
    audio.chime('talk');
    banner('🎣 Line cast', 'Wait for the bite, then SPACE — stop the marker in the gold!', 2.6);
  }
}
// Pay out a finished world event (banner + coins / shard / meal).
function payEvent(ev) {
  const pl = state.player, sys = state.sys;
  audio.chime('shrine');
  if (ev.kind === 'traveler') {
    pl.coins += 45;
    banner('🧭 Traveler guided home! +45◉', '“The lantern-keeper found me!” — word spreads');
  } else if (ev.kind === 'wolves') {
    pl.coins += 40; sys.meals++;
    banner('🐺 Wolf pack scattered! +40◉', 'The road is safe — a grateful farmer adds a meal 🍲');
  } else if (ev.kind === 'meteor') {
    pl.coins += 30;
    state.quest.shards = Math.min(30, state.quest.shards + 1);
    banner(`☄️ Meteor shard claimed! ★ ${state.quest.shards}/30`, '+30◉ · still warm from the sky');
  } else if (ev.kind === 'caravan') {
    pl.coins += 70;
    banner(`🐴 Caravan delivered to ${ev.destName}! +70◉`, 'The merchant pays well for a safe road');
  }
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
// Nearest standable shore around the boat (pier, isle sand, beach, lake bank).
function shoreLanding(b) {
  let best = null, bestD = 1e9;
  for (let r = 130; r <= 480; r += 46)
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const x = b.x + Math.cos(a) * r, y = b.y + Math.sin(a) * r;
      if (x < 90 || x > WORLD_W - 90 || y < 90 || y > WORLD_H - 90) continue;
      if (!walkableLand(x, y) || (inWater(x, y) && !onDock(x, y))) continue;
      if (r < bestD) { bestD = r; best = { x, y }; }
    }
  return best;
}
function toggleBoat() {
  const pl = state.player, b = state.boat;
  if (state.sailing) {
    if (b.speed > 280) { banner('Too fast to step ashore', 'Furl the sail with S and slow down first', 2.4); return; }
    const land = shoreLanding(b);
    if (!land) { banner('Open water', 'Sail closer to a shore, pier or Lantern Isle to step ashore', 2.8); return; }
    state.sailing = false; b.occupied = false; b.sail = 0;
    pl.x = land.x; pl.y = land.y; pl.vx = pl.vy = 0; pl.clickTarget = null;
    banner(inIsle(pl.x, pl.y, 40) ? 'Lantern Isle' : 'Ashore', inIsle(pl.x, pl.y, 40) ? 'Follow the signpost — treasure ahead ★' : 'E near the boat to sail again', 3);
  } else if (dist(pl.x, pl.y, b.x, b.y) < 280) {
    state.sailing = true; b.occupied = true;
    pl.clickTarget = null;
    banner('Mira’s Sailboat ⛵', 'W raise sail · S furl · A/D steer · wind dial shows knots', 3.2);
  }
}
function pressE() {
  if (state.sailing) { toggleBoat(); return; }
  if (state.driving) { toggleVehicle(); return; }
  const pl = state.player;
  const dBoat = dist(pl.x, pl.y, state.boat.x, state.boat.y);
  const dCart = dist(pl.x, pl.y, state.vehicle.x, state.vehicle.y);
  if (dBoat < 280 && dBoat <= dCart) toggleBoat();
  else toggleVehicle();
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

  // storm front + wind (frozen in screenshot presets so shots stay clean)
  state.storm = state.shotMode === 'storm' ? 0.92 : state.shotMode ? 0 : stormAt(state.t);
  state.wind = windAt(state.t, state.storm);
  if (state.storm > 0.25 && state.stormWas <= 0.25 && !state.shotMode)
    banner('⛈ Storm over the Vale', 'Gusts shove cart and boat — keep your lantern high!', 4.5);
  if (state.storm < 0.05 && state.stormWas >= 0.25 && !state.shotMode)
    banner('The storm passes', 'Calm water, clear road — sail on, lantern-keeper', 3.2);
  state.stormWas = state.storm;
  state.flash = state.shotMode === 'storm' ? 0.55 : Math.max(0, state.flash - dt * 2.6);
  if (state.storm > 0.35 && !state.shotMode) {
    state.nextBolt -= dt;
    if (state.nextBolt <= 0) {
      state.flash = 1;
      state.boltSeed = Math.floor(Math.random() * 100000);
      state.nextBolt = 2.5 + Math.random() * 5.5;
      audio.thunder();
    }
  }

  if (input.wasPressed('KeyM')) state.showMap = !state.showMap;
  if (input.wasPressed('KeyQ')) state.showQuests = !state.showQuests;
  if (input.wasPressed('KeyH')) state.showHelp = !state.showHelp;
  if (input.wasPressed('KeyI')) state.showInv = !state.showInv;
  if (input.wasPressed('Escape')) {
    state.showMap = state.showQuests = state.showHelp = state.showInv = state.showCampfire = false;
    state.tradeMarketId = null; state.dialogue = null;
  }
  if (input.wasPressed('Digit0')) banner(audio.toggleMute() ? 'Music off' : 'Music on', '', 1.6);
  if (input.wasPressed('KeyU') && !state.driving && !state.sailing) {
    const res = useOil(state.sys);
    banner(res.ok ? '🪔 Lantern oil' : 'No oil yet', res.msg, 2.8);
    if (res.ok) audio.chime('pickup');
  }
  if (input.wasPressed('KeyT') && !state.driving && !state.sailing) {
    if (state.tradeMarketId) state.tradeMarketId = null;
    else {
      const market = nearestMarket(pl.x, pl.y);
      if (market) { state.tradeMarketId = market.id; audio.chime('talk'); }
    }
  }
  // panel number keys: campfire recipes, trade buy/sell, satchel eat
  const digit = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'].findIndex((c) => input.wasPressed(c));
  if (digit >= 0) {
    const shift = input.isDown('ShiftLeft', 'ShiftRight');
    let res = null;
    if (state.showCampfire && digit < 4) res = craft(state.sys, pl, ['cook', 'eat', 'oil', 'patch'][digit]);
    else if (state.tradeMarketId) {
      const market = MARKETS.find((m) => m.id === state.tradeMarketId);
      const goodId = ['salt', 'silk', 'spice', 'timber'][digit];
      if (digit === 4 && market.id === 'harbor') res = buySatchel(state.sys, pl);
      else if (goodId) res = market.id === 'harbor' && !shift
        ? buyGood(state.sys, pl, goodId) : sellGood(state.sys, pl, market, goodId);
    } else if (state.showInv && digit === 0) res = eatMeal(state.sys, pl);
    if (res) { banner(res.ok ? '✦' : 'Not yet', res.msg, 3.2); if (res.ok) audio.chime('pickup'); }
  }
  const panelOpen = state.showCampfire || state.tradeMarketId;
  if (input.wasPressed('KeyE') && !state.showMap && !panelOpen) pressE();
  if (input.wasPressed('Space') && !state.showMap && !state.driving && !state.sailing) {
    if (state.showCampfire) state.showCampfire = false;
    else if (!state.tradeMarketId) interact();
  }
  if (input.wasPressed('KeyF') && !state.driving && !state.sailing && !panelOpen) fastTravel();

  // idle attract: after 20s without input a gentle autopilot walks the road
  const dir = input.moveDir();
  const anyInput = dir.active || input.anyPressed() || input.mouse.down;
  state.idleT = anyInput ? 0 : state.idleT + dt;
  if (state.idleT > 20 && !state.shotMode) state.attract = true;
  if (anyInput) state.attract = false;

  const frozen = state.showMap || state.showQuests || state.showHelp || state.showCampfire || state.tradeMarketId;
  if (!frozen && !state.shotMode) {
    if (state.sailing) {
      const throttle = (input.isDown('KeyW', 'ArrowUp') ? 1 : 0) + (input.isDown('KeyS', 'ArrowDown') ? -1 : 0);
      const steer = (input.isDown('KeyD', 'ArrowRight') ? 1 : 0) + (input.isDown('KeyA', 'ArrowLeft') ? -1 : 0);
      const b = state.boat;
      updateBoat(b, { throttle, steer }, dt, state.wind, state.storm,
        (x, y) => inWater(x, y) && x > 70 && x < WORLD_W - 70 && y > 70 && y < WORLD_H - 60,
        speedMul(state.sys));
      pl.x = b.x; pl.y = b.y; pl.angle = b.angle; pl.face = Math.cos(b.angle) >= 0 ? 1 : -1;
      pl.stamina = clamp(pl.stamina + 14 * dt, 0, pl.maxStamina);
    } else if (state.driving) {
      const throttle = (input.isDown('KeyW', 'ArrowUp') ? 1 : 0) + (input.isDown('KeyS', 'ArrowDown') ? -1 : 0);
      const steer = (input.isDown('KeyD', 'ArrowRight') ? 1 : 0) + (input.isDown('KeyA', 'ArrowLeft') ? -1 : 0);
      state.onRoad = updateVehicle(v, { throttle, steer }, dt, speedMul(state.sys));
      if (state.storm > 0.05) { // storm gusts shove the sail-cart sideways
        const push = state.storm * state.wind.gust * 165 * dt;
        v.x += Math.cos(state.wind.angle) * push;
        v.y += Math.sin(state.wind.angle) * push;
      }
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
      const prevX = pl.x, prevY = pl.y;
      updatePlayer(pl, wish, input.isDown('ShiftLeft', 'ShiftRight'), dt,
        state.sys.fedT > 0 ? 0.5 : 1);
      if (state.sys.fishing && dir.active) state.sys.fishing = null; // walking reels in
      // feet stay on land / piers / Lantern Isle (lake + river stay wadeable);
      // the open sea needs the sailboat
      const feetOk = (x, y) => walkableLand(x, y) || inLake(x, y) || distToRiver(x, y) < 95;
      if (!feetOk(pl.x, pl.y)) {
        if (feetOk(pl.x, prevY)) pl.y = prevY;
        else if (feetOk(prevX, pl.y)) pl.x = prevX;
        else { pl.x = prevX; pl.y = prevY; }
        if (pl.clickTarget && !feetOk(pl.clickTarget.x, pl.clickTarget.y)) pl.clickTarget = null;
      }
    }
    // world bounds (sailing player rides the boat, clamped by water test)
    pl.x = clamp(pl.x, 90, WORLD_W - 90);
    pl.y = clamp(pl.y, 90, WORLD_H - 80);
    v.x = clamp(v.x, 90, WORLD_W - 90);
    v.y = clamp(v.y, 90, SEA_Y + 60);
    updateNpcs(state.npcs, dt, state.t);
    updatePickups(dt);
    updateWolves(dt);
    updateDiscovery();
    // depth systems: buffs, fishing bite timer, rotating world events
    stepBuffs(state.sys, dt);
    const fishRes = stepFishing(state.sys, dt);
    if (fishRes && fishRes.type === 'bite') { audio.chime('pickup'); banner('🎣 BITE!', 'SPACE — stop the marker in the gold!', 1.6); }
    if (fishRes && fishRes.type === 'escaped') banner('It slipped away…', 'Cast again with SPACE at the water 🎣', 2.2);
    for (const notice of stepEvents(state.sys, dt, pl)) {
      if (notice.type === 'spawned') {
        audio.chime('shrine');
        banner(`${EVENT_KINDS[notice.event.kind].icon} ${EVENT_KINDS[notice.event.kind].title}`,
          `${eventLabel(notice.event)} · ◆ marker on your map`, 5);
      } else if (notice.type === 'done') payEvent(notice.event);
      else if (notice.type === 'expired')
        banner('The moment passes…', `${EVENT_KINDS[notice.event.kind].title} — another chance will come`, 3);
      else if (notice.type === 'demand')
        banner('⚖ Market demand shifts!', `${notice.good.name} now pays ×1.5 at ${notice.market.name}`, 4);
    }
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
    if (state.sailing) {
      state.prompt = shoreLanding(state.boat) && state.boat.speed <= 280
        ? 'E — step ashore ⚓'
        : 'W raise sail · A/D steer · sail to a shore to land';
    }
    else if (state.driving) state.prompt = 'E — step off the sail-cart';
    else if (state.sys.fishing)
      state.prompt = state.sys.fishing.phase === 'bite' ? '🎣 BITE! SPACE — reel in the gold!' : '🎣 Waiting for a bite… (move to reel in)';
    else if (dist(pl.x, pl.y, state.boat.x, state.boat.y) < 280 &&
             dist(pl.x, pl.y, state.boat.x, state.boat.y) <= dist(pl.x, pl.y, v.x, v.y))
      state.prompt = 'E — board Mira’s sailboat ⛵ (Lantern Isle east!)';
    else if (dist(pl.x, pl.y, v.x, v.y) < 230) state.prompt = 'E — ride the sail-cart ⛵';
    else {
      const dark = SHRINES.find((s) => !state.quest.lit.has(s.id) && dist(pl.x, pl.y, s.x, s.y) < 190);
      const npc = nearestNpc(state.npcs, pl.x, pl.y);
      const market = nearestMarket(pl.x, pl.y);
      const ev = state.sys.event;
      if (state.sys.fishing)
        state.prompt = state.sys.fishing.phase === 'bite' ? '🎣 BITE! SPACE — reel in the gold!' : '🎣 Waiting for a bite… (move to reel in)';
      else if (!state.quest.chestOpened && dist(pl.x, pl.y, ISLE_CHEST.x, ISLE_CHEST.y) < 190)
        state.prompt = 'SPACE — open the treasure chest ★';
      else if (dark) state.prompt = `SPACE — light the ${dark.name} 🔥`;
      else if (ev && (ev.kind === 'traveler' || ev.kind === 'meteor') && dist(pl.x, pl.y, ev.x, ev.y) < 220)
        state.prompt = ev.kind === 'traveler' ? 'SPACE — guide the traveler home 🧭' : 'SPACE — claim the meteor shard ☄️';
      else if (nearestCampfire(pl.x, pl.y)) state.prompt = 'SPACE — campfire: cook fish, craft oil & sail patches 🔥';
      else if (market) state.prompt = market.id === 'harbor'
        ? 'T — Harbor Market: buy cargo cheap, sell it dear across the Vale ⚖'
        : `T — trade at ${market.name} ⚖`;
      else if (npc && !state.dialogue) state.prompt = `SPACE — talk to ${npc.name}`;
      else if (waterKindAt(pl.x, pl.y)) state.prompt = 'SPACE — cast a fishing line 🎣';
      else if (nearestLitShrine(state.quest, pl.x, pl.y)) state.prompt = 'F — fast-travel to the next lit shrine';
    }
  }

  // camera follows with lookahead
  const focus = state.sailing ? state.boat : state.driving ? v : pl;
  const lookX = state.sailing ? Math.cos(state.boat.angle) * clamp(state.boat.speed * 0.34, 0, 320)
    : state.driving ? Math.cos(v.angle) * clamp(Math.abs(v.speed) * 0.34, 0, 320) : pl.vx * 0.32;
  const lookY = state.sailing ? Math.sin(state.boat.angle) * clamp(state.boat.speed * 0.34, 0, 320)
    : state.driving ? Math.sin(v.angle) * clamp(Math.abs(v.speed) * 0.34, 0, 320) : pl.vy * 0.32;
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
  if (night > 0.5 && state.wolves.length < 3 && Math.random() < dt * 0.05 && !state.driving && !state.sailing) {
    const a = Math.random() * 6.28;
    state.wolves.push({ x: pl.x + Math.cos(a) * 900, y: pl.y + Math.sin(a) * 700, phase: Math.random() * 6, hp: 1 });
  }
  for (const w of state.wolves) {
    const d = dist(w.x, w.y, pl.x, pl.y);
    const dirSign = d < 300 * lanternMul(state.sys) ? -1 : 1; // lantern (oil!) keeps them at bay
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
  // storm gloom counts as darkness for lanterns: their glow carries further
  const night = clamp(darknessAt(state.dayT) + state.storm * 0.55, 0, 1);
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
  if (state.player.clickTarget && !state.driving && !state.sailing) {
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
  for (const fire of CAMPFIRES) if (visible(cam, fire.x, fire.y, 240))
    push(fire.y, () => drawCampfire(ctx, cam, fire, t, night, dist(state.player.x, state.player.y, fire.x, fire.y) < 300));
  for (const market of MARKETS) if (visible(cam, market.x, market.y, 320))
    push(market.y, () => drawMarketStall(ctx, cam, market, t, night, state.sys.demand,
      dist(state.player.x, state.player.y, market.x, market.y) < 340));
  if (state.sys.event) push(state.sys.event.y + 30, () => drawEventWorld(ctx, cam, state.sys, t, night));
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
  push(ISLE_CHEST.y, () => drawChest(ctx, cam, ISLE_CHEST, state.quest.chestOpened, t));
  push(state.boat.y, () => {
    drawBoat(ctx, cam, state.boat, t, night, state.wind);
    if (state.sailing) {
      const seat = { ...state.player, x: state.boat.x - Math.cos(state.boat.angle) * 26, y: state.boat.y - 74, moving: false };
      drawCharacter(ctx, cam, seat, t, { scale: 1.22, night });
    }
  });
  if (!state.driving && !state.sailing) push(state.player.y, () =>
    drawCharacter(ctx, cam, state.player, t, { night, lanternMul: lanternMul(state.sys) }));
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.fn();
  drawFishing(ctx, cam, state.sys, state.player, t);

  if (state.attract) labelPill(ctx, VIEW_W / 2, VIEW_H - 196, '✦ attract mode — press any key to play ✦', { size: 18 });
  drawSkyTint(ctx, state.dayT, t);
  if (state.storm > 0.03 || state.flash > 0.02)
    drawStorm(ctx, t, state.storm, state.wind.angle, state.flash, state.boltSeed);
  else
    drawWeather(ctx, state.region, state.dayT, t, cam.x, cam.y);
  if (night < 0.55 && state.storm < 0.1) drawBirds(ctx, t, state.dayT);
  drawVignette(ctx);

  const overlay = state.showMap || state.showQuests || state.showHelp || state.showCampfire || state.tradeMarketId;
  if (!overlay) {
    drawQuestPanel(ctx, state);
    drawCompass(ctx, state);
    drawStormChip(ctx, state);
    drawEventChip(ctx, state);
    drawStatus(ctx, state);
    drawBars(ctx, state);
    drawMinimap(ctx, state);
    drawSatchelStrip(ctx, state);
    drawControlsHint(ctx, state);
    drawReelBar(ctx, state);
    drawBanner(ctx, state);
    drawPrompt(ctx, state);
    drawDialogue(ctx, state);
    if (state.showInv) drawInventory(ctx, state);
  }
  if (state.showMap) drawFullMap(ctx, state);
  if (state.showQuests) drawQuestLog(ctx, state);
  if (state.showHelp) drawHelp(ctx);
  if (state.showCampfire) drawCampfirePanel(ctx, state);
  if (state.tradeMarketId) drawTradePanel(ctx, state);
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
