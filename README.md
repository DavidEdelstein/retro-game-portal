# Retro Game Portal

A family game computer in the browser: a vaporwave retro desktop — sunset
gradient, synthwave grid, chrome title, glowing game icons, windows with
colorful gradient title bars, taskbar, Start menu, clock — holding arcade and
brain-burner games for kids ages 6–15. Phone-first, big tap targets, readable
type: retro colors, not retro chaos, and not gray office software.

Static site, no build step. Open `index.html` or serve the folder; it is
ready for GitHub Pages as-is.

## How to play

1. Tap **Who's Playing** and pick your name (or add a player). The ✕ beside a
   name removes that player and their stars, after a confirmation. No
   passwords — profiles and stars live in `localStorage` on this device only
   and do not sync between devices.
2. Open a game from its desktop icon or the Start menu. On a computer,
   windows drag by their title bar, resize from the bottom-right corner, and
   maximize/restore with the ▢ button (or double-click the title bar). Every
   window opens at its full content height, on first open and on reopen, and
   always stays above the taskbar; taller content scrolls inside, so every
   control is reachable. On a phone they open near-fullscreen above the taskbar. The
   taskbar switches between open windows.
3. **Rover Commands** (playable): build a program from command chips, press
   **Run**, watch the rover obey. **Step** runs one command at a time so you
   can debug. The red chip is the command that bumped. **Reset** keeps your
   program. **Hint** gives three graduated hints: a counting nudge, then
   checkpoints/segments, then a skeleton — plain wording, counted.
4. Stars per level: finish = 1, finish at or under par chips = 2, par with
   no bumps = 3. Levels are never locked; stars are for chasing. The
   **Leaderboard** window shows family totals and per-level stars.
5. Music is off until you tap **Music off** in the taskbar tray. It is a
   synthesized vaporwave loop (96 BPM, Am9–Fmaj7–Cmaj7–G6: detuned pads,
   arpeggio, round bass, soft drums, feedback delay) generated with
   WebAudio — no audio files. Tap again to stop it; the choice is remembered.

### Rover Commands instruction ladder

One new idea per tier: drive → wall detour → cargo grab/drop → switch +
door → **Repeat** loops (capped at ×6, counts ×2/×3/×4/×6, so routes must be
composed from segments instead of one mega-loop) → **Sensor step** (wall
ahead? turn instead of moving; clear ahead? move forward) → **memory**
(Read code stores a number in one slot, Use code opens a matching gate;
reading a new code replaces the old one) → Full Mission capstone composing
all three. 12 levels, chip limits and par on every level.

Lights Out and Runner windows are labeled prototypes for now — see the
backlog for what ships next.

## Structure

```
index.html        desktop, icons, windows, taskbar
styles.css        vaporwave retro desktop theme, phone-first
app.js            window manager, profiles, leaderboard, WebAudio sound
games/rover.js    Rover levels, simulation, and game UI (ES module)
tests/simulate.mjs  verifies every Rover level solution
docs/SCOPE.md     original shell scope
docs/BACKLOG.md   game backlog and tryout order
```

## Testing

```
node --check app.js
node --check games/rover.js
node tests/simulate.mjs   # every level solution wins within chip limit + repeat cap
node tests/window-css.mjs # window fit/taskbar, player removal, music wiring checks
python3 -m http.server    # then open http://localhost:8000
```

## Backlog summary

Tryout order after this shell: dungeon crawler (efficiency, telegraphed
enemies), Tiny Kingdom (simplified turn-based Civilization-like), telegraphed
tactics, card battler, Sokoban, Picross — plus Lights Out and Runner ports.
Bias: turn-based logic/puzzle/strategy over reflex speed, difficulty lanes
per age, visible progress and rewards, graduated hints. Full list in
`docs/BACKLOG.md`.
