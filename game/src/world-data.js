// world-data.js — the geography of Aurelia Vale: biomes, roads, river, landmarks,
// shrines, NPCs and the seeded scatter (trees, rocks, houses, shards) that fills it.
import { WORLD_W, WORLD_H, makeRng, dist } from './config.js';

export const LANDMARKS = [
  { id: 'lighthouse', name: 'Lantern Lighthouse', x: 1750, y: 3800, kind: 'lighthouse' },
  { id: 'harbor', name: 'Harbor Town', x: 2750, y: 3620, kind: 'town' },
  { id: 'windmill', name: 'Windmill Farms', x: 1650, y: 2620, kind: 'windmill' },
  { id: 'elder', name: 'Giant Elder Tree', x: 1400, y: 1220, kind: 'elder' },
  { id: 'waterfall', name: 'Veil Waterfall', x: 3250, y: 1020, kind: 'waterfall' },
  { id: 'bridge', name: 'Stone Bridge', x: 3250, y: 2820, kind: 'bridge' },
  { id: 'castle', name: 'Castle Ruin', x: 4550, y: 1720, kind: 'castle' },
  { id: 'cave', name: 'Crystal Cave', x: 4780, y: 860, kind: 'cave' },
  { id: 'observatory', name: 'Snowpeak Observatory', x: 5550, y: 640, kind: 'observatory' },
  { id: 'volcano', name: 'Volcano Shrine', x: 5650, y: 3620, kind: 'volcano' },
  { id: 'lantern-isle', name: 'Lantern Isle', x: 3850, y: 4215, kind: 'isle' },
];
export const landmarkById = (id) => LANDMARKS.find((l) => l.id === id);

// The golden Lantern Road: one winding route that threads every landmark.
export const MAIN_ROAD = [
  [1750, 3800], [2250, 3680], [2750, 3620], [3050, 3250], [3250, 2820], [3350, 2300],
  [3300, 1750], [3250, 1220], [2600, 980], [1950, 1080], [1400, 1220], [1420, 1900],
  [1650, 2620], [2050, 3050], [2500, 3400], [2750, 3620],
];
export const EAST_ROAD = [
  [3250, 1220], [3900, 1400], [4550, 1720], [5050, 2150], [5400, 2750], [5600, 3250], [5650, 3620],
];
export const PEAK_ROAD = [[4550, 1720], [4780, 1100], [4780, 860], [5200, 700], [5550, 640]];
export const ROADS = [MAIN_ROAD, EAST_ROAD, PEAK_ROAD];

// River from the waterfall lake south to the sea; the Stone Bridge crosses it.
export const RIVER = [[3300, 1400], [3180, 1950], [3250, 2450], [3250, 2820], [3130, 3300], [3060, 3750], [3020, 4150]];
export const LAKE = { x: 3300, y: 1400, rx: 520, ry: 300 };
export const SEA_Y = 3980;

// Lantern Isle: a small treasure island in the Shimmering Sea, east of Harbor
// Town. Reach it by sailboat from the harbor dock; a short pier lands you on
// its west shore, where a signpost points to the buried-lantern treasure chest.
export const LANTERN_ISLE = { x: 3850, y: 4215, rx: 370, ry: 138 };
export const HARBOR_DOCK = { x: 2620, y0: 3840, y1: 4100 }; // pier south of Harbor Town
export const ISLE_DOCK = { x0: 3330, x1: 3590, y: 4215 };   // pier off the isle's west shore
export const ISLE_CHEST = { x: 3940, y: 4170 };
export const ISLE_SIGN = { x: 3640, y: 4252 };
export const BOAT_HOME = { x: 2505, y: 4045, angle: 0.35 }; // moored beside the harbor dock

export const BIOMES = [
  { name: 'Pine Forest', x: 950, y: 950, rx: 1150, ry: 950, color: '#4e8f4a' },
  { name: 'Farmland', x: 1500, y: 2950, rx: 1050, ry: 800, color: '#a8c45e' },
  { name: 'Marsh of Reeds', x: 3750, y: 2050, rx: 800, ry: 650, color: '#6fae7e' },
  { name: 'Ember Desert', x: 5450, y: 2500, rx: 1050, ry: 950, color: '#e8c98a' },
  { name: 'Snowpeak', x: 5550, y: 650, rx: 1000, ry: 750, color: '#eef3f6' },
  { name: 'Harbor Coast', x: 2700, y: 3750, rx: 1500, ry: 520, color: '#d9cf9a' },
  { name: 'Volcano Isle', x: 5650, y: 3700, rx: 780, ry: 620, color: '#8a6a58' },
];

export const SHRINES = [
  { id: 'harbor', name: 'Harbor Shrine', x: 2920, y: 3520 },
  { id: 'windmill', name: 'Windmill Shrine', x: 1820, y: 2520 },
  { id: 'elder', name: 'Elder Tree Shrine', x: 1580, y: 1350 },
  { id: 'waterfall', name: 'Waterfall Shrine', x: 3050, y: 1150 },
  { id: 'castle', name: 'Castle Shrine', x: 4400, y: 1900 },
  { id: 'observatory', name: 'Observatory Shrine', x: 5380, y: 820 },
  { id: 'volcano', name: 'Volcano Shrine', x: 5320, y: 3540 },
];

