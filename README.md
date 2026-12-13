# ashfall-banner

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Daniikhwan/ashfall-banner/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Daniikhwan/ashfall-banner/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**Ashfall Banner** is an original turn-based tactics game. Four heroes —
Bram the Banner Knight, Syl the Ash Archer, Noor the Cinder Mage and Pell
the Dawn Cleric — fight across three burning maps (Ember Ford, the Ruined
Chapel, Ashfall Keep) to slay the Ashlord. Every shot is forecast before
you take it: base accuracy, high ground, forest cover, flanking and range
are all named, so a miss is never a mystery. Between battles the squad
rests, the fallen revive, and you claim one of three boons. A seeded
skirmish mode offers a single quick battle on any map.

## How to play

- **Turns:** each hero has 2 AP — move + attack, move twice, or strike
  twice — then the enemy phase runs. The bar up top shows turn order.
- **Move:** click a hero, then a blue tile (path preview follows your
  cursor). Forest and hills cost 2; rivers, lava and ruin walls block.
- **Attack:** click a red-ringed enemy. Hover it first for the forecast
  card: hit %, damage, crit chance and every modifier.
- **Terrain matters:** emberwood cover −25% to be hit, high ground
  +15% hit and +1 range, ember shrines heal, walls block line of sight,
  and an ally beside your target flanks it (+15% hit, +2 damage).
- **Abilities (Q / W):** Shield Bash stuns, Raise Guard shields, Ember
  Volley and Fireball blast a 3×3 area (Fireball burns), Deadeye cannot
  miss, Blink teleports, Mend heals, Sanctuary shields the squad.
- **Enemies think:** goblins swarm and flank, slingers keep their
  distance, shamans mend their pack, brutes charge the front line, and
  the Ashlord calls Ash Nova on clumped heroes.
- **Keys:** `1`–`4` / `Tab` select, arrow keys move the cursor, `Enter`
  confirms, `E` ends the turn, `Esc` cancels, `H` help, `P` pause,
  `M` mute, `R` restart. Add `?seed=1234` for a deterministic campaign.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

No build step and no network: `game/index.html` plus its ES modules are
the whole game — original procedural canvas art and synthesized WebAudio
sound, all in code.

## Structure

- `game/src/engine.js` — pure rules: pathfinding, line of sight,
  forecasts, abilities, enemy AI, campaign flow (also runs headless)
- `game/src/data.js` — hero classes, enemy kinds, the three maps, boons
- `game/src/render.js` / `art.js` — board, HUD, forecast card, screens,
  procedural tiles and unit silhouettes
- `game/src/main.js` / `audio.js` / `rng.js` — input, animation queue,
  synthesized sound, seeded RNG
- `main.ts` — hand-in program: copies `game/` + `screenshots/` to
  `/output` and writes `dossier.json` (check with
  `MAKEFUN_OUTPUT_DIR=out node main.ts`)

---

<sub>Entered on [make.fun](https://make.fun/?ref=vnsny7za&utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
