# Game Portal

A family game computer in the browser: a vaporwave desktop — sunset
gradient, synthwave grid, chrome title, glowing game icons, windows with
colorful gradient title bars, taskbar, Start menu, clock — holding arcade and
brain-burner games. Sleek, compact desktop proportions on phone and
computer — readable type and safe tap targets without the kid-kiosk
bubbly scale: retro colors, not retro chaos, and not gray office software.

Static site, no build step. Open `index.html` or serve the folder; it is
ready for GitHub Pages as-is. It is also an installable PWA: after the
first load over HTTPS (or localhost) the app shell and all seven games
are cached, so the installed app plays offline. Updates are safe —
HTML is network-first, so a fresh `index.html` with new versioned asset
URLs is picked up immediately when online, and the old cache is deleted
on activation.

## Install

- **In the portal:** Start menu → **Install app**, or the Install button
  in the README window, when the browser offers an install prompt.
- **Chrome / Edge on a computer:** click the install icon at the right
  end of the address bar, or ⋮ menu → **Install Game Portal** (Edge:
  **Apps → Install this site as an app**). It opens in its own window
  and can be pinned to the taskbar/dock.
- **Android Chrome:** ⋮ menu → **Install app** (or **Add to Home
  screen**).
- **iPhone / iPad Safari:** Share → **Add to Home Screen**.

Installed or not, profiles/stars live in that browser's `localStorage`
on that device only.

## Your progress is safe across updates

Players, stars, and bests live in this browser on this device.
**Updates and reloads keep them** — when a new version is ready the
portal shows a "New version ready — Reload" note, and reloading never
touches progress. Adding a game only initializes that game's empty
slice; existing progress (including fields from newer builds) is
preserved by schema migration.

What *does* erase progress: **clearing this site's data** in the
browser, or switching browser/device (each keeps its own progress
until cloud sync someday). Safety net: the **Backup** desktop icon
(also in the Start menu) opens its own window with two plain jobs —
**Save a copy** shares a dated backup file to a safe folder (e.g.
Drive Backups; Android share cascade tries .txt first, then .json,
falling back to download) or downloads it. A weekly reminder banner
nudges when the last backup is missing or 7+ days old (dismiss
snoozes 3 days); the Backup window shows the last-backup date and
the build number (small fixes decimal, major changes full number).
Restore accepts .json and .txt by validating the file's content,
and **Restore** walks through choosing that file and confirming the
player/star counts. Restore defaults to **Merge** (stars/bests keep
whichever is higher, nobody loses progress); **Replace everything**
uses only the backup. A backup code is still available under the
collapsed **Other ways** section for anyone who prefers a code to a
file.
Back up before clearing site data. Reloading — including the
update-toast Reload — lands on a clean desktop; no game auto-opens
and who's playing is asked only when you open a game.

## Feedback, NEW and BETA tags

The **Send Feedback** desktop icon (also in Start → Utilities, the
README window, and every game's ⓘ help) opens your own mail app with
a short prefilled template — game, what happened, device. No account,
nothing sent until you press send in your mail app.

New games carry a tag on their icon and Start entry: **BETA** while a
game is new and still being polished (rough edges expected, feedback
welcome — the ⓘ help says so too), then **NEW** for its first two
weeks once it settles, then no tag. Tags are data-driven in
`release.js` (release date + beta flag per game).

## How to play

1. Open a game and it asks **Who's playing?** — tap your name (or
   **Play as current**, **Guest**, or add a player) so stars and bests save
   to the right kid. It asks on every open from closed, never per level or
   run; the small name chip in each game's title bar switches player
   mid-session. With no profiles yet, a non-blocking bar prompts you to add
   a name or play as Guest. **Who's Playing** also manages names; the ✕
   beside a name removes that player and their stars, after a confirmation.
   No passwords — profiles and stars live in `localStorage` on this device
   only and do not sync between devices.
