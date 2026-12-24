// shots.js — deterministic screenshot presets (?shot=cover|map|vehicle|night).
// Each preset stages a real moment of play: same renderer, same world, fixed
// time and quest progress so the contact sheet is reproducible.
export function applyShot(state, name) {
  const q = state.quest;
  state.shotMode = name;
  state.idleT = 0;
  // Depth systems mid-game: fish/meals/oil in the satchel, trade cargo aboard,
  // patched sails, silk in demand at the Castle, a meteor event on the map.
  Object.assign(state.sys, {
    fish: { sardine: 2, trout: 1, koi: 1 }, meals: 2, oil: 1, patchLv: 1,
    goods: { silk: 2, spice: 1, timber: 1 }, cargoCap: 8,
    demand: { marketId: 'castle', goodId: 'silk', t: 110 },
    event: { kind: 'meteor', x: 4550, y: 1400, tLeft: 142, stage: 0, holdT: 0, phase: 1 },
    stats: { caught: 9, cooked: 4, trades: 6, profit: 74, eventsDone: 2 },
  });
  state.sailing = false; state.storm = 0; state.flash = 0;
  if (state.boat) { // Mira's sailboat moored at the Harbor dock in every preset
    state.boat.x = 2505; state.boat.y = 4045; state.boat.angle = 0.35;
    state.boat.speed = 0; state.boat.sail = 0; state.boat.occupied = false; state.boat.wake = [];
  }
  if (name === 'cover') {
    // Golden hour above Harbor Town: hero + sail-cart on the Lantern Road,
    // Mira's sailboat at the harbor dock, windmill, lighthouse, town,
    // bridge, river and the Shimmering Sea in one frame.
    q.lit = new Set(['harbor', 'windmill', 'elder']);
    state.player.x = 2300; state.player.y = 3760;
    state.player.face = 1; state.player.angle = -0.7; state.player.moving = true; state.player.walkPhase = 2.2;
    state.player.coins = 140; q.shards = 11;
    state.vehicle.x = 2080; state.vehicle.y = 3860; state.vehicle.angle = -0.35; state.vehicle.speed = 0;
    state.cam.x = 2520; state.cam.y = 3130; state.cam.scale = 0.45;
    state.dayT = 0.785;
    state.banner = { title: 'AURELIA VALE', sub: 'The Lantern Road — light the 7 shrines', age: 1.2, ttl: 99 };
    state.region = 'Harbor Coast';
  } else if (name === 'map') {
    q.lit = new Set(['harbor', 'windmill', 'elder']);
    state.player.x = 2660; state.player.y = 3400;
    state.player.angle = -0.7; state.player.coins = 140; q.shards = 11;
    state.vehicle.x = 2470; state.vehicle.y = 3520; state.vehicle.angle = -0.55;
    state.cam.x = 2700; state.cam.y = 3220; state.cam.scale = 0.52;
    state.dayT = 0.46;
    state.showMap = true;
    state.region = 'Harbor Coast';
  } else if (name === 'vehicle') {
    // Full sail down the desert canyon road, castle ruin behind, dust flying.
    q.lit = new Set(['harbor', 'windmill', 'elder', 'waterfall', 'castle']);
    state.driving = true;
    state.vehicle.x = 5280; state.vehicle.y = 2430;
    state.vehicle.angle = 1.02; state.vehicle.speed = 920;
    for (let i = 0; i < 42; i++) {
      const back = i * 26;
      state.vehicle.dust.push({
        x: state.vehicle.x - Math.cos(state.vehicle.angle) * back + (i % 5 - 2) * 16,
        y: state.vehicle.y - Math.sin(state.vehicle.angle) * back + (i % 3 - 1) * 22,
        age: i / 46, r: 16 + i * 1.5,
      });
    }
    state.player.x = state.vehicle.x; state.player.y = state.vehicle.y;
    state.player.coins = 205; q.shards = 17;
    state.cam.x = 5340; state.cam.y = 2500; state.cam.scale = 0.52;
    const sana = state.npcs.find((n) => n.id === 'sana');
    if (sana) { sana.x = 5030; sana.y = 2720; sana.face = 1; }
    state.dayT = 0.44;
    state.onRoad = true;
    state.banner = { title: 'Ember Desert', sub: 'Full sail on the Lantern Road — Volcano Shrine ahead', age: 1.2, ttl: 99 };
    state.region = 'Ember Desert';
  } else if (name === 'night') {
    // Night at the Volcano Shrine: lantern lit, keeper Kael, fireflies, lava.
    q.lit = new Set(['harbor', 'windmill', 'elder', 'waterfall', 'castle', 'volcano']);
    state.player.x = 5460; state.player.y = 3730;
    state.player.face = -1; state.player.angle = Math.PI; state.player.moving = false;
    state.player.coins = 320; q.shards = 24;
    state.vehicle.x = 5050; state.vehicle.y = 3910; state.vehicle.angle = 0.35; state.vehicle.speed = 0;
    const kael = state.npcs.find((n) => n.id === 'kael');
    if (kael) { kael.x = 5370; kael.y = 3750; kael.face = 1; }
    state.cam.x = 5520; state.cam.y = 3420; state.cam.scale = 0.52;
    state.dayT = 0.015;
    state.banner = { title: 'Shrine Lantern Lit!  6/7', sub: 'One lantern remains — the Snowpeak Observatory', age: 1.2, ttl: 99 };
    state.dialogue = { name: 'Kael, Shrine Keeper', text: 'You came a long way, lantern-keeper. The whole road home is shining behind you.', npcId: 'kael', line: 2 };
    state.region = 'Volcano Isle';
    // Satchel open beside the shrine campfire: fish, meals, oil, trade cargo.
    state.showInv = true;
    state.sys.event = null;
    state.sys.fish = { sardine: 1, trout: 2, eel: 1, koi: 2, char: 1 };
    state.sys.meals = 3; state.sys.oil = 2; state.sys.patchLv = 2;
    state.sys.goods = { silk: 2, spice: 3 };
    state.sys.oilT = 150; // crafted oil burning: lantern glow reaches far
  }
  else if (name === 'sail') {
    // Under full sail toward Lantern Isle, wake streaming (verification preset).
    q.lit = new Set(['harbor', 'windmill', 'elder']);
    state.sailing = true;
    state.boat.x = 3160; state.boat.y = 4150; state.boat.angle = 0.1;
    state.boat.speed = 660; state.boat.sail = 0.92; state.boat.occupied = true;
    for (let i = 0; i < 46; i++) {
      const back = i * 24;
      state.boat.wake.push({
        x: state.boat.x - Math.cos(state.boat.angle) * back + (i % 5 - 2) * 13,
        y: state.boat.y - Math.sin(state.boat.angle) * back + (i % 3 - 1) * 18,
        age: i / 30, r: 16 + i * 1.6, a: state.boat.angle,
      });
    }
    state.player.x = state.boat.x; state.player.y = state.boat.y;
    state.player.coins = 165; q.shards = 13;
    state.cam.x = 3380; state.cam.y = 4040; state.cam.scale = 0.52;
    state.dayT = 0.46;
    state.banner = { title: 'Lantern Isle ahead! ⛵', sub: 'Full sail on the Shimmering Sea — treasure waits', age: 1.2, ttl: 99 };
    state.region = 'The Shimmering Sea';
  } else if (name === 'storm') {
    // Storm front over the harbor pier: rain, lightning, lantern glow.
    q.lit = new Set(['harbor', 'windmill', 'elder']);
    state.player.x = 2340; state.player.y = 3910;
    state.player.face = 1; state.player.angle = 0.4; state.player.coins = 140; q.shards = 11;
    state.vehicle.x = 2470; state.vehicle.y = 3520; state.vehicle.angle = -0.55;
    state.cam.x = 2700; state.cam.y = 3780; state.cam.scale = 0.52;
    state.dayT = 0.58;
    state.storm = 0.92; state.flash = 0.55; state.boltSeed = 7;
    state.banner = { title: '⛈ Storm over the Vale', sub: 'Gusts shove cart and boat — keep your lantern high!', age: 1.2, ttl: 99 };
    state.region = 'Harbor Coast';
  }
  state.objective = state.computeObjective();
}
