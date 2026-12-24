# best-open-world-game-20261224-0000

![make.fun bounty](https://make.fun/badge/best-open-world-game-20261224-0000.svg)
![rank](https://make.fun/badge/best-open-world-game-20261224-0000/iamsettt1/best-open-world-game-20261224-0000/rank.svg)
![reward](https://make.fun/badge/best-open-world-game-20261224-0000/iamsettt1/best-open-world-game-20261224-0000/reward.svg)

**AURELIA VALE — The Lantern Road.** An original open-world adventure in a
single canvas: one continuous vale of harbor town, farmland and windmill, pine
forest, marsh and waterfall, desert canyon, snowpeak observatory, castle ruin
and a volcano shrine — all threaded by the golden Lantern Road, with the
Shimmering Sea and treasure-topped Lantern Isle to the south. You are the
lantern-keeper: light the 7 shrine lanterns, help the people of the Vale,
collect 30 star-shards, find 5 lost sheep, and cross the whole world on foot,
by sail-cart, or under sail in Mira's boat, by day and by lantern-lit night.
Underneath the quest sits a living economy: fish six species from sea, river,
marsh and lake; cook meals and craft lantern oil and sail patches at shrine
campfires; buy salt, silk, spice and timber cheap at the Harbor Market and
haul them to the markets that pay dear; and answer rotating world events —
lost travelers, wolf packs, meteor shardfalls and merchant caravans.

## How to play

- **WASD / arrows** — walk · **SHIFT** — sprint (stamina) · **Click** — walk there
- **E** — enter / leave the sail-cart, or board Mira's sailboat at the Harbor dock
- **W/S + A/D** — drive & steer (roads are fastest) · under sail: raise/furl
  sail & steer — the HUD wind dial shows knots, and downwind is fastest
- **SPACE** — talk to people, light shrines, open the Lantern Isle treasure chest
- **SPACE at water** — cast a fishing line 🎣; on the bite, SPACE again to stop
  the reel marker in the gold (perfect catch). Six fish by water: Harbor
  Sardine and rare Golden Sturgeon (sea), River Trout, Marsh Eel, Lantern Koi
  (lake), Snowpeak Char (cold north lake)
- **SPACE at a campfire 🔥** (beside every shrine + Harbor Town) — cook fish
  into stamina meals, render lantern oil (brighter night glow, wolves keep
  further back), patch sails (+12% cart & boat speed per patch, max Lv3)
- **T at a market stall ⚖** — trade: buy salt/silk/spice/timber cheap at the
  Harbor Market, sell where scarce (silk→Castle 64◉, spice→Volcano 52◉,
  timber→Observatory 30◉, salt→Observatory 19◉). The price table shows the
  best market for every good; a rotating "in demand" market pays ×1.5, and
  profit buys cargo satchels, stamina and patches. Route choice is money.
- **I** — lantern satchel (fish, meals, oil, cargo, coins, shards; **1** eat,
  **U** pour oil) · **M** — full parchment map (markets, ◆ events, price hints)
- **Q** — quest log · **F** — fast-travel between lit shrines
- **H** — help · **0** — mute the music box · **Esc** — close panels

Follow the golden road and the ★ task marker (quest panel, compass and
minimap all point the way), or sail east from the Harbor dock to Lantern Isle
— step ashore at its pier, follow the signpost, and claim the chest (coins +
a star-shard). You can also thread the river up to the waterfall lake. Rain
falls in the marsh and pine forest, snow on Snowpeak, embers at the volcano;
periodic storm fronts roll over the Vale with dark clouds, slanted rain,
lightning and thunder, and gusts that shove both sail-cart and boat — your
lantern glow carries further in the gloom. Wolves prowl at night and your
lantern keeps them back. Rotating ◆ world events (banner + map marker) call
you across the Vale: rescue a lost traveler, scatter a wolf pack with your
lantern, claim a meteor shardfall, or escort a merchant caravan to its
market — each pays coins (and sometimes a shard or a meal). Leave it alone
for 20 seconds and an attract-mode autopilot walks the Lantern Road — press
any key to take over.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

No build step, no dependencies, no network: `game/` is plain HTML + ES modules
and plays fully offline. `main.ts` (Node standard library only) copies `game/`
and `screenshots/` to `MAKEFUN_OUTPUT_DIR` (or `/output`) and writes the
entry dossier.

## Layout

- `game/src/` — one job per file: `world-data.js` (geography), `terrain-render.js`,
  `landmarks.js`, `entities.js`, `player.js`, `vehicle.js`, `boat.js` (sailing +
  wind), `quests.js`, `npcs.js`, `systems.js` (fishing + campfire crafting,
  trade routes, rotating world events), `minimap.js`, `hud.js`, `day-night.js`
  (incl. storm fronts), `audio-synth.js`, `input.js`, `shots.js`, `main.js`
- `screenshots/` — cover, map, vehicle and night renders of the real game
- `vendor/makefun-game.ts` — dossier builder from the competition kit, unchanged

Built for the [make.fun](https://make.fun/bounty/best-open-world-game-20261224-0000?ref=9j3w1sg2)
"best open world game" bounty. Join make.fun with referral `9j3w1sg2`:
https://make.fun/?ref=9j3w1sg2
