// quests.js — main chain "Light the 7 Shrine Lanterns" plus side tasks:
// parcels, lost sheep, star-shards and the timed lantern run.
import { SHRINES, NPCS } from './world-data.js';
import { dist } from './config.js';

export function makeQuestState() {
  return {
    lit: new Set(),           // shrine ids lit
    parcel: 'none',           // none -> to-wren -> to-sana -> done
    sheepFound: 0,
    shards: 0,
    run: null,                // {from, to, timeLeft} timed lantern run
    chestOpened: false,       // Lantern Isle treasure chest
    finished: false,
  };
}
export const litCount = (q) => q.lit.size;
export function nextShrine(q) {
  return SHRINES.find((s) => !q.lit.has(s.id)) || null;
}
// The current objective shown in the HUD: title, detail, world target.
export function currentObjective(q) {
  const next = nextShrine(q);
  if (next) return {
    title: `Light the Shrine Lanterns  ${litCount(q)}/7`,
    detail: `Reach the ${next.name} · SPACE to light`,
    x: next.x, y: next.y, kind: 'shrine',
  };
  return {
    title: 'The Lantern Road Shines!',
    detail: 'All 7 shrines lit. Explore, collect shards, help the Vale.',
    x: 2750, y: 3620, kind: 'done',
  };
}
export function sideObjectives(q, sys = null) {
  const list = [];
  if (q.parcel === 'to-wren') list.push('Deliver Tomas\u2019 parcel to Elder Wren');
  if (q.parcel === 'to-sana') list.push('Carry Wren\u2019s reply to Sana in the desert');
  if (q.sheepFound < 5) list.push(`Lost sheep found: ${q.sheepFound}/5 (near Windmill Farms)`);
  list.push(`Star-shards: ${q.shards}/30`);
  list.push(q.chestOpened ? 'Lantern Isle treasure: claimed! ⛵' : 'Sail to Lantern Isle — treasure chest awaits ⛵');
  if (sys) {
    const fish = Object.values(sys.fish).reduce((s, n) => s + n, 0);
    list.push(`🎣 Fish caught: ${sys.stats.caught} (carrying ${fish}) — cook at campfires 🔥`);
    list.push(`⚖ Trade profit: ${sys.stats.profit}◉ · sails Lv${sys.patchLv} · events done: ${sys.stats.eventsDone}`);
    if (sys.event) list.push(`◆ World event active — follow the orange marker!`);
  }
  if (q.run) list.push(`Lantern run: reach the marker in ${Math.ceil(q.run.timeLeft)}s!`);
  return list;
}
// Light a shrine if the player is close. Returns the shrine or null.
export function tryLightShrine(q, px, py) {
  for (const s of SHRINES) {
    if (!q.lit.has(s.id) && dist(px, py, s.x, s.y) < 190) {
      q.lit.add(s.id);
      if (q.lit.size === SHRINES.length) q.finished = true;
      return s;
    }
  }
  return null;
}
export function nearestLitShrine(q, px, py) {
  let best = null, bd = 1e9;
  for (const s of SHRINES) if (q.lit.has(s.id)) {
    const d = dist(px, py, s.x, s.y);
    if (d < bd) { bd = d; best = s; }
  }
  return bd < 220 ? best : null;
}
export function nextLitShrineAfter(q, id) {
  const lit = SHRINES.filter((s) => q.lit.has(s.id));
  if (lit.length < 2) return null;
  const i = lit.findIndex((s) => s.id === id);
  return lit[(i + 1) % lit.length];
}
export const npcById = (id) => NPCS.find((n) => n.id === id);