export const NPCS = [
  { id: 'mira', name: 'Mira the Ferryman', x: 2680, y: 3560, color: '#c94f6d', hat: '#f3e2b8',
    lines: ['Welcome to Harbor Town, lantern-keeper!', 'Light all 7 shrine lanterns and the Vale will glow again.', 'My sailboat waits at the harbor dock — press E to board and sail east to Lantern Isle. Treasure, they say!', 'Buy salt, silk, spice and timber cheap at the Harbor Market (T) and sell where they are scarce — silk fetches a fortune at the Castle!', 'Bring me 50 coins and I will stitch you a bigger stamina sash.'] },
  { id: 'tomas', name: 'Tomas the Miller', x: 1560, y: 2720, color: '#7a5c2e', hat: '#e8c98a',
    lines: ['Wind is good today — the sails sing!', 'My sheep wandered off again. Five of them, the rascals.', 'Take this parcel to Elder Wren, would you?'] },
  { id: 'wren', name: 'Elder Wren', x: 1500, y: 1330, color: '#4e7a4a', hat: '#33502f',
    lines: ['The Elder Tree remembers every lantern ever lit.', 'Star-shards fell across the Vale. Thirty, by my count.', 'Rain in the marsh, snow on the peak — dress warm, child.'] },
  { id: 'pip', name: 'Pip of the Bridge', x: 3380, y: 2760, color: '#3a7ca5', hat: '#d84a3a',
    lines: ['Stone Bridge! Best fishing in the Vale, no contest.', 'Stand at the water and press SPACE to cast. On the bite, stop the marker in the gold!', 'Cook your catch at a campfire, or render lantern oil — wolves hate a bright lantern.', 'Wolves prowl at night. Keep your lantern high!'] },
  { id: 'sana', name: 'Sana the Dune Guide', x: 5250, y: 2480, color: '#d98a3a', hat: '#fff6e0',
    lines: ['Ember Desert — beautiful, thirsty, honest.', 'Follow the golden road and you will never be lost.', 'The castle ruin still guards its shrine. Mostly.'] },
  { id: 'lyra', name: 'Prof. Lyra', x: 5480, y: 740, color: '#5a4a8a', hat: '#2c2450',
    lines: ['From the observatory I counted seven dark shrines.', 'Light them all and I shall chart a new constellation: yours.', 'Mind the snow. And the view. Mostly the view.'] },
  { id: 'kael', name: 'Kael, Shrine Keeper', x: 5560, y: 3540, color: '#8a3324', hat: '#3a2a22',
    lines: ['The volcano breathes, but gently. Mostly gently.', 'Light the last lantern and the whole road home will shine.', 'You came a long way, lantern-keeper. I am proud of you.'] },
];

export function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
  return dist(px, py, ax + dx * t, ay + dy * t);
}
export function distToPolyline(px, py, line) {
  let m = 1e9;
  for (let i = 0; i + 1 < line.length; i++) m = Math.min(m, distToSegment(px, py, line[i][0], line[i][1], line[i + 1][0], line[i + 1][1]));
  return m;
}
export const distToRoad = (x, y) => Math.min(...ROADS.map((r) => distToPolyline(x, y, r)));
export const distToRiver = (x, y) => distToPolyline(x, y, RIVER);
export function inLake(x, y) {
  const dx = (x - LAKE.x) / LAKE.rx, dy = (y - LAKE.y) / LAKE.ry;
  return dx * dx + dy * dy < 1;
}
export function inIsle(x, y, pad = 0) {
  const dx = (x - LANTERN_ISLE.x) / (LANTERN_ISLE.rx + pad);
  const dy = (y - LANTERN_ISLE.y) / (LANTERN_ISLE.ry + pad);
  return dx * dx + dy * dy < 1;
}
export function onDock(x, y) {
  const harbor = Math.abs(x - HARBOR_DOCK.x) < 78 && y > HARBOR_DOCK.y0 - 60 && y < HARBOR_DOCK.y1 + 40;
  const isle = Math.abs(y - ISLE_DOCK.y) < 62 && x > ISLE_DOCK.x0 - 40 && x < ISLE_DOCK.x1 + 60;
  return harbor || isle;
}
// Water a boat can float on: the sea, the lake and the river channel.
export function inWater(x, y) {
  if (inIsle(x, y, 26)) return false;
  return y > SEA_Y + 6 || inLake(x, y) || distToRiver(x, y) < 64;
}
// Ground feet can stand on: the mainland, Lantern Isle and the two piers.
export function walkableLand(x, y) {
  return y <= SEA_Y + 58 || inIsle(x, y, 22) || onDock(x, y);
}
export function biomeAt(x, y) {
  if (inIsle(x, y, 30)) return 'Lantern Isle';
  if (y > SEA_Y) return 'The Shimmering Sea';
  let best = null, bestScore = 1;
  for (const b of BIOMES) {
    const dx = (x - b.x) / b.rx, dy = (y - b.y) / b.ry, s = dx * dx + dy * dy;
    if (s < bestScore) { bestScore = s; best = b.name; }
  }
  return best || 'Aurelia Vale';
}

