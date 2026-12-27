# Floor Is Gone (code)

Turn-based ragdoll party game: 2 to 8 players secretly pick one of 8 moves, all play at once, then red tiles fall. TypeScript 7, Vite, Preact, Three.js, Rapier, one Cloudflare Worker. Status and decisions: `../ABOUTME.md`.

## Commands
- `npm run dev`: build, then `wrangler dev` on port 5203. `npm test` (about 25 s), `npm run typecheck`, `npm run ship` (build, tests, deploy; a deploy restarts all rooms).
- `node scripts/e2e.mjs [address]`: PC and phone in real Chrome, compares both screens after every turn. About 90 s.
- `node scripts/shots.mjs roof,ice [address]`: pictures of rounds per place in `shots/`. Run one browser script at a time, two overload the laptop. `sheet.mjs` puts pictures side by side, `pictures.mjs` remakes icon and card.
- `node scripts/rounds.mjs [rounds] [players] [place]`: turns per round, hits per move, ways to go out, without drawing. Run after changing numbers. `reach.mjs`: does each move hit, by distance.

## Where things are
- `shared/sim.ts`: the game. `play(moves)` starts a turn, `step()` until `resting`. `HITS`, `RUN`, `LENGTH`, `POSES` hold the numbers per move, `TOUGH` what each joint takes. Plain state is in `d`, so `new Sim(old)` copies a running game (used for the ghost preview). Bots think in `brain()`.
- `shared/moves.ts`, `places.ts`, `look.ts`: lists. `server/game.ts`: room logic, tested without Cloudflare. The server never simulates: it collects moves, sends them out, and takes the result the screens report (the host's counts).
- `src/main.tsx`: pages, aiming, the frame loop, catching up after a reload (replays `state.log`).
- `src/render/`: `view.ts` (camera, events to effects), `figure.ts` (people, hats), `worlds.ts` (places), `bits.ts` (sparks, blood, stains, rings), `post.ts` (glow, automatic detail).

## Rules
- Every screen simulates by itself, so `sim.ts` may only use + - * / and Math.sqrt/abs/min/max/floor. No Math.sin, no Math.random, nothing from the drawing side may change it.
- Hits are collected first and applied together, so no seat has an advantage.
- A new hat: `LISTS.hat` and `hatShape()`. A new place: `PLACES` and `WORLDS`, plus `danger()` if it has one. Tile shapes need colors on every corner (`part()`), otherwise they turn black.
- Anything the hints promise (what dodges what) has a test in `test/game.test.ts`.
