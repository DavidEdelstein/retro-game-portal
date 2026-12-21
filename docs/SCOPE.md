# Kids' Game Collection — Shell Scope (paper, Dec 16, 2026)

Status: scoped on paper only. Build order agreed in principle: deepen Rover
(loops, sensors, memory chip) first, then build the shell around proven games.
No repo yet; GitHub repo + Pages handled by Muse when a build earns it.

## The scene

Kid opens one link (computer or phone). "Who's playing?" — tap your name.
Lobby: game cards with stars and next level. Tap a card, play, back button
returns to the lobby with progress updated. Leaderboard tab shows the family
standings. Music on, mute in the corner, always.

## Players (no authentication)

- Lightweight name sign-in: tap your name/avatar color, or add a player by
  typing a name. No passwords, no accounts, no backend.
- Profiles and scores live on the device (localStorage). Honest limit: scores
  do not sync between devices in v1. If the kids play on two machines, each
  machine has its own standings. Sync is a later decision, not v1.
- Anyone can tap anyone's name. This is a family leaderboard, not security.
  (If sibling impersonation becomes a sport, a 4-digit PIN per player is the
  cheap upgrade — parked unless needed.)

## Leaderboard (family competition, fair by lane)

- Standings are **per game, per difficulty lane**. A 6-year-old's Chill best
  never competes with a teen's Turbo best.
- Each lane board shows: player, stars, best score / fewest moves, levels done.
- One family board for total stars across games — bragging rights, with the
  lane boards underneath so the little kids still own their lanes.
- The point, in David's framing: "this person got to this point, let me try"
  — visible progress to chase, inside the family.

## Games in v1

1. **Rover Commands** (flagship) — command blocks, step debugger, red bump
   marker. Ladder: drive → cargo → switch/door → two bots → loops → sensors
   → memory chip (register). One new instruction per level.
2. **Lights Out** (brain side dish) — Starter/Easy/Medium/Hard, solver Hint,
   strategy Tips. Score: fewest moves, hints counted.
3. **One-Button Runner** (arcade side dish) — Flip and Hold mechanics,
   Chill/Normal/Turbo. Final spacing/physics tuning pass at build time
   (bracket known from POC tryouts: impossible-dense ↔ sparse-easy).
4. **Dungeon Crawler** (turn-based tactics, built Dec 21) — tap-to-move,
   telegraphed enemies, key/door/gold, sword/shield/potion choices, spikes from floor 7,
   twelve floors, solver-verified par/perfect-par.
5. **Tiny Kingdom** (engine-builder POC, built Dec 21, held with Synthwave
   theme) — 7×7 island tableau: workers, buildings, event cards; absolute
   win/lose (goal before clock, starvation loses); three scenarios ×
   Cozy/Normal/Hard.
6. **Brick Breaker** (arcade, built Dec 21) — paddle/ball/bricks, six
   levels, steel bricks, wide/multi-ball/laser power-ups, three lives.
7. **Missile Defense** (arcade, built Dec 21) — tap-to-intercept blooms,
   five cities, three bases, waves × Cozy/Normal/Hard; survive the wave
   or lose every city.

Parked: Slingshot Towers (only with precarious structures, weak points,
collapse-based win — pyramids are out). Cut: Code Breaker (guesswork).

## Scoring (per game, feeds stars + leaderboard)

- Rover: level complete = 1 star; complete at/under par commands = 2;
  par with no bumps = 3.
- Lights Out: solve = 1 star; solve near par moves = 2; par, no hints = 3.
- Runner: score thresholds per lane = 1/2/3 stars; best score is the board.
- Dungeon: escape = 1 star; within par + 4 moves = 2; perfect (perfect
  par, every gold coin, no damage) = 3.
- Kingdom: win = 1 star; win by par turn = 2; well before par with a rich
  surplus = 3. Best is fewest turns to win.
