# ⚑ Ember Banner — Ashes of the Vale

[![make.fun](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/masboyalexandria/makefun-ember-banner/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/masboyalexandria/makefun-ember-banner/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

A complete, original turn-based tactics game that plays offline in a desktop browser.
Four heroes hold the Ember Banner against five of the Ashen host across a river-split
vale of ashwoods, cinder hills and banner keeps. No network, no assets, no build step —
every tree, keep and sword is drawn in Canvas 2D and every sound is synthesized with
WebAudio.

## How to play

- **Click a hero** (or press **Tab**) to select them. Blue tiles are where they can move
  (Dijkstra over terrain costs), red tiles are their weapon range, and pulsing reticles
  mark every foe they could strike after moving.
- **Click a blue tile** to move, then **click a red foe** to see the **combat forecast**
  — damage, hit chance, critical chance, target HP after the blow, and the counterattack
  you would eat. Click the foe again (or **Confirm**) to strike.
- **Attack / Heal / Wait** buttons sit under the forecast panel; **End Turn** hands the
  field to the Ashen host. **Esc** cancels — even undoing a move you just made.
- Keyboard: **WASD / arrows** move the cursor, **Enter** selects, **Tab** cycles heroes,
  **E** ends the turn, **P** help, **M** mute, **R** restart.

Win by defeating all five of the Ashen host. If every hero falls, the Vale burns.
Your score rewards speed, surviving heroes and remaining HP.

## The heroes

| Hero | Class | Role |
| --- | --- | --- |
| Ser Kael | Knight | Ember Sword, heavy armour — the wall the host breaks on |
| Lyra | Archer | Vale Longbow, range 2–3 (4 from a hill), cannot hit adjacent foes |
| Mira | Mage | Cinder Staff — fireball splashes foes beside her target |
| Sana | Cleric | Dawn Mace and a +13 heal at range 2 |

Against them: **Gorv** the Brute, **Vex** the Skirmisher, **Morv** the Hexer,
**Rusk** the Raider and **Tilla** the Stinger. Their AI scores every reachable
(destination, target) pair — killing blows first, then expected damage on your
wounded, with a grudge against your healer and a healthy fear of counterattacks.

## Terrain & strategy

- 🌲 **Ashwood** — +2 DEF, harder to hit, costs 2 movement to enter.
- ▲ **Cinder Hill** — +1 DEF and +1 bow range. Put Lyra on one and own the river.
- 🏰 **Banner Keep** — +3 DEF and heals 6 HP at the start of your phase.
- 🌊 **Vale River** — impassable. The battle funnels through the two fords;
  hold them with Kael, rain arrows and fire over the water, keep Sana behind.
- The **turn-order panel** lists every living unit fastest-first with HP bars, so you
  always know who acts next — and who the enemy phase will move first.
- Battles are seeded: open `game/index.html?seed=7` and the same seed replays the
  same hit rolls, crits and AI choices.

## Screenshots

Real renders of the game's own code (1280×800, deterministic `?shot=…&seed=1` scenes,
listed in `shots.json`):

- `screenshots/1-title.jpg` — title over the full Vale map, both hosts deployed,
  turn-order panel on the right.
- `screenshots/2-move.jpg` — Lyra selected on the Cinder Hill: blue movement tiles
  with terrain costs, red bow range 2–4, target reticles on the Ashen host.
- `screenshots/3-combat.jpg` — Ser Kael striking Gorv: combat forecast panel
  (damage / hit / crit / counter), floating damage number, reduced HP bars.
- `screenshots/4-victory.jpg` — victory banner with the score breakdown and the
  surviving heroes standing on the captured east bank.

## Layout

```
game/index.html        the page (1280×800 canvas)
game/src/config.js     board geometry, terrain table, the map of the Vale
game/src/random.js     mulberry32 seeded RNG + tile-decoration hash
game/src/units.js      classes, roster, combat forecast maths, scoring
game/src/board.js      terrain, Dijkstra movement, range/threat tiles
game/src/ai.js         Ashen host decision scoring
game/src/input.js      mouse + keyboard intents
game/src/audio.js      WebAudio-synthesized sound effects
game/src/render.js     all Canvas 2D drawing: terrain, units, panel, overlays
game/src/shots.js      deterministic screenshot scenes (?shot=…)
game/src/main.js       game state, turn flow, combat sequencing
screenshots/           4 renders of the real game (see shots.json)
main.ts                hand-in program: verifies, copies, writes dossier.json
serve.ts               tiny static server for local play-testing
vendor/makefun-game.ts make.fun dossier library (copied from the kit, unchanged)
```

## Run it

```sh
node serve.ts 8912        # then open http://localhost:8912/
```

…or serve `game/` with any static HTTP server. It also works from `file://` in
browsers that allow module scripts from disk; a local server is the safe route.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` verifies `game/index.html`, 3–4 screenshots ≤256 KiB, no http/https
references in the game sources and the vendored library; copies `game/` and
`screenshots/` to the output directory; writes `dossier.json` via the vendored
`buildDossier`; then reads the dossier back and checks it parses and the
screenshot count matches before printing a summary.

## License

MIT — see [LICENSE](LICENSE).