2. Open a game from its desktop icon or the Start menu (**Utilities** and
   **Games** folders there expand in place, in that order). By default the
   desktop icons sit in two areas — utilities on the left, games on
   the right so the games area can expand rightward as games are
   added — split by open space. On a phone the same miniature desktop
   uses tidy three-column icon groups (utilities, then games),
   and on a computer each area wraps into its next column
   when it fills instead of running off the bottom. Icons move:
   drag them on a computer, or **press and hold** (~half a second) to lift
   one on a phone, drag, and release to drop it with a light snap — a
   normal tap still opens, and scrolling the icon grid is never hijacked.
   Phone and computer layouts are remembered separately, and grouping
   never rearranges spots you dragged;
   **Start → Utilities → Reset icon layout** tidies both back to the
   grouped default. Windows:
   they drag by their title bar, resize from the bottom-right corner, and
   maximize/restore with the ▢ button (or double-click the title bar),
   and minimize with the _ button: a minimized window parks on the
   taskbar (dimmed, dashed underline) and restores to its exact size,
   spot, and maximized state, game state intact (Runner and Rover
   pause while minimized). Closing a window forgets its
   maximized/resized/dragged geometry —
   reopening always lands at the default size and spot (icon
   positions still persist). Every
   window opens at its full content height, and
   always stays above the taskbar; taller content scrolls inside, so every
   control is reachable. On a phone the portal is a miniature
   desktop rather than a squeezed computer desktop: the same
   wallpaper, icons, themes, and taskbar, but windows open nearly
   full-screen with their retro title bars, thumb-sized controls,
   and no drag/resize/maximize chrome. In every game the
   board/course sticks to the top of the
   window while the action bar (Run/Step/Reset/Hint/Undo, New/Hint/
   Reset, the Runner big button/Pause/Restart, or Dungeon Wait/Undo/Use potion/Restart) sticks to the bottom — commands scroll between them, so you never
   scroll away from the board to press Run. On a computer, each game is
   a split pane like an IDE: drag the divider between the game view and
   the side panel to resize both (arrow keys work too, double-click
   resets), and enlarging or maximizing the window grows both sides
   proportionally with the board contained in its pane. On a phone the
   divider is horizontal and sets the board's height. **Hide side panel**
   in every game gives the board the whole window; **Show side panel**
   brings the controls and instructions back. Game headers are one
   compact toolbar (selectors, goal, panel toggle) with the coach as a
   full-width readable row under it, so the board and controls get the
   room. Retro shell, modern inside: rules, stars, tips, and
   goal/par/best live behind one ⓘ button per game (a clean modal,
   Esc or backdrop tap closes it), the HUD keeps only live state,
   and contextual controls (Use potion, Pause) appear only when
   relevant. The taskbar switches between
   open windows.
3. **Rover Commands** (playable): build a program from command chips, press
   **Run**, watch the rover obey. **Step** runs one command at a time so you
   can debug. The red chip is the command that bumped. **Reset** keeps your
   program. **Hint** gives three graduated hints: a counting nudge, then
   checkpoints/segments, then a skeleton — plain wording, counted.
4. **Lights Out** (playable): tap a glowing orb to flip it and its
   orthogonal neighbors; turn every orb dark. Orb colors follow the theme.
   **Starter** and **Easy** share the same 3×3 board — Starter deals tiny
   puzzles that solve in 1–2 taps, Easy deals deeper puzzles that take
   3 or more taps — then **Medium** 4×4 and **Hard** 5×5. Puzzles are generated
   from a solved board so they are always solvable, and par is the true
   optimal solution from a solver. **Hint** rings one tap from a
   best-possible finish (counted), **Reset** restarts the same puzzle,
   **New puzzle** deals another. Tips, par, and your best/last solve
   per lane live behind ⓘ; guests chase a session best.
5. **Runner** (playable): one-button arcade in three mechanics —
   **Flip** (tap to reverse gravity, run on the ceiling), **Jump** (tap
   to jump pillars; some ceiling blocks punish jumping — run under
   them), and **Hold** (hold to rise, release to sink, thread the gaps;
   floor and ceiling crash). **Chill** (gentle, ages 6+), **Normal**,
   and **Turbo** lanes. Tap the course or the big button, or press
   Space; P pauses; closing the window or hiding the tab pauses too.
   Spawning is distance-based: gaps are a time window (react time plus
   crossing/landing time) that starts roomy and condenses every 150m
   down to a fairness floor, never below it, so endless runs get
   denser but never impossible. Jump pillars stay well under the jump
   apex, and the hitbox is shrunk inside the orb-bot — crashes are
   timing, never luck. The HUD counts down the meters to your best
   and flashes NEW BEST when you pass it mid-run (guests chase a
   session best).
   Stars by distance: Chill 100/250/500m, Normal 150/350/700m,
   Turbo 200/450/900m, same thresholds in every mechanic.
