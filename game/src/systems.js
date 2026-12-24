// systems.js — the depth layer of Aurelia Vale: fishing + campfire cooking /
// crafting, harbor trade routes (buy cheap, haul, sell dear), and rotating
// world events. Pure logic helpers are exported so they can be simulated
// headlessly; drawing uses the same projector as the rest of the world.
import { VIEW_W, VIEW_H, roundRect, clamp, dist, labelPill } from './config.js';
import { SHRINES, SEA_Y, LAKE, biomeAt, distToRiver, inLake, onDock } from './world-data.js';
import { projector, visible } from './terrain-render.js';
import { shadow } from './entities.js';
import { drawCharacter } from './player.js';

// ---- fishing ---------------------------------------------------------------
// Six fish, each tied to a water/biome so where you cast matters.
export const FISH = [
  { id: 'sardine',  name: 'Harbor Sardine',  icon: '🐟', spot: 'the Shimmering Sea',  value: 8 },
  { id: 'sturgeon', name: 'Golden Sturgeon', icon: '✨', spot: 'the Shimmering Sea (rare)', value: 60 },
  { id: 'trout',    name: 'River Trout',     icon: '🐠', spot: 'the river',           value: 12 },
  { id: 'eel',      name: 'Marsh Eel',       icon: '🪱', spot: 'the Marsh of Reeds',  value: 16 },
  { id: 'koi',      name: 'Lantern Koi',     icon: '🏮', spot: 'the waterfall lake',  value: 22 },
  { id: 'char',     name: 'Snowpeak Char',   icon: '❄️', spot: 'the cold north lake', value: 30 },
];
export const fishById = (id) => FISH.find((f) => f.id === id);
// Weighted catch table per water kind: [fishId, weight].
export const CATCH_TABLE = {
  sea:   [['sardine', 62], ['trout', 18], ['sturgeon', 7], ['koi', 13]],
  river: [['trout', 58], ['sardine', 16], ['eel', 16], ['koi', 10]],
  marsh: [['eel', 52], ['trout', 24], ['koi', 14], ['sardine', 10]],
  lake:  [['koi', 46], ['trout', 28], ['char', 16], ['eel', 10]],
  cold:  [['char', 48], ['koi', 24], ['trout', 28]],
};
// Which water is the player standing at? null = no fishing here.
export function waterKindAt(x, y) {
  const lakeD = Math.hypot((x - LAKE.x) / LAKE.rx, (y - LAKE.y) / LAKE.ry);
  if (lakeD < 1.45) return y < LAKE.y - 60 ? 'cold' : 'lake';
  if (onDock(x, y) || y > SEA_Y - 300) return 'sea';
  if (distToRiver(x, y) < 210) return biomeAt(x, y) === 'Marsh of Reeds' ? 'marsh' : 'river';
  if (inLake(x, y)) return 'lake';
  return null;
}
// Roll a catch. perfect=true (dead-centre reel) doubles rare-fish weight.
export function rollCatch(kind, rng = Math.random, perfect = false) {
  const table = (CATCH_TABLE[kind] || CATCH_TABLE.river)
    .map(([id, w]) => [id, perfect && (id === 'sturgeon' || id === 'char' || id === 'koi') ? w * 2.4 : w]);
  const total = table.reduce((s, [, w]) => s + w, 0);
  let r = rng() * total;
  for (const [id, w] of table) { r -= w; if (r <= 0) return fishById(id); }
  return fishById(table[0][0]);
}
// Reel timing: marker sweeps 0..1, centre is perfect.
export function reelOutcome(marker) {
  const d = Math.abs(marker - 0.5);
  if (d <= 0.09 + 1e-9) return 'perfect';
  if (d <= 0.26 + 1e-9) return 'caught';
  return 'escaped';
}

// ---- campfires, cooking, crafting ------------------------------------------
// A campfire crackles beside every shrine and in Harbor Town: cook fish into
// stamina meals, render lantern oil, patch your sails faster.
export const CAMPFIRES = [
  ...SHRINES.map((s) => ({ id: `fire-${s.id}`, x: s.x + 175, y: s.y + 125, name: `${s.name} campfire` })),
  { id: 'fire-harbor-town', x: 2590, y: 3820, name: 'Harbor Town campfire' },
];
export const RECIPES = [
  { key: '1', id: 'cook',  label: 'Cook a fish → stamina meal', cost: '1 fish' },
  { key: '2', id: 'eat',   label: 'Eat a meal (full stamina, +♥, well-fed)', cost: '1 meal' },
  { key: '3', id: 'oil',   label: 'Render lantern oil (brighter night glow)', cost: '2 fish' },
  { key: '4', id: 'patch', label: 'Patch sails (+12% cart & boat speed)', cost: '1 fish + 20◉' },
];
export const PATCH_MAX = 3;
export const OIL_SECONDS = 210;
export const FED_SECONDS = 160;

// ---- trade routes ------------------------------------------------------------
// Buy cargo cheap at the Harbor market, haul it across the Vale, sell where
// it is scarce. Route choice is money: silk → Castle, spice → Volcano,
// timber → Desert/Observatory, salt → Observatory. A rotating "in demand"
// market pays ×1.5, so the best route keeps changing.
export const GOODS = [
  { id: 'salt',   name: 'Salt',   icon: '🧂', buy: 6,  hint: 'Observatory pays best' },
  { id: 'silk',   name: 'Silk',   icon: '🧵', buy: 28, hint: 'Castle Ruin pays best' },
  { id: 'spice',  name: 'Spice',  icon: '🌶️', buy: 18, hint: 'Volcano Shrine pays best' },
  { id: 'timber', name: 'Timber', icon: '🪵', buy: 10, hint: 'Desert & Observatory pay best' },
];
export const goodById = (id) => GOODS.find((g) => g.id === id);
// sell[goodId] = coins a market pays per unit. Harbor buys back at a loss.
export const MARKETS = [
  { id: 'harbor',      name: 'Harbor Market',        x: 2810, y: 3605, sell: { salt: 4,  silk: 22, spice: 14, timber: 7 } },
  { id: 'windmill',    name: 'Windmill Market',      x: 1720, y: 2720, sell: { salt: 11, silk: 38, spice: 26, timber: 7 } },
  { id: 'elder',       name: 'Elder Tree Market',    x: 1560, y: 1270, sell: { salt: 14, silk: 52, spice: 30, timber: 6 } },
  { id: 'bridge',      name: 'Stone Bridge Market',  x: 3430, y: 2880, sell: { salt: 9,  silk: 34, spice: 24, timber: 16 } },
  { id: 'castle',      name: 'Castle Market',        x: 4680, y: 1830, sell: { salt: 16, silk: 64, spice: 38, timber: 22 } },
  { id: 'observatory', name: 'Observatory Market',   x: 5310, y: 690,  sell: { salt: 19, silk: 58, spice: 34, timber: 30 } },
  { id: 'desert',      name: 'Ember Desert Market',  x: 5330, y: 2580, sell: { salt: 8,  silk: 44, spice: 21, timber: 26 } },
  { id: 'volcano',     name: 'Volcano Market',       x: 5760, y: 3470, sell: { salt: 13, silk: 46, spice: 52, timber: 18 } },
];
export const marketById = (id) => MARKETS.find((m) => m.id === id);
export function bestSellMarket(goodId, demand = null) {
  let best = null;
  for (const m of MARKETS) {
    if (m.id === 'harbor') continue;
    const price = sellPrice(m, goodId, demand);
    if (!best || price > best.price) best = { market: m, price };
  }
  return best;
}
export function sellPrice(market, goodId, demand = null) {
  const base = market.sell[goodId];
  return demand && demand.marketId === market.id && demand.goodId === goodId
    ? Math.round(base * 1.5) : base;
}