- Breaker: clear = 1 star; clear losing at most one ball = 2; flawless
  clear = 3. Best is score per level.
- Missile: survive wave 3 = 1 star; wave 5 = 2; wave 7 with 3+ cities = 3.
  Best is waves survived, then score, per lane.
- Stars unlock nothing punitive — next level always open. Stars are for
  chasing, not gating. (Revisit if a kid asks for locked levels.)

## Shell screens

1. Who's playing (profiles + add player)
2. Lobby (game cards: stars, next level, lane best)
3. Leaderboard (family total + per-game/per-lane boards)
4. Game screen (back to lobby, mute, restart)
5. Settings (music on/off, sound on/off, reset a player's scores — parent move)

## Look and sound

- One theme across games: lifted dark slate (legible on David's phone, never
  full system-dark murk), bright accents, big tap targets.
- Synthesized music loop + sound effects (WebAudio, no copyrighted tracks).
  Mute from day one. Music can differ per game, same family of sounds.
- Juice budget goes to Rover first (flagship), then Runner, then Lights Out.

## Technical shape

- One static site: HTML/CSS/JS, no backend, no accounts.
- One GitHub repo, GitHub Pages, one bookmarkable link. Muse handles repo
  stages; David does not.
- Persistence: localStorage (profiles, progress, bests, settings).
- Works on phone and computer browser. No app store, no install.
- Each game is a module behind the shell: same header (back, mute, player),
  same star reporting, so adding Slingshot later is a card + a module.

## Build order

1. Deepen Rover: loops → sensors → memory chip (POC tryouts, like tonight).
2. Shell skeleton: profiles, lobby, leaderboard, one game wired end-to-end.
3. Port Lights Out and Runner in; final runner tuning pass.
4. Juice + music pass, Rover first.
5. GitHub repo + Pages; kids play on the real link; iterate from their play.

## Open questions (decide at build, not now)

- Player avatars: color + initial, or pick-an-icon?
- Family board weighting: raw total stars, or stars per lane normalized?
- PIN per player if impersonation becomes a thing?
- Cross-device sync ever, or is one main machine the arcade cabinet?

## Style reference (David, 2026-12-20)
Retro desktop-OS portal, after Multiplier.fm (https://multiplier.fm/episodes/mfm-004/): desktop-OS structure (icons, windows, taskbar/start/clock) with vaporwave colors — David clarified Dec 20 night that retro meant Multiplier's cool colors, not gray/teal office look; first shipped version read boring for kids and was restyled (sunset gradient, synthwave grid, chrome title, per-game accent title bars, candy buttons). Take the style, not the chaos: tidy, big tap targets, readable type, phone-first.

## Status update (Dec 21, 2026)
Shell shipped as Game Portal (retro desktop, five switchable themes with
matching music, profiles, leaderboard). Rover Commands playable (12 levels).
Lights Out ported Dec 21: Starter/Easy/Medium/Hard lanes, solver-optimal
par, counted Hint, Tips panel, stars per lane feeding the family total.
Runner ported Dec 21: Flip/Jump/Hold mechanics × Chill/Normal/Turbo
lanes, distance-based fair spawning derived from capped top speed,
distance star thresholds, bests per mechanic and lane.
Dungeon Crawler built Dec 21: twelve floors, skeleton chase + slime patrol,
red danger telegraphs, sword (one-hit skeletons), shield (blocks one
hit), potion heal-now-or-save choice, undo, beat-your-best per floor,
leaderboard folder. Deeper loot/choices backlogged.
Tiny Kingdom POC built Dec 21: tableau/engine-building + absolute win/lose
spine, three scenarios × three difficulties, deterministic event cards,
greedy-play simulation wins all nine combos; ships with Synthwave theme.
Brick Breaker + Missile Defense built Dec 21 as the arcade pair: six
Breaker levels with power-ups; Missile waves across three lanes with
chain blooms and absolute win/lose.