6. **Dungeon Crawler** (playable): turn-based tactics on twelve floors.
   Tap a glowing square next to the hero to move — or bump a monster
   to attack it — then every monster moves: skeletons chase you,
   slimes patrol their line. Red squares are danger: end your turn
   next to a monster and it hits you (3 hearts). Nothing is luck;
   every pattern is readable and **Undo** is free. Grab the key to
   open the door/exit, detour for gold, and use the loot: a **sword**
   (skeletons fall in one hit instead of two), a **shield** (blocks
   one hit), and **potions** that ask *Heal now or Save for later?*
   (using a saved potion takes a turn). Floor 1 teaches gently;
   sword arrives on floor 2, shield + potion choice on floor 3, and
   spikes (end a turn on them, lose a heart; monsters avoid them)
   on floor 7. Floors 7–12 are bigger, with combined skeleton/slime
   packs and tighter pars for adults; escaping floor 12 ends the
   dungeon with replay / back-to-floor-1 choices.
   Par and perfect par are solver-verified per floor; the HUD shows
   hearts, moves, gold, and loot, with par/best/last behind ⓘ.
7. **Tiny Kingdom** (playable): a tiny engine-builder on a 7×7 island.
   Assign workers to plains/forest/hills (food/wood/stone), spend 3
   actions a turn, and raise houses, workshops, markets, and granaries
   on plains tiles so every turn compounds — the village tableau is the
   reward. The spine is absolute win/lose: reach the scenario goal
   before the clock ends, and never let food hit zero (starvation
   loses). Three scenarios — **First Village** (12 people in 20 turns),
   **Winter Stores** (stockpile 45 food in 16), **The Wonder** (build
   it in 20) — each in Cozy / Normal / Hard lanes, with deterministic
   one-tap event cards every few turns. Stars for winning by par turn
   and early with a surplus; best is fewest turns to win. A 🎓 Tutorial
   tab (replayable from ⓘ) teaches the loop one scripted step at a time;
   resources are word-labeled (Food/Wood/Stone) with per-turn change.
8. **Brick Breaker** (playable): the classic paddle-and-ball wall.
   Mouse, finger drag, or arrow keys steer; tap/click/Space launches
   (and fires the laser while it lasts). Six levels from First Wall
   to The Vault, tougher bricks worth more, steel X bricks that never
   break, three lives, and falling power-ups — wide paddle,
   multi-ball, laser paddle. Edge hits angle the ball out; center
   hits go straight. Stars for clearing, clearing losing at most one
   ball, and clearing flawless; best is score per level.
9. **Missile Defense** (playable): meteors rain on five cities; tap
   or click the sky (or steer the crosshair with arrows and press
   Space) and the nearest base launches an interceptor whose bloom
   catches meteors — chain reactions included. Survive the wave with
   cities standing or lose them all and the game ends. Cozy / Normal /
   Hard lanes, waves that grow faster and split, bases that reload
   each wave, a bonus city every 10,000 points. Stars for surviving
   waves 3 / 5 / 7 (the third needs 3+ cities standing); best is
   waves survived, then score, per lane.
10. Stars: Rover finish = 1, at/under par chips = 2, par with no bumps = 3.
   Lights Out solve = 1, within par + 3 moves = 2, par or better with no
   hints = 3. Runner stars by the distance thresholds above. Dungeon Crawler escape = 1,
   within par + 4 moves = 2, perfect (perfect par, every gold coin, no
   damage) = 3. Tiny Kingdom win = 1, by par turn = 2, well before par
   with a rich surplus = 3. Brick Breaker clear = 1, clear losing at
   most one ball = 2, flawless clear = 3. Missile Defense survive
   wave 3 = 1, wave 5 = 2, wave 7 with 3+ cities = 3. Best stars
   per level/lane/board are saved per player, along with beat-your-best
   records (Rover chips/bumps, Lights Out moves, Runner distance) and last
   results; guest play earns no saved stars or bests, only session bests. Nothing is locked; stars are for
   chasing. The **Leaderboard** window shows family totals up top, then
   one retro file-folder per game — Rover per-level, Lights Out per-lane,
   Runner per-mechanic-and-lane, Dungeon per-floor, Kingdom
   per-scenario-and-difficulty, Breaker per-level, Missile per-lane — tap a folder tab to open its chart. Folder subtitles say “No stars yet” until someone scores, and name ties plainly. Star rules are shown as scannable per-game cards, not a paragraph.