// ---- seeded scatter -------------------------------------------------------
function clearOf(x, y, pad) {
  if (y > SEA_Y - 60 || inLake(x, y)) return false;
  if (distToRoad(x, y) < pad || distToRiver(x, y) < 120) return false;
  for (const l of LANDMARKS) if (dist(x, y, l.x, l.y) < 260) return false;
  if (dist(x, y, 2750, 3600) < 560) return false; // keep Harbor Town streets clear
  return true;
}
export function buildScatter(seed = 7) {
  const rng = makeRng(seed);
  const trees = [], rocks = [], flowers = [], houses = [], cacti = [], pines = [], reeds = [];
  for (let i = 0; i < 2200 && trees.length < 620; i++) {
    const x = 150 + rng() * (WORLD_W - 300), y = 150 + rng() * (SEA_Y - 250);
    const forest = dist(x, y, 950, 950) < 1250, snow = dist(x, y, 5550, 650) < 950;
    const desert = dist(x, y, 5450, 2500) < 1000, volcano = dist(x, y, 5650, 3700) < 700;
    if (!clearOf(x, y, 95)) continue;
    if (desert || volcano) { if (rng() < 0.26 && cacti.length < 130) cacti.push({ x, y, s: 0.7 + rng() * 0.7 }); continue; }
    if (forest || snow) { pines.push({ x, y, s: 0.8 + rng() * 0.9, snow }); continue; }
    if (rng() < (forest ? 0.9 : 0.5)) trees.push({ x, y, s: 0.75 + rng() * 0.85, hue: rng() });
  }
  for (let i = 0; i < 340; i++) {
    const x = 150 + rng() * (WORLD_W - 300), y = 150 + rng() * (SEA_Y - 250);
    if (clearOf(x, y, 80)) rocks.push({ x, y, s: 0.6 + rng() * 1.3, a: rng() * 6.28 });
  }
  for (let i = 0; i < 900; i++) {
    const x = 150 + rng() * (WORLD_W - 300), y = 150 + rng() * (SEA_Y - 250);
    if (distToRoad(x, y) > 60 && y < SEA_Y - 80 && !inLake(x, y))
      flowers.push({ x, y, c: ['#ff8fab', '#ffd166', '#ffffff', '#c39bff'][i % 4] });
  }
  for (let i = 0; i < 160; i++) { // marsh + lakeshore reeds
    const a = rng() * 6.28, r = 0.85 + rng() * 0.3;
    reeds.push({ x: LAKE.x + Math.cos(a) * LAKE.rx * r, y: LAKE.y + Math.sin(a) * LAKE.ry * r, s: 0.7 + rng() * 0.6 });
    reeds.push({ x: 3750 + (rng() - 0.5) * 1300, y: 2050 + (rng() - 0.5) * 950, s: 0.7 + rng() * 0.6 });
  }
  // Harbor Town houses in two streets + farm cottages
  const roofCols = ['#c94f3a', '#3a7ca5', '#d98a3a', '#7a4a8a', '#4e8f4a', '#b83a5a'];
  for (let i = 0; i < 16; i++) {
    const col = i % 8, row = Math.floor(i / 8);
    houses.push({ x: 2380 + col * 105 + (row ? 45 : 0), y: 3480 + row * 230, s: 0.9 + rng() * 0.35, roof: roofCols[i % 6], town: true });
  }
  for (let i = 0; i < 7; i++)
    houses.push({ x: 1150 + rng() * 950, y: 2750 + rng() * 650, s: 0.85 + rng() * 0.3, roof: roofCols[(i + 2) % 6], town: false });
  houses.push({ x: 5200, y: 2620, s: 1, roof: '#d98a3a', town: false });
  houses.push({ x: 4620, y: 1920, s: 0.9, roof: '#5a5a6a', town: false });
  const shards = [];
  for (let i = 0; shards.length < 30 && i < 400; i++) {
    const x = 300 + rng() * (WORLD_W - 600), y = 300 + rng() * (SEA_Y - 500);
    if (clearOf(x, y, 70)) shards.push({ x, y, got: false, phase: rng() * 6.28 });
  }
  const sheep = [];
  for (let i = 0; i < 5; i++) sheep.push({ x: 1250 + rng() * 700, y: 2900 + rng() * 500, found: false, phase: rng() * 6.28 });
  const lanternPosts = [];
  for (const road of ROADS) for (let i = 0; i + 1 < road.length; i++) {
    const [ax, ay] = road[i], [bx, by] = road[i + 1], len = dist(ax, ay, bx, by);
    for (let d = 140; d < len; d += 300) {
      const t = d / len;
      lanternPosts.push({ x: ax + (bx - ax) * t + 46, y: ay + (by - ay) * t + 30 });
    }
  }
  return { trees, pines, rocks, flowers, houses, cacti, reeds, shards, sheep, lanternPosts };
}
