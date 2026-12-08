# Kampung Kickoff — Sepak Bola Jalanan 5 lawan 5

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/xfreehome/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/xfreehome/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A complete 5-a-side street soccer game for the [make.fun "Make the best soccer game" bounty](https://make.fun/bounty/best-soccer-game-20261207-1600) ($100, 50 paid places). You are Merah (red), the computer is Biru (blue). Two minutes, most goals win.

## Play

Serve `game/` with any static server and open `index.html`, or run `node serve.ts` and open http://localhost:8080. No build step, no network requests, no libraries — vanilla JS + canvas + WebAudio.

- **Move:** WASD / arrow keys (you control the nearest player to the ball, yellow ring)
- **Shoot:** Space (aims at the opponent's goal; long shots are weaker and less accurate)
- **Pass:** X, Z, or click on the pitch (click near the goal to shoot)
- **Sprint:** Shift (drains stamina)
- **Pause:** P · **Mute:** M · **Restart:** R · **Start:** Enter
- **Difficulty:** Santai / Normal / Sulit on the title screen (keys 1 / 2 / 3)

## What's in the game

- Full match loop: title screen → kickoff → 2-minute clock → goal celebrations → full time with result and stats (shots, possession) → restart
- Opponent AI: chases, marks goal-side, tackles, dribbles, veers past defenders, passes forward under pressure, shoots in range; goalkeepers track the ball, dive to the intercept point, and parry shots
- Your teammates make support runs; tackling pops the ball loose; kickoff protection lets the conceding team build an attack
- Scoreboard HUD (team names, score, clock), stamina bar, timed message banners, goal flash
- Synthesized sound only (WebAudio): kicks, whistle, goal cheer, saves, crowd murmur — no audio files
- Deterministic screenshot staging: `?shot=start|play|goal|end&seed=1`

## Files

- `game/` — the playable game (static files)
  - `index.html`, `style.css`
  - `src/state.js` — shared state, pitch constants, seeded RNG
  - `src/ball.js` — ball physics, shooting, passing, tackling, goal detection
  - `src/players.js` — human control, teammate AI, opponent AI, goalkeepers
  - `src/match.js` — kickoff, clock, goals, full time
  - `src/render.js` — pitch, players, ball, HUD, menu/goal/pause/full-time screens
  - `src/input.js` — keyboard + mouse
  - `src/audio.js` — synthesized WebAudio sounds
  - `src/main.js` — bootstrap, game loop, screenshot staging
- `screenshots/` — 4 real renders of the game (start, play, goal, full time)
- `main.ts` — the make.fun hand-in program (copies `game/` + `screenshots/`, writes `dossier.json`)
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## License

MIT — see [LICENSE](LICENSE).
