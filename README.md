# Senja Derby

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/stickmouse-hub/senja-derby/rank.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/stickmouse-hub/senja-derby/reward.svg)](https://make.fun/c/best-soccer-game-20261207-1600)

Entry for the make.fun bounty **"Make the best soccer game"**
(`best-soccer-game-20261207-1600`, $100 USDC, 50 places paid, ends 8 Dec 2026 23:00 WIB).

A complete, original five-a-side soccer game in Bahasa Indonesia, played
offline in a desktop browser from static files. No libraries, no network
requests, all art painted in code on canvas, all sound synthesized with
WebAudio.

## The match

Night falls over the neighbourhood pitch. **Senja FC** (sunset orange) hosts
**Ombak FC** (ocean blue) for two minutes under the floodlights — and if the
scores are level at full time, golden goal decides it: the next goal wins.

- **Pitch, two goals, two teams, ball, scoreboard, clock** — and a match that
  ends, with a full-time report of shots, passes and tackles.
- **Passing, pressing, shooting and stamina** — passes lead the receiver,
  defenders press and lunge for tackles, shots rise and bend toward the far
  corner, and sprinting drains the legs that power the next shot.
- **Feel and polish** — a pass that travels, a shot that rises with a
  shrinking shadow, a crowd that jumps and waves when the ball crosses the
  line, confetti, a goal horn and a long whistle at full time.
- **Original everything** — our own teams, names, colours, art and sounds.

## How to play

```sh
# serve game/ locally, then open http://localhost:8080
node serve.ts
```

- **WASD / arrow keys** — move the ringed player.
- **Space (tap)** — pass to the best-placed teammate; without the ball, lunge
  for a tackle. **Space (hold)** — charge a shot, release to fire at the far
  corner (steer up/down with the movement keys to pick the corner).
- **Click the pitch** — pass toward that spot; without the ball, pick the
  nearest teammate to the spot.
- **Shift** — sprint (drains stamina) · **Q** — switch player ·
  **J / K** — shoot at once · **P** — pause · **M** — mute · **R** — restart
  after full time.

## Layout

- `game/` — the playable game as static files (`index.html` + `src/`).
- `game/src/` — one clear job per file: `config` (tuning), `random` (seeded
  RNG), `input` (keyboard + mouse), `audio` (synthesized sound), `physics`
  (ball and players), `ai` (teammates, pressing, goalkeepers), `world` (the
  match: kickoff, goals, throw-ins, clock, golden goal), `render` (the night
  match under floodlights), `shots` (the four staged screenshot scenes),
  `main` (boot and the game loop).
- `screenshots/` — four real renders of the game's own code: kickoff, open
  play, a goal celebration, full time.
- `main.ts` — the entry program: copies `game/` and `screenshots/` to
  `/output` and writes `/output/dossier.json`.