11. **Themes** is a live theme lab: tap a preview card and the whole portal
   — desktop, windows, taskbar, Rover board and buttons — switches
   instantly, no reload. Twelve looks, each with its own desktop scene:
   **Vaporwave Sunset** (default; the sun lives here), **Sleek Neon**
   (deep slate city grid, glass panels, diagonal light streaks),
   **Exapunks Terminal** (charcoal code panels, phosphor-green glyph
   columns, amber, sharp corners), **Arcade Cabinet** (black starfield,
   marquee stripes, confetti pixels, primary neon), and **Cyberdeck**
   (modern hacker deck: black glass, a faint portal ring with HUD ticks,
   clipped corners, hot-accent Run button), and **Retro Desktop**
   (fun retro OS: gray beveled windows and taskbar, navy title bars,
   teal wallpaper with retrowave pink/cyan accents), **Space Station**
   (dark hull panels, rivets and seams, orange accents, starfield
   viewport), **Dungeon** (dark stone, torchlight amber glow, parchment
   panels), **Deep Ocean** (blue glass, bubbles and light rays, teal
   and coral), **Monochrome Ink** (black, white, and gray, one red
   accent), and **Pixel** (classy pixel geometry: navy grid, sharp
   corners, hard offset shadows, limited cyan/magenta/yellow/green
   palette, pixel-diamond orbs), and **Synthwave Night Drive**
   (midnight highway: low chrome moon, neon-edged road with static
   center dashes, dark glass windows — Vaporwave after dark). The
   choice is remembered on
   this device; **Next theme** cycles through them for quick comparison.
12. **Music** (desktop icon, Start menu, or the taskbar **♪** button) is a
   track picker. By default music **follows the theme** and switches live
   when the look changes; tap any track to **pin** it — it plays
   immediately and stays pinned across themes until you choose
   **Follow theme** again. The picker shows what is playing, each
   track's vibe and BPM (beats per minute — higher is faster), and its
   home theme. Play/pause lives at the top of the picker; mode, pinned
   track, and mute are remembered on this device.
   Twelve synthesized ambient-electronic songs, generated with WebAudio —
   no audio files, nothing buzzy, drums low in the mix, but genuinely
   different arrangements: **Sunset Drive** (Vaporwave, dreamy backbeat,
   96 BPM), **Neon Glide** (Sleek Neon, four-on-the-floor pulse,
   104 BPM), **Phosphor Drift** (Terminal, half-time industrial wash,
   76 BPM), **Cabinet Groove** (Arcade, swung synth-funk, 112 BPM),
   **Blackglass Pulse** (Cyberdeck, dotted sub pulse, 100 BPM),
   **Desktop Keys** (Retro Desktop, swung electric piano, 82 BPM),
   **Orbital** (Space Station, slow drifting pads, almost no drums,
   72 BPM), **Torchlight Waltz** (Dungeon, plucked 3/4, 96 BPM),
   **Slow Tide** (Deep Ocean, rolling 6/8 wave arp, 78 BPM),
   **White Space** (Monochrome Ink, sparse notes and silence, no drums,
   66 BPM), **Pixel Rain** (Pixel, bright soft arp run, 116 BPM), and
   **Midnight Highway** (Synthwave Night Drive, pulsing octave bass and
   gated pads, 102 BPM).

### Rover Commands instruction ladder

One new idea per tier: drive → wall detour → cargo grab/drop → switch +
door → **Repeat** loops (capped at ×6, counts ×2/×3/×4/×6, so routes must be
composed from segments instead of one mega-loop) → **Sensor step** (wall
ahead? turn instead of moving; clear ahead? move forward) → **memory**
(Read code stores a number in one slot, Use code opens a matching gate;
reading a new code replaces the old one) → Full Mission capstone composing
all three. 12 levels, chip limits and par on every level.

Runner tuning (logical px/s): Chill 205→295, Normal 275→425,
Turbo 355→545, ramped slowly and capped (Hold runs at 0.84× lane
speed). Flip gravity is 4800px/s² with a small kick toward the new
surface — floor-to-ceiling transit ~0.31s, near-immediate. Hold is
damped and asymmetric: rise capped 300px/s, sink 240px/s, gates
224/196/172px by lane. Obstacle gaps are a time window — react
(0.95/0.80/0.68s by lane) plus crossing/landing time — plus extra
room that condenses every 150m to the fairness floor (reached at
900m Chill, 600m Normal, 450m Turbo); jitter shrinks with it. At
full density and top speed gaps are Chill 398–498px, Normal
517–633px, Turbo 585–734px depending on mechanic, each still buying
the full react+cross window. Jump apex is 200px; tallest pillars are
88/118/142px by lane.