// ---- state -------------------------------------------------------------------
export function makeSystems() {
  return {
    fish: {},            // fishId -> count
    meals: 0, oil: 0,    // crafted supplies
    patchLv: 0,          // sail patches fitted (cart + boat speed)
    goods: {},           // goodId -> cargo units
    cargoCap: 8, satchels: 0,
    fedT: 0, oilT: 0,    // active buff timers
    fishing: null,       // {phase:'wait'|'bite', t, marker, dir, kind, bx, by}
    demand: { marketId: 'castle', goodId: 'silk', t: 110 },
    event: null,         // active world event (see EVENT_KINDS)
    nextEventT: 28, eventSeq: 0,
    stats: { caught: 0, cooked: 0, trades: 0, profit: 0, eventsDone: 0 },
  };
}
export const totalFish = (sys) => Object.values(sys.fish).reduce((s, n) => s + n, 0);
export const cargoUsed = (sys) => Object.values(sys.goods).reduce((s, n) => s + n, 0);
export const speedMul = (sys) => 1 + 0.12 * sys.patchLv;
export const lanternMul = (sys) => (sys.oilT > 0 ? 1.85 : 1);

// ---- actions (return {ok, msg} so the HUD can banner the result) -------------
export function buyGood(sys, player, goodId) {
  const good = goodById(goodId);
  if (cargoUsed(sys) >= sys.cargoCap) return { ok: false, msg: `Cargo full (${sys.cargoCap}) — sell something first!` };
  if (player.coins < good.buy) return { ok: false, msg: `Need ${good.buy}◉ for ${good.name}` };
  player.coins -= good.buy;
  sys.goods[goodId] = (sys.goods[goodId] || 0) + 1;
  sys.stats.trades++;
  const best = bestSellMarket(goodId, sys.demand);
  return { ok: true, msg: `Bought ${good.icon} ${good.name} for ${good.buy}◉ — ${best.market.name} pays ${best.price}◉` };
}
export function sellGood(sys, player, market, goodId) {
  if (!sys.goods[goodId]) return { ok: false, msg: `No ${goodById(goodId).name} in your cargo` };
  const price = sellPrice(market, goodId, sys.demand);
  sys.goods[goodId]--;
  player.coins += price;
  sys.stats.trades++;
  sys.stats.profit += price - goodById(goodId).buy;
  const hot = sys.demand && sys.demand.marketId === market.id && sys.demand.goodId === goodId;
  return { ok: true, msg: `Sold ${goodById(goodId).icon} ${goodById(goodId).name} for ${price}◉${hot ? ' (in demand ×1.5!)' : ''}` };
}
export function buySatchel(sys, player) {
  if (sys.satchels >= 2) return { ok: false, msg: 'Cargo satchel is already fully expanded' };
  if (player.coins < 60) return { ok: false, msg: 'Need 60◉ for a cargo satchel' };
  player.coins -= 60;
  sys.satchels++; sys.cargoCap += 4;
  return { ok: true, msg: `Cargo satchel fitted — capacity ${sys.cargoCap}` };
}
function takeAnyFish(sys) {
  // Cook/render the least valuable fish first, keep the trophies.
  const owned = FISH.filter((f) => sys.fish[f.id] > 0).sort((a, b) => a.value - b.value);
  if (!owned.length) return null;
  sys.fish[owned[0].id]--;
  return owned[0];
}
export function craft(sys, player, recipeId) {
  if (recipeId === 'cook') {
    const f = takeAnyFish(sys);
    if (!f) return { ok: false, msg: 'No fish to cook — cast a line at the water (SPACE)' };
    sys.meals++; sys.stats.cooked++;
    return { ok: true, msg: `Cooked ${f.name} → stamina meal 🍲 (have ${sys.meals})` };
  }
  if (recipeId === 'eat') return eatMeal(sys, player);
  if (recipeId === 'oil') {
    if (totalFish(sys) < 2) return { ok: false, msg: 'Lantern oil needs 2 fish' };
    takeAnyFish(sys); takeAnyFish(sys);
    sys.oil++;
    return { ok: true, msg: `Rendered lantern oil 🪔 (have ${sys.oil}) — press U to pour` };
  }
  if (recipeId === 'patch') {
    if (sys.patchLv >= PATCH_MAX) return { ok: false, msg: 'Sails are already fully patched' };
    if (totalFish(sys) < 1) return { ok: false, msg: 'Sail patch needs 1 fish (glue!) + 20◉' };
    if (player.coins < 20) return { ok: false, msg: 'Sail patch needs 20◉ + 1 fish' };
    takeAnyFish(sys); player.coins -= 20; sys.patchLv++;
    return { ok: true, msg: `Sails patched Lv${sys.patchLv} — cart & boat +${sys.patchLv * 12}% speed ⛵` };
  }
  return { ok: false, msg: '' };
}
export function eatMeal(sys, player) {
  if (sys.meals < 1) return { ok: false, msg: 'No meals — cook a fish at a campfire' };
  sys.meals--;
  player.stamina = player.maxStamina;
  player.health = clamp(player.health + 35, 0, 100);
  sys.fedT = FED_SECONDS;
  return { ok: true, msg: 'Well-fed! Stamina full, sprint drains half 🍲' };
}
export function useOil(sys) {
  if (sys.oil < 1) return { ok: false, msg: 'No lantern oil — render 2 fish at a campfire' };
  sys.oil--;
  sys.oilT = OIL_SECONDS;
  return { ok: true, msg: 'Lantern oil poured — your glow reaches far tonight 🪔' };
}

