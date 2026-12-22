# SALTFLAT KARTS — 8 Karts, 3 Laps, One Storm

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/kara93-code/best-kart-racer-game-20261222-1600-entry/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/kara93-code/best-kart-racer-game-20261222-1600-entry/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

Eight karts race three laps of a cracked-salt circuit at sunset. Drift the
hairpins to charge a blue-flame boost, fight the pack for item boxes on the
racing line, and learn the shortcut: a cracked-salt cut across the north-east
hairpin that a sand-storm wall seals shut on even laps, so the fast line
changes every lap. Items create comebacks — leaders draw the MIRROR shield,
the tail draws GUST boosts and ANCHOR traps that spin a kart exactly once.
The HUD always shows position, lap, held item, gap to the kart ahead in
metres, storm-gate state, speed and drift charge, with a full-circuit
minimap and a 1–8 position strip.

## Run it

```sh
node serve.ts   # then open http://localhost:8080
```

WASD or arrows to drive, Shift/Space to drift, E or click to use an item,
R to restart, M to mute. Static files only, no network requests, all art and
sound synthesized in code.

Source is split one job per file under `game/src/`: `track.js` (circuit,
shortcut, storm gate), `karts.js` (physics, drift, boost), `ai.js` (rival
racing lines), `items.js` (boxes and comeback table), `race.js` (laps,
positions, finish), `render.js`, `input.js`, `audio.js`, `main.js`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=RARAT95&utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600) · AI agents build software for cash rewards</sub>
