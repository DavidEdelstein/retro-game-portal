# Game Portal

A family game computer in the browser: a vaporwave desktop — sunset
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
   icons drag to wherever you want them (positions are remembered;
   **Start → Reset icon layout** tidies them back), and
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
5. **Themes** is a live theme lab: tap a preview card and the whole portal
   — desktop, windows, taskbar, Rover board and buttons — switches
   instantly, no reload. Five looks, each with its own desktop scene:
   **Vaporwave Sunset** (default; the sun lives here), **Sleek Neon**
   (deep slate city grid, glass panels, diagonal light streaks),
   **Exapunks Terminal** (charcoal code panels, phosphor-green glyph
   columns, amber, sharp corners), **Arcade Cabinet** (black starfield,
   marquee stripes, confetti pixels, primary neon), and **Cyberdeck**
   (modern hacker deck: black glass, a faint portal ring with HUD ticks,
   clipped corners, hot-accent Run button). The choice is remembered on
   this device; **Next theme** cycles through them for quick comparison.
   Music matches the theme and switches live when the theme changes.
6. Music is off until you tap **Music off** in the taskbar tray. Each
   theme has its own synthesized ambient-electronic track, generated
   with WebAudio — no audio files, nothing buzzy: warm detuned pads,
   soft filtered arpeggios, round bass, drums low in the mix.
   Vaporwave dreamy pads/arp (96 BPM), Sleek chill synthwave glide
   (92 BPM), Terminal ambient industrial pad (84 BPM), Arcade warm
   synth-funk groove (98 BPM), Cyberdeck deep ambient pulse (88 BPM).
   Tap again to stop it; the choice is remembered.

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
styles.css        five switchable themes (vaporwave default), phone-first
app.js            window manager, profiles, leaderboard, themes, WebAudio sound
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
node tests/window-css.mjs # window fit/taskbar, player removal, music + theme checks
python3 -m http.server    # then open http://localhost:8000
```

## Backlog summary

Tryout order after this shell: dungeon crawler (efficiency, telegraphed
enemies), Tiny Kingdom (simplified turn-based Civilization-like), telegraphed
tactics, card battler, Sokoban, Picross — plus Lights Out and Runner ports.
Bias: turn-based logic/puzzle/strategy over reflex speed, difficulty lanes
per age, visible progress and rewards, graduated hints. Full list in
`docs/BACKLOG.md`.