// ---- fishing step --------------------------------------------------------------
// Cast: bobber lands toward the nearest water. Wait for the bite, then SPACE
// again while the reel marker sweeps — centre it for a perfect catch.
export function castLine(sys, player, rng = Math.random) {
  const kind = waterKindAt(player.x, player.y);
  if (!kind) return null;
  // Aim the bobber at the nearest watery sample around the player.
  let bx = player.x + Math.cos(player.angle) * 240, by = player.y + Math.sin(player.angle) * 240, bd = 1e9;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    for (const r of [170, 250, 340]) {
      const x = player.x + Math.cos(a) * r, y = player.y + Math.sin(a) * r;
      const wet = y > SEA_Y + 10 || inLake(x, y) || distToRiver(x, y) < 60;
      if (wet && r < bd) { bd = r; bx = x; by = y; }
    }
  }
  sys.fishing = { phase: 'wait', t: 1.1 + rng() * 2.1, marker: 0, dir: 1, kind, bx, by, biteT: 0 };
  return sys.fishing;
}
// Returns a result object on bite/resolve/escape, else null.
export function stepFishing(sys, dt, rng = Math.random) {
  const f = sys.fishing;
  if (!f) return null;
  if (f.phase === 'wait') {
    f.t -= dt;
    if (f.t <= 0) { f.phase = 'bite'; f.biteT = 2.8; f.marker = 0; f.dir = 1; return { type: 'bite' }; }
    return null;
  }
  f.biteT -= dt;
  f.marker += f.dir * dt * 1.55;
  if (f.marker > 1) { f.marker = 1; f.dir = -1; }
  if (f.marker < 0) { f.marker = 0; f.dir = 1; }
  if (f.biteT <= 0) { sys.fishing = null; return { type: 'escaped', why: 'too slow' }; }
  return null;
}
export function reelIn(sys, rng = Math.random) {
  const f = sys.fishing;
  if (!f) return null;
  if (f.phase === 'wait') { sys.fishing = null; return { type: 'reeled-empty' }; }
  const outcome = reelOutcome(f.marker);
  sys.fishing = null;
  if (outcome === 'escaped') return { type: 'escaped', why: 'off the mark' };
  const fish = rollCatch(f.kind, rng, outcome === 'perfect');
  sys.fish[fish.id] = (sys.fish[fish.id] || 0) + 1;
  sys.stats.caught++;
  return { type: 'caught', fish, perfect: outcome === 'perfect' };
}

// ---- dynamic world events ------------------------------------------------------
// Rotating events with a banner, map marker and a real reward: rescue a lost
// traveler, scatter a wolf pack with your lantern, claim a meteor shardfall,
// or escort a merchant caravan along the road.
export const EVENT_KINDS = {
  traveler: { icon: '🧭', title: 'Lost traveler!', verb: 'Reach them and press SPACE to guide them home', reward: '45◉' },
  wolves:   { icon: '🐺', title: 'Wolf pack on the road!', verb: 'Stand close — your lantern scatters them', reward: '40◉ + meal' },
  meteor:   { icon: '☄️', title: 'Meteor shardfall!', verb: 'Reach the crater and press SPACE to claim it', reward: '★ + 30◉' },
  caravan:  { icon: '🐴', title: 'Merchant caravan!', verb: 'Escort the caravan to its market — stay close', reward: '70◉' },
};
const EVENT_SPOTS = {
  traveler: [[2050, 2050], [3950, 1500], [4800, 2350], [1200, 3300]],
  wolves:   [[3250, 2300], [1950, 1080], [5050, 2150], [1420, 1900]],
  meteor:   [[4550, 1400], [950, 1650], [3900, 2450], [2400, 900]],
  caravan:  [ // [fromX, fromY, toMarketId]
    [2750, 3620, 'bridge'], [3250, 2820, 'castle'], [1650, 2620, 'harbor'], [4550, 1720, 'volcano'],
  ],
};
export function spawnEvent(sys, rng = Math.random) {
  const kinds = Object.keys(EVENT_KINDS);
  const kind = kinds[sys.eventSeq % kinds.length];
  sys.eventSeq++;
  const spots = EVENT_SPOTS[kind];
  const spot = spots[Math.floor(rng() * spots.length) % spots.length];
  const ev = { kind, tLeft: 170, stage: 0, holdT: 0, phase: rng() * 6.28 };
  if (kind === 'caravan') {
    const dest = marketById(spot[2]);
    ev.x = spot[0]; ev.y = spot[1]; ev.destId = spot[2];
    ev.destName = dest.name; ev.tx = dest.x; ev.ty = dest.y;
    ev.angle = Math.atan2(ev.ty - ev.y, ev.tx - ev.x);
  } else { ev.x = spot[0]; ev.y = spot[1]; }
  sys.event = ev;
  return ev;
}
export function eventLabel(ev) {
  const k = EVENT_KINDS[ev.kind];
  return ev.kind === 'caravan'
    ? `${k.icon} Caravan → ${ev.destName} · escort it!`
    : `${k.icon} ${k.title} ${k.verb}`;
}
// Step the active event / demand rotation. Returns {type,...} notices for the
// caller to banner + pay out ('spawned' | 'done' | 'expired' | 'demand').
export function stepEvents(sys, dt, player, rng = Math.random) {
  const notices = [];
  sys.demand.t -= dt;
  if (sys.demand.t <= 0) {
    const markets = MARKETS.filter((m) => m.id !== 'harbor');
    const m = markets[Math.floor(rng() * markets.length) % markets.length];
    const g = GOODS[Math.floor(rng() * GOODS.length) % GOODS.length];
    sys.demand = { marketId: m.id, goodId: g.id, t: 120 };
    notices.push({ type: 'demand', market: m, good: g });
  }
  if (!sys.event) {
    sys.nextEventT -= dt;
    if (sys.nextEventT <= 0) notices.push({ type: 'spawned', event: spawnEvent(sys, rng) });
    return notices;
  }
  const ev = sys.event;
  ev.tLeft -= dt;
  const d = dist(player.x, player.y, ev.x, ev.y);
  if (ev.kind === 'wolves') {
    if (d < 300) { ev.holdT += dt; if (ev.holdT >= 3.2) return finishEvent(sys, notices); }
    else ev.holdT = Math.max(0, ev.holdT - dt);
  } else if (ev.kind === 'caravan') {
    const dd = dist(ev.x, ev.y, ev.tx, ev.ty);
    if (d < 430 && dd > 90) { // caravan only rolls while you escort it
      const sp = 150 * dt;
      ev.angle = Math.atan2(ev.ty - ev.y, ev.tx - ev.x);
      ev.x += Math.cos(ev.angle) * sp;
      ev.y += Math.sin(ev.angle) * sp;
      ev.stage = clamp(1 - dd / 2600, 0, 1);
    }
    if (dd <= 110) return finishEvent(sys, notices);
  }
  if (ev.tLeft <= 0) {
    sys.event = null;
    sys.nextEventT = 40 + rng() * 35;
    notices.push({ type: 'expired', event: ev });
  }
  return notices;
}
function finishEvent(sys, notices) {
  const ev = sys.event;
  sys.event = null;
  sys.nextEventT = 45;
  sys.stats.eventsDone++;
  notices.push({ type: 'done', event: ev });
  return notices;
}
// SPACE interaction with an event at the player's feet (traveler / meteor).
export function tryEventInteract(sys, player) {
  const ev = sys.event;
  if (!ev || (ev.kind !== 'traveler' && ev.kind !== 'meteor')) return null;
  if (dist(player.x, player.y, ev.x, ev.y) > 220) return null;
  const notices = [];
  finishEvent(sys, notices);
  return notices[0];
}
export function stepBuffs(sys, dt) {
  sys.fedT = Math.max(0, sys.fedT - dt);
  sys.oilT = Math.max(0, sys.oilT - dt);
}