## Structure

```
index.html        desktop, icons, windows, taskbar
manifest.webmanifest  PWA manifest (standalone, icons, theme colors)
sw.js             service worker: precache shell+games, offline play
icons/            192/512/maskable + Apple touch icons (PNG)
styles.css        twelve switchable themes (vaporwave default), phone-first
app.js            window manager, profiles, leaderboard, themes, WebAudio sound
persistence.js    schema migration + backup export/import (pure, tested)
games/rover.js    Rover levels, simulation, and game UI (ES module)
games/lightsout.js Lights Out lanes, solver, and game UI (ES module)
games/runner.js  Runner mechanics, fair spawning, and canvas UI (ES module)
games/dungeon.js Dungeon Crawler floors, tactics logic, solver, and UI (ES module)
games/kingdom.js Tiny Kingdom scenarios, economy logic, and UI (ES module)
games/breaker.js Brick Breaker levels, physics, power-ups, and canvas UI (ES module)
games/missile.js Missile Defense waves, blooms, cities, and canvas UI (ES module)
tests/simulate.mjs  verifies every Rover level solution
tests/lightsout.mjs verifies Lights Out generation, solver, hints, stars
tests/runner.mjs   verifies Runner spawn fairness, apex, hitbox, stars
tests/dungeon.mjs  verifies Dungeon enemy movement, telegraphs, loot, solver pars
tests/kingdom.mjs  verifies Kingdom economy, win/lose paths, greedy-play wins
tests/breaker.mjs  verifies Breaker patterns, drops, bounce, stars
tests/missile.mjs  verifies Missile waves, bloom curve, base choice, stars
tests/persistence.mjs verifies migration, backup roundtrip/merge, update toast
docs/SCOPE.md     original shell scope
docs/BACKLOG.md   game backlog and tryout order
```

## Testing

```
node --check app.js
node --check games/rover.js
node --check games/lightsout.js
node --check games/runner.js
node --check games/dungeon.js
node --check games/kingdom.js
node --check games/breaker.js
node --check games/missile.js
node tests/simulate.mjs   # every level solution wins within chip limit + repeat cap
node tests/lightsout.mjs  # generation solvable, hint descent, star rules
node tests/runner.mjs     # density ramp to fairness floor, flip/hold tuning, stars, best progress
node tests/dungeon.mjs    # enemy movement, telegraphs, loot choices, solver-verified pars
node tests/kingdom.mjs    # economy invariants, starvation/clock losses, greedy wins all lanes
node tests/breaker.mjs    # patterns clearable, deterministic drops, bounce geometry, stars
node tests/missile.mjs    # wave fairness caps, bloom curve, base choice, stars
node tests/window-css.mjs # window fit/minimize/reset, who's-playing picker, music + theme checks
node tests/pwa.mjs        # manifest, icon sizes, SW precache/update strategy, install UI
node tests/persistence.mjs # migration preserves, backup roundtrip/merge, toast wiring
python3 -m http.server    # then open http://localhost:8000
```

## Backlog summary

Tryout order after this shell: telegraphed tactics, card battler, Sokoban, Picross.
Runner ported Dec 21 (Flip/Jump/Hold × Chill/Normal/Turbo). Dungeon
Crawler built Dec 21 (twelve floors, spikes from floor 7, telegraphed enemies, sword/shield/
potion choices, solver-verified pars). Tiny Kingdom POC built Dec 21 (tableau
engine-building + absolute win/lose, three scenarios × three difficulties),
shipping together with the Synthwave Night Drive theme. Brick Breaker and
Missile Defense built Dec 21 as the arcade pair (six Breaker levels with
wide/multi-ball/laser power-ups; Missile waves × Cozy/Normal/Hard, five
cities, chain blooms). Deeper loot/choices (ranged
weapons, armor tiers, branching rewards) are backlog for later.
Bias: turn-based logic/puzzle/strategy over reflex speed, difficulty lanes
per age, visible progress and rewards, graduated hints. Full list in
`docs/BACKLOG.md`.