// ---- world drawing -------------------------------------------------------------
function panel(ctx, x, y, w, h, alpha = 0.9) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 5;
  ctx.fillStyle = `rgba(28,38,34,${alpha})`;
  roundRect(ctx, x, y, w, h, 16); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,201,77,0.8)'; ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 16); ctx.stroke();
}

export function drawCampfire(ctx, cam, fire, t, night, near) {
  const p = projector(cam), x = p.x(fire.x), y = p.y(fire.y), s = p.s * 1.25;
  if (night > 0.1) {
    const R = 150 * s * (0.92 + Math.sin(t * 7 + fire.x) * 0.08);
    const g = ctx.createRadialGradient(x, y - 18 * s, 4, x, y - 18 * s, R);
    g.addColorStop(0, `rgba(255,170,70,${0.5 * night})`);
    g.addColorStop(1, 'rgba(255,170,70,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y - 18 * s, R, 0, 6.29); ctx.fill();
  }
  shadow(ctx, x, y + 4 * s, 44 * s, 13 * s);
  ctx.fillStyle = '#6a6a72'; // stone ring
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 6.283;
    ctx.beginPath();
    ctx.ellipse(x + Math.cos(a) * 34 * s, y + Math.sin(a) * 13 * s, 11 * s, 8 * s, a, 0, 6.29);
    ctx.fill();
  }
  ctx.strokeStyle = '#6d4a2c'; ctx.lineWidth = 8 * s; ctx.lineCap = 'round'; // logs
  for (const a of [0.5, 2.4, 4.2]) {
    ctx.beginPath();
    ctx.moveTo(x - Math.cos(a) * 24 * s, y - Math.sin(a) * 8 * s);
    ctx.lineTo(x + Math.cos(a) * 24 * s, y + Math.sin(a) * 8 * s - 4 * s);
    ctx.stroke();
  }
  const fl = 1 + Math.sin(t * 11 + fire.x * 0.1) * 0.16; // layered flame
  for (const [w2, h2, c] of [[26, 58, '#e85a2a'], [18, 44, '#ffb347'], [10, 30, '#fff3c4']]) {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.moveTo(x - w2 * s, y - 4 * s);
    ctx.quadraticCurveTo(x - w2 * 0.4 * s, y - h2 * 0.6 * s * fl, x + Math.sin(t * 9 + fire.y) * 5 * s, y - h2 * s * fl);
    ctx.quadraticCurveTo(x + w2 * 0.4 * s, y - h2 * 0.6 * s * fl, x + w2 * s, y - 4 * s);
    ctx.quadraticCurveTo(x, y + 4 * s, x - w2 * s, y - 4 * s);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,210,120,0.9)'; // sparks
  for (let i = 0; i < 5; i++) {
    const ph = (t * 0.7 + i * 0.37 + fire.x * 0.001) % 1;
    ctx.beginPath();
    ctx.arc(x + Math.sin(i * 7 + t * 3) * 14 * s, y - (30 + ph * 70) * s, 2.4 * s, 0, 6.29);
    ctx.fill();
  }
  // cooking pot on a tripod + fish on a spit: the craft is visible
  ctx.strokeStyle = '#4a3423'; ctx.lineWidth = 3.4 * s;
  ctx.beginPath();
  ctx.moveTo(x - 30 * s, y); ctx.lineTo(x, y - 74 * s); ctx.lineTo(x + 30 * s, y);
  ctx.stroke();
  ctx.fillStyle = '#3d434b';
  ctx.beginPath(); ctx.ellipse(x, y - 52 * s, 17 * s, 13 * s, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#ffb347';
  ctx.beginPath(); ctx.ellipse(x, y - 60 * s, 14 * s, 5 * s, 0, 0, 6.29); ctx.fill();
  if (near) labelPill(ctx, x, y - 108 * s, '🔥 Campfire — SPACE', { size: 15 });
}

const AWNING = ['#c94f3a', '#3a7ca5', '#d98a3a', '#4e8f4a', '#7a4a8a', '#b83a5a', '#1f7a72', '#8a3324'];
export function drawMarketStall(ctx, cam, market, t, night, demand, near) {
  const p = projector(cam), x = p.x(market.x), y = p.y(market.y), s = p.s * 1.3;
  const idx = MARKETS.indexOf(market);
  shadow(ctx, x, y + 6 * s, 78 * s, 20 * s);
  // crates of goods either side
  for (const [dx, dy, c] of [[-72, -6, '#b8834f'], [64, -4, '#a9744a'], [52, -30, '#c98d5a']]) {
    ctx.fillStyle = c;
    ctx.fillRect(x + dx * s - 17 * s, y + dy * s - 30 * s, 34 * s, 30 * s);
    ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 2.4 * s;
    ctx.strokeRect(x + dx * s - 17 * s, y + dy * s - 30 * s, 34 * s, 30 * s);
    ctx.beginPath();
    ctx.moveTo(x + dx * s - 17 * s, y + dy * s - 30 * s);
    ctx.lineTo(x + dx * s + 17 * s, y + dy * s);
    ctx.stroke();
  }
  // sacks + barrels of salt/spice
  for (const [dx, c] of [[-44, '#e8dcc0'], [38, '#d98a3a']]) {
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.ellipse(x + dx * s, y - 16 * s, 15 * s, 18 * s, 0, 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'rgba(90,58,32,0.6)'; ctx.lineWidth = 2 * s; ctx.stroke();
  }
  // counter + posts
  ctx.fillStyle = '#8a5f3a';
  ctx.fillRect(x - 56 * s, y - 46 * s, 112 * s, 14 * s);
  ctx.fillStyle = '#6d4a2c';
  ctx.fillRect(x - 56 * s, y - 32 * s, 10 * s, 32 * s);
  ctx.fillRect(x + 46 * s, y - 32 * s, 10 * s, 32 * s);
  ctx.fillRect(x - 58 * s, y - 118 * s, 7 * s, 76 * s);
  ctx.fillRect(x + 51 * s, y - 118 * s, 7 * s, 76 * s);
  // goods on the counter: salt pile, silk roll, spice heap, timber log
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(x - 46 * s, y - 46 * s); ctx.lineTo(x - 32 * s, y - 64 * s); ctx.lineTo(x - 18 * s, y - 46 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#b83a8a';
  ctx.beginPath(); ctx.ellipse(x - 2 * s, y - 54 * s, 15 * s, 8 * s, -0.4, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#e85a2a';
  ctx.beginPath(); ctx.moveTo(x + 12 * s, y - 46 * s); ctx.lineTo(x + 26 * s, y - 66 * s); ctx.lineTo(x + 40 * s, y - 46 * s); ctx.closePath(); ctx.fill();
  // striped awning
  const col = AWNING[idx % AWNING.length];
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 ? '#fff6e0' : col;
    const ax = x - 72 * s + i * 24 * s;
    ctx.beginPath();
    ctx.moveTo(ax, y - 118 * s);
    ctx.lineTo(ax + 24 * s, y - 118 * s);
    ctx.lineTo(ax + 30 * s, y - 88 * s + Math.sin(t * 3 + i) * 2 * s);
    ctx.lineTo(ax - 6 * s, y - 88 * s + Math.sin(t * 3 + i + 1) * 2 * s);
    ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(90,58,32,0.5)'; ctx.lineWidth = 2 * s;
  ctx.strokeRect(x - 72 * s, y - 118 * s, 144 * s, 4 * s);
  // hanging lantern + sign
  if (night > 0.15) {
    const g = ctx.createRadialGradient(x, y - 78 * s, 2, x, y - 78 * s, 90 * s);
    g.addColorStop(0, `rgba(255,190,90,${0.55 * night})`); g.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y - 78 * s, 90 * s, 0, 6.29); ctx.fill();
  }
  ctx.fillStyle = '#ffb347';
  ctx.beginPath(); ctx.ellipse(x, y - 78 * s, 8 * s, 10 * s, 0, 0, 6.29); ctx.fill();
  const hot = demand && demand.marketId === market.id;
  // Label only up close (or when in demand) so town name pills stay readable;
  // the striped awning + crates mark the stall from afar.
  if ((near || hot) && y - 146 * s > 152) labelPill(ctx, x, y - 146 * s,
    hot ? `⚖ ${market.name} · ${goodById(demand.goodId).name} in demand ×1.5!` : `⚖ ${market.name} — T to trade`,
    { size: 16, bg: hot ? 'rgba(122,58,20,0.92)' : 'rgba(58,44,30,0.88)' });
}

export function drawFishing(ctx, cam, sys, player, t) {
  const f = sys.fishing;
  if (!f) return;
  const p = projector(cam);
  const hx = p.x(player.x) + player.face * 26 * p.s, hy = p.y(player.y) - 62 * p.s;
  const bx = p.x(f.bx), by = p.y(f.by);
  const tipX = hx + player.face * 74 * p.s, tipY = hy - 66 * p.s;
  ctx.strokeStyle = '#6d4a2c'; ctx.lineWidth = 4.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(hx, hy);
  ctx.quadraticCurveTo(hx + player.face * 44 * p.s, hy - 52 * p.s, tipX, tipY);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(tipX, tipY);
  ctx.quadraticCurveTo((tipX + bx) / 2, Math.min(tipY, by) + 26, bx, by);
  ctx.stroke();
  // ripples + bobber (bobs hard on a bite)
  const bite = f.phase === 'bite';
  const bobY = by + Math.sin(t * (bite ? 16 : 3)) * (bite ? 6 : 2.4);
  for (let i = 0; i < 3; i++) {
    const ph = (t * 0.55 + i / 3) % 1;
    ctx.strokeStyle = `rgba(255,255,255,${0.65 * (1 - ph)})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.ellipse(bx, by + 3, 12 + ph * 46, 5 + ph * 16, 0, 0, 6.29); ctx.stroke();
  }
  ctx.fillStyle = '#e83a3a';
  ctx.beginPath(); ctx.arc(bx, bobY, 7.5, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(bx, bobY, 7.5, 0, Math.PI); ctx.fill();
  if (bite) {
    ctx.fillStyle = '#ffcf3f';
    ctx.font = '900 40px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('!', bx, bobY - 34 + Math.sin(t * 10) * 5);
  }
}

function drawEventBeacon(ctx, cam, ev, t) {
  const p = projector(cam), x = p.x(ev.x), y = p.y(ev.y);
  const g = ctx.createLinearGradient(0, y - 330, 0, y);
  g.addColorStop(0, 'rgba(255,140,60,0)'); g.addColorStop(1, 'rgba(255,140,60,0.5)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x - 15, y); ctx.lineTo(x - 28, y - 330); ctx.lineTo(x + 28, y - 330); ctx.lineTo(x + 15, y);
  ctx.closePath(); ctx.fill();
  ctx.save();
  ctx.translate(x, y - 150 + Math.sin(t * 3.4) * 9);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#ff8c3c'; ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 3;
  ctx.fillRect(-17, -17, 34, 34); ctx.strokeRect(-17, -17, 34, 34);
  ctx.restore();
  ctx.font = '900 25px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(EVENT_KINDS[ev.kind].icon, x, y - 149 + Math.sin(t * 3.4) * 9);
}

export function drawEventWorld(ctx, cam, sys, t, night) {
  const ev = sys.event;
  if (!ev || !visible(cam, ev.x, ev.y, 420)) return;
  const p = projector(cam), x = p.x(ev.x), y = p.y(ev.y), s = p.s * 1.3;
  drawEventBeacon(ctx, cam, ev, t);
  if (ev.kind === 'traveler') {
    drawCharacter(ctx, cam, { x: ev.x, y: ev.y, face: 1, moving: false, phase: 2 }, t,
      { cloak: '#b85a3a', scarf: '#f3e2b8', scale: 1.18, night });
    labelPill(ctx, x, y - 150 * s, '🧭 Lost traveler — SPACE to help', { size: 16 });
  } else if (ev.kind === 'wolves') {
    for (let i = 0; i < 3; i++) {
      const a = t * 0.7 + i * 2.1 + ev.phase;
      const wx = ev.x + Math.cos(a) * 150, wy = ev.y + Math.sin(a) * 95;
      const px2 = p.x(wx), py2 = p.y(wy), f = Math.cos(a + 1.57) >= 0 ? 1 : -1;
      shadow(ctx, px2, py2, 36 * s, 11 * s);
      ctx.fillStyle = '#4a5058';
      ctx.beginPath(); ctx.ellipse(px2, py2 - 30 * s, 38 * s, 19 * s, 0, 0, 6.29); ctx.fill();
      ctx.strokeStyle = '#3d434b'; ctx.lineWidth = 6 * s; ctx.lineCap = 'round';
      for (const dx of [-24, 18]) {
        ctx.beginPath(); ctx.moveTo(px2 + dx * s, py2 - 18 * s); ctx.lineTo(px2 + dx * s, py2); ctx.stroke();
      }
      ctx.fillStyle = '#565e68';
      ctx.beginPath(); ctx.ellipse(px2 + f * 42 * s, py2 - 44 * s, 18 * s, 13 * s, f * 0.25, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.arc(px2 + f * 48 * s, py2 - 46 * s, 3 * s, 0, 6.29); ctx.fill();
    }
    if (ev.holdT > 0.1) { // lantern-scatter progress ring
      ctx.strokeStyle = '#ffc94d'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.arc(x, y - 60 * s, 52 * s, -1.57, -1.57 + (ev.holdT / 3.2) * 6.283); ctx.stroke();
    }
    labelPill(ctx, x, y - 150 * s, '🐺 Wolf pack — stand close, lantern high!', { size: 16 });
  } else if (ev.kind === 'meteor') {
    shadow(ctx, x, y + 6 * s, 92 * s, 26 * s);
    ctx.fillStyle = '#5a4632';
    ctx.beginPath(); ctx.ellipse(x, y, 88 * s, 30 * s, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#3d2f22';
    ctx.beginPath(); ctx.ellipse(x, y - 4 * s, 62 * s, 21 * s, 0, 0, 6.29); ctx.fill();
    const glow = 0.75 + Math.sin(t * 5) * 0.25;
    const g = ctx.createRadialGradient(x, y - 16 * s, 3, x, y - 16 * s, 130 * s);
    g.addColorStop(0, `rgba(255,220,120,${0.75 * glow})`); g.addColorStop(1, 'rgba(255,220,120,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y - 16 * s, 130 * s, 0, 6.29); ctx.fill();
    for (let i = 0; i < 5; i++) {
      const a = i * 1.35 + ev.phase, r = (14 + i * 13) * s;
      const cx2 = x + Math.cos(a) * r, cy2 = y - 12 * s + Math.sin(a) * r * 0.32;
      ctx.fillStyle = i ? '#ffe27a' : '#fff6c4';
      ctx.beginPath();
      ctx.moveTo(cx2, cy2 - 26 * s); ctx.lineTo(cx2 + 9 * s, cy2); ctx.lineTo(cx2, cy2 + 12 * s); ctx.lineTo(cx2 - 9 * s, cy2);
      ctx.closePath(); ctx.fill();
    }
    for (let i = 0; i < 6; i++) { // smoke wisps
      const ph = (t * 0.32 + i * 0.23) % 1;
      ctx.fillStyle = `rgba(90,90,100,${0.34 * (1 - ph)})`;
      ctx.beginPath();
      ctx.arc(x + Math.sin(i * 5 + t) * 30 * s, y - (36 + ph * 110) * s, (12 + ph * 26) * s, 0, 6.29);
      ctx.fill();
    }
    labelPill(ctx, x, y - 150 * s, '☄️ Meteor shardfall — SPACE to claim ★', { size: 16 });
  } else if (ev.kind === 'caravan') {
    const f = Math.cos(ev.angle) >= 0 ? 1 : -1;
    shadow(ctx, x, y + 6 * s, 86 * s, 22 * s);
    ctx.fillStyle = '#7a5230'; // horse
    ctx.beginPath(); ctx.ellipse(x + f * 74 * s, y - 44 * s, 40 * s, 21 * s, 0, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + f * 112 * s, y - 66 * s, 19 * s, 13 * s, f * 0.5, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#5f3f24'; ctx.lineWidth = 7 * s; ctx.lineCap = 'round';
    for (const dx of [48, 66, 88, 102]) {
      const step = Math.sin(t * 7 + dx) * 7 * s;
      ctx.beginPath(); ctx.moveTo(x + f * dx * s, y - 28 * s); ctx.lineTo(x + f * dx * s + step, y); ctx.stroke();
    }
    ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 9 * s; // mane + tail
    ctx.beginPath(); ctx.moveTo(x + f * 96 * s, y - 78 * s); ctx.lineTo(x + f * 82 * s, y - 46 * s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + f * 36 * s, y - 52 * s); ctx.lineTo(x + f * 24 * s, y - 14 * s); ctx.stroke();
    // wagon with canvas canopy + cargo crates
    ctx.fillStyle = '#a9744a';
    ctx.fillRect(x - 66 * s, y - 52 * s, 104 * s, 34 * s);
    ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 2.6 * s;
    ctx.strokeRect(x - 66 * s, y - 52 * s, 104 * s, 34 * s);
    ctx.fillStyle = '#f3e2b8';
    ctx.beginPath();
    ctx.moveTo(x - 70 * s, y - 52 * s);
    ctx.quadraticCurveTo(x - 14 * s, y - 122 * s, x + 42 * s, y - 52 * s);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(160,120,70,0.8)'; ctx.stroke();
    ctx.fillStyle = '#c94f3a';
    ctx.beginPath(); ctx.arc(x - 14 * s, y - 84 * s, 13 * s, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ffc94d';
    ctx.beginPath(); ctx.arc(x - 14 * s, y - 84 * s, 6.5 * s, 0, 6.29); ctx.fill();
    for (const wx of [-44, 22]) {
      ctx.fillStyle = '#3a2f28';
      ctx.beginPath(); ctx.arc(x + wx * s, y - 14 * s, 17 * s, 0, 6.29); ctx.fill();
      ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 3 * s;
      ctx.beginPath(); ctx.arc(x + wx * s, y - 14 * s, 10 * s, 0, 6.29); ctx.stroke();
    }
    drawCharacter(ctx, cam, { x: ev.x + 30, y: ev.y - 30, face: f, moving: false, phase: 1 }, t,
      { cloak: '#7a4a8a', scarf: '#ffc94d', scale: 1.05, night });
    labelPill(ctx, x, y - 168 * s, `🐴 Caravan → ${ev.destName} — stay close!`, { size: 16 });
  }
}

// ---- HUD: satchel strip, event chip, reel bar -----------------------------------
// Always-on depth readout above the controls hint: fish, meals, oil, cargo.
export function drawSatchelStrip(ctx, state) {
  if (state.driving || state.sailing) return; // speed/knots panel owns that corner
  const sys = state.sys;
  const bits = [
    `🐟 ${totalFish(sys)} fish`, `🍲 ${sys.meals} meals`, `🪔 ${sys.oil} oil`,
    `⚖ cargo ${cargoUsed(sys)}/${sys.cargoCap}`, `⛵ sails Lv${sys.patchLv}`,
  ];
  if (sys.fedT > 0) bits.push(`well-fed ${Math.ceil(sys.fedT)}s`);
  if (sys.oilT > 0) bits.push(`oil lit ${Math.ceil(sys.oilT)}s`);
  const text = bits.join('  ·  ') + '   [I satchel]';
  ctx.font = '800 16px Georgia, serif';
  const w = ctx.measureText(text).width + 38;
  const cx = 672; // centred between the HP bars and the minimap
  const x = cx - w / 2, y = VIEW_H - 84;
  ctx.fillStyle = 'rgba(28,38,34,0.72)';
  roundRect(ctx, x, y, w, 34, 17); ctx.fill();
  ctx.strokeStyle = 'rgba(255,201,77,0.55)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = '#ffe9b8'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, y + 18);
}

export function drawEventChip(ctx, state) {
  const ev = state.sys.event;
  if (!ev) return;
  const d = Math.round(dist(state.player.x, state.player.y, ev.x, ev.y) / 10);
  const mins = Math.floor(ev.tLeft / 60), secs = String(Math.floor(ev.tLeft % 60)).padStart(2, '0');
  const k = EVENT_KINDS[ev.kind];
  const name = ev.kind === 'caravan' ? `Caravan → ${ev.destName.replace(' Market', '')}` : k.title.replace('!', '');
  const text = `${k.icon} EVENT: ${name}  ·  ◆ ${d}m  ·  ${mins}:${secs}  ·  reward ${k.reward}`;
  ctx.font = '900 17.5px Georgia, serif';
  const w = ctx.measureText(text).width + 44;
  const x = VIEW_W - 18 - w, y = 102; // under the status panel, clear of quest/compass
  ctx.fillStyle = 'rgba(74,42,18,0.92)';
  roundRect(ctx, x, y, w, 38, 19); ctx.fill();
  ctx.strokeStyle = '#ff8c3c'; ctx.lineWidth = 2.2; ctx.stroke();
  ctx.fillStyle = '#fff3d6'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, x + w / 2, y + 20);
}

// Reel timing bar while a fish is on the line: stop the marker in the gold.
export function drawReelBar(ctx, state) {
  const f = state.sys.fishing;
  if (!f) return;
  const w = 520, x = VIEW_W / 2 - w / 2, y = VIEW_H - 232;
  panel(ctx, x - 18, y - 46, w + 36, 104, 0.9);
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = f.phase === 'bite' ? '#ffcf3f' : '#bfe9ff';
  ctx.font = '900 23px Georgia, serif';
  ctx.fillText(f.phase === 'bite' ? '🎣 BITE! SPACE — stop the marker in the gold!' : '🎣 Line cast… wait for the bite', VIEW_W / 2, y - 12);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  roundRect(ctx, x, y + 6, w, 26, 13); ctx.fill();
  ctx.fillStyle = 'rgba(95,214,138,0.75)'; // catch zone
  ctx.fillRect(x + w * 0.24, y + 6, w * 0.52, 26);
  ctx.fillStyle = '#ffcf3f'; // perfect zone
  ctx.fillRect(x + w * 0.41, y + 6, w * 0.18, 26);
  if (f.phase === 'bite') {
    const mx = x + f.marker * w;
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#22303c'; ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(mx, y); ctx.lineTo(mx + 11, y + 19); ctx.lineTo(mx, y + 38); ctx.lineTo(mx - 11, y + 19);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
}

// ---- panels: satchel (I), trade (T at a market), campfire (SPACE) ---------------
export function drawInventory(ctx, state) {
  const sys = state.sys;
  const w = 356, x = 16, y = 140, h = 424; // left column, under the quest panel
  panel(ctx, x, y, w, h, 0.94);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffc94d';
  ctx.font = '900 25px Georgia, serif';
  ctx.fillText('🎒 Lantern Satchel', x + 22, y + 38);
  ctx.fillStyle = '#fff6e0';
  ctx.font = '800 18px Georgia, serif';
  ctx.fillText(`◉ ${state.player.coins} coins    ★ ${state.quest.shards}/30 shards`, x + 22, y + 66);
  let yy = y + 94;
  const line = (left, right, color = '#fff6e0') => {
    ctx.fillStyle = color;
    ctx.font = '700 18px Georgia, serif';
    ctx.fillText(left, x + 22, yy);
    ctx.textAlign = 'right';
    ctx.fillText(right, x + w - 22, yy);
    ctx.textAlign = 'left';
    yy += 26;
  };
  ctx.fillStyle = '#bfe9ff'; ctx.font = '900 16px Georgia, serif';
  ctx.fillText('FISH  (cook at a campfire 🔥)', x + 22, yy); yy += 25;
  // two-column fish grid: all six species at a glance
  FISH.forEach((f, i) => {
    const cx = x + 20 + (i % 2) * 168, cy = yy + Math.floor(i / 2) * 26;
    ctx.fillStyle = sys.fish[f.id] ? '#fff6e0' : 'rgba(230,240,225,0.45)';
    ctx.font = '700 16px Georgia, serif';
    ctx.fillText(`${f.icon} ${f.name.replace('Harbor ', '').replace('Golden ', 'Gold ')} ×${sys.fish[f.id] || 0}`, cx, cy);
  });
  yy += 3 * 26 + 4;
  line('🍲 Stamina meals  [1 eat]', `× ${sys.meals}`);
  line('🪔 Lantern oil  [U pour]', `× ${sys.oil}`);
  line('⛵ Sail patches', `Lv ${sys.patchLv}/${PATCH_MAX} (+${sys.patchLv * 12}% speed)`);
  ctx.fillStyle = '#bfe9ff'; ctx.font = '900 16px Georgia, serif';
  ctx.fillText(`TRADE CARGO  ${cargoUsed(sys)}/${sys.cargoCap}  (buy at Harbor ⚖)`, x + 22, yy); yy += 25;
  for (const g of GOODS) {
    const best = bestSellMarket(g.id, sys.demand);
    line(`${g.icon} ${g.name} × ${sys.goods[g.id] || 0}`, `→ ${best.price}◉ ${best.market.name.replace(' Market', '')}`,
      sys.goods[g.id] ? '#ffe9b8' : 'rgba(230,240,225,0.45)');
  }
  ctx.fillStyle = 'rgba(255,233,184,0.85)';
  ctx.font = '700 15px Georgia, serif'; ctx.textAlign = 'right';
  ctx.fillText('I / Esc — close', x + w - 22, y + h - 14);
}

export function drawTradePanel(ctx, state) {
  const sys = state.sys, market = marketById(state.tradeMarketId);
  if (!market) return;
  const harbor = market.id === 'harbor';
  const w = 760, h = 472, x = (VIEW_W - w) / 2, y = 132;
  ctx.fillStyle = 'rgba(24,30,26,0.5)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, x, y, w, h, 0.96);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffc94d';
  ctx.font = '900 32px Georgia, serif';
  ctx.fillText(`⚖ ${market.name}`, x + 36, y + 56);
  ctx.fillStyle = '#fff6e0';
  ctx.font = '800 20px Georgia, serif';
  ctx.fillText(`◉ ${state.player.coins} coins · cargo ${cargoUsed(sys)}/${sys.cargoCap}`, x + 36, y + 92);
  const hot = sys.demand;
  ctx.fillStyle = '#ffcf3f';
  ctx.font = '800 19px Georgia, serif';
  ctx.fillText(`🔥 In demand: ${goodById(hot.goodId).name} at ${marketById(hot.marketId).name} pays ×1.5!`, x + 36, y + 124);
  // column heads
  ctx.fillStyle = '#bfe9ff';
  ctx.font = '900 16.5px Georgia, serif';
  const cols = [x + 36, x + 300, x + 420, x + 540];
  ctx.fillText('GOODS', cols[0], y + 162);
  ctx.fillText('YOU CARRY', cols[1], y + 162);
  ctx.fillText(harbor ? 'BUY HERE' : 'SELLS HERE', cols[2], y + 162);
  ctx.fillText('BEST PRICE ELSEWHERE', cols[3], y + 162);
  GOODS.forEach((g, i) => {
    const ry = y + 206 + i * 52;
    if (i % 2 === 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      roundRect(ctx, x + 22, ry - 34, w - 44, 48, 10); ctx.fill();
    }
    const price = harbor ? g.buy : sellPrice(market, g.id, sys.demand);
    const best = bestSellMarket(g.id, sys.demand);
    const isHot = hot.marketId === market.id && hot.goodId === g.id && !harbor;
    ctx.font = '900 23px Georgia, serif';
    ctx.fillStyle = '#fff6e0';
    ctx.fillText(`[${i + 1}] ${g.icon} ${g.name}`, cols[0], ry);
    ctx.fillText(`× ${sys.goods[g.id] || 0}`, cols[1], ry);
    ctx.fillStyle = isHot ? '#ffcf3f' : harbor ? '#bfe9ff' : '#5fd68a';
    ctx.fillText(`${price}◉${isHot ? ' 🔥' : ''}`, cols[2], ry);
    ctx.fillStyle = '#ffe9b8';
    ctx.font = '800 20px Georgia, serif';
    ctx.fillText(`${best.price}◉ at ${best.market.name.replace(' Market', '')}`, cols[3], ry);
  });
  ctx.fillStyle = '#d8e8d0';
  ctx.font = '700 19px Georgia, serif';
  const foot = harbor
    ? ['Keys 1–4 buy cargo · SHIFT+1–4 sell back (at a loss)', '[5] Cargo satchel +4 space — 60◉ · haul goods where they are scarce!']
    : [`Keys 1–4 sell cargo here · buy cheap at the Harbor Market`, 'Route choice is money: silk→Castle · spice→Volcano · timber→Desert'];
  foot.forEach((line2, i) => ctx.fillText(line2, x + 36, y + h - 62 + i * 30));
  ctx.fillStyle = 'rgba(255,233,184,0.85)';
  ctx.font = '700 16px Georgia, serif'; ctx.textAlign = 'right';
  ctx.fillText('T / Esc — close', x + w - 28, y + 56);
}

export function drawCampfirePanel(ctx, state) {
  const sys = state.sys;
  const w = 680, h = 430, x = (VIEW_W - w) / 2, y = 150;
  ctx.fillStyle = 'rgba(24,30,26,0.5)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, x, y, w, h, 0.96);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffc94d';
  ctx.font = '900 32px Georgia, serif';
  ctx.fillText('🔥 Campfire — cook & craft', x + 36, y + 58);
  ctx.fillStyle = '#fff6e0';
  ctx.font = '800 20px Georgia, serif';
  ctx.fillText(`🐟 ${totalFish(sys)} fish · 🍲 ${sys.meals} meals · 🪔 ${sys.oil} oil · ⛵ sails Lv${sys.patchLv} · ◉ ${state.player.coins}`, x + 36, y + 96);
  RECIPES.forEach((r, i) => {
    const ry = y + 152 + i * 56;
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    roundRect(ctx, x + 22, ry - 36, w - 44, 50, 10); ctx.fill();
    ctx.fillStyle = '#fff6e0';
    ctx.font = '900 22px Georgia, serif';
    ctx.fillText(`[${r.key}] ${r.label}`, x + 38, ry);
    ctx.fillStyle = '#ffe9b8';
    ctx.font = '800 19px Georgia, serif'; ctx.textAlign = 'right';
    ctx.fillText(r.cost, x + w - 38, ry);
    ctx.textAlign = 'left';
  });
  ctx.fillStyle = '#d8e8d0';
  ctx.font = '700 18.5px Georgia, serif';
  ctx.fillText('Fish bite at sea, river, marsh and lake — each water hides its own catch.', x + 36, y + h - 34);
  ctx.fillStyle = 'rgba(255,233,184,0.85)';
  ctx.font = '700 16px Georgia, serif'; ctx.textAlign = 'right';
  ctx.fillText('SPACE / Esc — close', x + w - 28, y + 58);
}

export const nearestCampfire = (x, y, radius = 240) => {
  let best = null, bd = radius;
  for (const f of CAMPFIRES) { const d = dist(x, y, f.x, f.y); if (d < bd) { bd = d; best = f; } }
  return best;
};
export const nearestMarket = (x, y, radius = 300) => {
  let best = null, bd = radius;
  for (const m of MARKETS) { const d = dist(x, y, m.x, m.y); if (d < bd) { bd = d; best = m; } }
  return best;
};
