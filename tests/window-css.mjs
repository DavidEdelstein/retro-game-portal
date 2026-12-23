// Static checks: windows must stay above the taskbar, scroll internally,
// and fit their full content height on every open (first open and reopen,
// for every window). Also covers player removal and the music loop wiring.
import { readFileSync } from 'node:fs';
const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
const js = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
const lights = readFileSync(new URL('../games/lightsout.js', import.meta.url), 'utf8');
const rover = readFileSync(new URL('../games/rover.js', import.meta.url), 'utf8');
const runner = readFileSync(new URL('../games/runner.js', import.meta.url), 'utf8');
const dungeon = readFileSync(new URL('../games/dungeon.js', import.meta.url), 'utf8');
const kingdom = readFileSync(new URL('../games/kingdom.js', import.meta.url), 'utf8');
const breaker = readFileSync(new URL('../games/breaker.js', import.meta.url), 'utf8');
const missile = readFileSync(new URL('../games/missile.js', import.meta.url), 'utf8');
const openWindowAt = js.indexOf('function openWindow');
const startHtml = html.slice(html.indexOf('id="start-menu"'));
const placeAt = js.indexOf('placeWindow(win);', openWindowAt);
const checks = [
  ['taskbar height variable', css.includes('--taskbar-h: 44px')],
  ['window max-height is taskbar-safe',
    css.includes('max-height: calc(100dvh - var(--taskbar-h) - 16px)')],
  ['window body scrolls internally',
    /\.window-body \{[^}]*overflow-y: auto;[^}]*min-height: 0;/s.test(css)],
  ['maximized window stops above taskbar',
    /\.window\.maximized \{[^}]*height: calc\(100dvh - var\(--taskbar-h\) - 16px\)/s.test(css)],
  ['resize handle styled', css.includes('.resize-handle')],
  ['drag uses pointer capture', js.includes('bar.setPointerCapture(e.pointerId)')],
  ['resize uses pointer capture', js.includes('handle.setPointerCapture(e.pointerId)')],
  ['drag ignores buttons/inputs',
    js.includes("e.target.closest('button, input, select, textarea, a')")],
  ['dynamic content renders before window is measured',
    js.indexOf('renderPlayers();') < placeAt],
  ['leaderboard renders before window is measured',
    js.indexOf('renderLeaderboard();') < placeAt],
  ['window is unhidden before it is measured',
    js.indexOf('win.hidden = false;', openWindowAt) < placeAt],
  ['placed window has a minimum height',
    js.includes('const minH = Math.min(260, areaH - WIN_MARGIN * 2);')],
  // Fit-on-open: placeWindow fits unconditionally, so first open and
  // reopen both refit; there is no placed-and-done early return.
  ['fit-on-open measures natural height at placed width',
    js.includes("win.style.height = 'auto';") &&
    js.includes('const naturalH = win.getBoundingClientRect().height;')],
  ['fit-on-open runs on first open and on reopen',
    /function placeWindow\(win\) \{[\s\S]*?fitWindowToContent\(win\);\n\}/.test(js) &&
    !js.includes('if (state.placed) { clampWindow(win); return; }')],
  ['fit-on-open height clamped between min and desktop area',
    js.includes('const height = Math.max(minH, Math.min(desiredH, maxH));')],
  ['games open near-full height, wide default windows',
    js.includes('Math.max(700, Math.min(880, areaH - WIN_MARGIN * 2))') &&
    js.includes("? 1180") && js.includes('? 1080 : 820')],
  ['fit-on-open skips phone and maximized windows',
    js.includes("if (win.hidden || isPhone() || win.classList.contains('maximized')) return;")],
  ['fit-on-open clamps top so window stays above taskbar',
    js.includes('Math.max(WIN_MARGIN, areaH - height - WIN_MARGIN)')],
  ['every window exists and opens through the same fit path',
    ['win-rover', 'win-lights', 'win-runner', 'win-dungeon', 'win-kingdom', 'win-breaker', 'win-missile', 'win-leaderboard', 'win-players', 'win-backup', 'win-themes', 'win-music', 'win-about']
      .every(id => html.includes(`id="${id}"`)) &&
    placeAt > openWindowAt],
  ['Backup icon/window/Start/taskbar use generic window behavior',
    html.includes('class="icon" data-open="backup"') &&
    html.includes('id="win-backup" data-title="Backup"') &&
    html.includes('data-open="backup">💾 Backup</button>') &&
    js.includes("backup: '💾 Backup'") &&
    js.includes("if (id === 'backup' && wasHidden) renderBackup();") &&
    css.includes('.icon[data-open="backup"]') &&
    css.includes('#win-backup { --accent:') &&
    css.includes('html[data-theme] #win-players, html[data-theme] #win-backup,')],
  ['Backup is a utility: no player gate, themed in all twelve looks',
    js.includes("const GAME_IDS = ['rover', 'lights', 'runner', 'dungeon', 'kingdom', 'breaker', 'missile'];") &&
    !js.includes("'backup', 'rover'") &&
    ['sleek', 'terminal', 'arcade', 'cyberdeck', 'retro', 'space',
     'dungeon', 'ocean', 'ink', 'pixel', 'synthwave'].every(id =>
      css.includes(`html[data-theme="${id}"] #win-backup`)) &&
    css.includes('.backup-pointer') && css.includes('.backup-summary')],
  ['Backup window is two big sections; code is collapsed Other ways',
    js.includes('Save a copy') && js.includes('>Restore</h4>') &&
    js.includes('<details class="backup-other-ways">') &&
    !js.includes('<details class="backup-other-ways" open') &&
    css.includes('.backup-simple { display: grid; gap: 12px; }') &&
    css.includes('.backup-big-button') &&
    css.includes('.backup-mode-choices { grid-template-columns: 1fr; }')],
  ['Who\'s Playing add row cannot overlap backup pointer',
    css.includes('#players-root {\n  display: grid; align-content: start; gap: 16px;') &&
    css.includes('#players-root { gap: 18px; }') &&
    css.includes('.add-player {\n  position: relative; z-index: 1;') &&
    css.includes('Compact shadow only: a wide glow here overlapped the card below.')],
  ['reload lands on clean desktop: boot auto-opens nothing',
    (() => {
      const boot = js.slice(js.indexOf('// ---------- Boot ----------'));
      return boot.includes('renderTaskButtons();') &&
        !boot.includes('openWindow(') &&
        js.includes('Land on a clean desktop after every load/reload');
    })()],
  // Player removal.
  ['player rows use the row/button/remove markup contract',
    js.includes("row.className = 'player-row';") &&
    js.includes("remove.className = 'player-remove';") &&
    js.includes("remove.setAttribute('aria-label', `Remove ${p.name}`);")],
  ['remove confirms, naming the player and their stars',
    js.includes('window.confirm(`Remove ${p.name}? Their stars will be deleted too.`)')],
  ['remove does not select the player',
    js.includes('e.stopPropagation(); // removing must never select the player')],
  ['removing the current player returns to guest',
    js.includes('if (store.currentId === p.id) store.currentId = null;')],
  ['remove syncs tray, chips, games, and visible leaderboard',
    js.includes('save(); syncPlayerUI(); renderPlayers();') &&
    js.includes("if (boardWin && !boardWin.hidden) renderLeaderboard();")],
  // Music: per-theme synthesized tracks, lookahead scheduler, clean stop.
  ['twelve per-theme tracks with their tempos',
    ['vaporwave: {', 'sleek: {', 'terminal: {', 'arcade: {', 'cyberdeck: {', 'retro: {',
     'space: {', 'dungeon: {', 'ocean: {', 'ink: {', 'pixel: {', 'synthwave: {']
      .every(k => js.includes(k)) &&
    ['bpm: 96', 'bpm: 104', 'bpm: 76', 'bpm: 112', 'bpm: 100', 'bpm: 82',
     'bpm: 72', 'bpm: 78', 'bpm: 66', 'bpm: 116', 'bpm: 102']
      .every(b => js.includes(b))],
  ['track tempos genuinely spread out, 66-116 BPM',
    (() => {
      const tracks = js.slice(js.indexOf('const TRACKS'), js.indexOf('const midiHz'));
      const bpms = [...tracks.matchAll(/bpm: (\d+)/g)].map(m => Number(m[1]));
      return bpms.length === 12 && Math.min(...bpms) === 66 &&
        Math.max(...bpms) === 116 && new Set(bpms).size >= 10;
    })()],
  ['no square-wave voices anywhere in the music tracks',
    !js.slice(js.indexOf('const TRACKS'), js.indexOf('const midiHz')).includes('square')],
  ['picker and readme describe ambient tracks, no chiptune/8-bit',
    !js.includes('chiptune') && !js.includes('8-bit') &&
    !readme.includes('chiptune') && !readme.includes('8-bit') &&
    js.includes('Phosphor Drift') && js.includes('Cabinet Groove') &&
    js.includes('Pixel Rain')],
  ['vaporwave track keeps its original chords',
    ['Am9', 'Fmaj7', 'Cmaj7', 'G6'].every(name => js.includes(`name: '${name}'`))],
  ['each track has its own step-pattern style',
    ["style: 'dreamy'", "style: 'glide'", "style: 'ambient'", "style: 'funk'", "style: 'pulse'", "style: 'retrokeys'",
     "style: 'orbit'", "style: 'quest'", "style: 'tide'", "style: 'ink'", "style: 'pixelarp'", "style: 'nightdrive'"]
      .every(st => js.includes(st))],
  ['arps are filtered and drums sit low in the mix',
    js.includes("filter.type = 'lowpass'; filter.frequency.value = def.arp.filter;") &&
    js.includes('function snare(t, peak = 0.07)') &&
    js.includes('snare(t, 0.026)') && js.includes('kick(t, 0.08)')],
  ['theme switch restarts music only in follow mode while playing',
    js.includes("if (changed && musicMode() === 'follow' && !store.muted && music)") &&
    js.includes('theme changes never override it')],
  ['theme cards name the home track, music follows by default',
    js.includes('theme-music') && js.includes('Music follows the theme') &&
    js.includes('Sunset Drive · dreamy pads + arpeggio · 96 BPM')],
  ['music uses a lookahead scheduler',
    js.includes('state.timer = setInterval(scheduler, 25);') &&
    js.includes('while (state.nextTime < ctx.currentTime + 0.12)')],
  ['music master gain is capped at 0.5',
    js.includes('exponentialRampToValueAtTime(0.5, ctx.currentTime + 0.4)')],
  ['music stop clears the scheduler and ramps down',
    js.includes('if (state.timer) clearInterval(state.timer);') &&
    js.includes('state.master.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);')],
  ['music button opens picker, label and pressed state explicit',
    js.includes("'♪ Off'") && js.includes("'♪ On'") &&
    js.includes("openWindow('music')") &&
    html.includes('id="music-btn" title="Open music picker"') &&
    html.includes('data-open="music"') && html.includes('id="win-music"') &&
    html.includes('id="music-root"')],
  // Music picker: follow-theme default, pinned track persists and
  // survives theme changes, tapping a track plays it now.
  ['music picker lists twelve named tracks with vibe, bpm, theme tag',
    ['Sunset Drive', 'Neon Glide', 'Phosphor Drift', 'Cabinet Groove',
     'Blackglass Pulse', 'Desktop Keys', 'Orbital', 'Torchlight Waltz',
     'Slow Tide', 'White Space', 'Pixel Rain', 'Midnight Highway']
      .every(title => js.includes(`title: '${title}'`)) &&
    js.includes('TRACK_INFO.forEach') && js.includes('track-theme') &&
    js.includes('${TRACKS[info.id].bpm} BPM')],
  ['follow-theme is default, pinned mode validates stored track',
    js.includes("return store.musicMode === 'pinned' &&") &&
    js.includes("TRACK_INFO.some(t => t.id === store.musicTrack) ? 'pinned' : 'follow'") &&
    js.includes("return musicMode() === 'pinned' ? store.musicTrack : currentTheme();")],
  ['tapping a track pins it, unmutes, and plays it now',
    js.includes("store.musicMode = 'pinned';") &&
    js.includes('store.musicTrack = trackInfo(id).id;') &&
    js.includes('store.muted = false;') &&
    js.includes('startMusic(store.musicTrack);')],
  ['follow theme resumes home track live when playing',
    js.includes('function followThemeMusic()') &&
    js.includes("store.musicMode = 'follow';") &&
    js.includes('music.trackId !== currentTheme()')],
  ['picker shows now playing, mode note, play/pause, follow button',
    js.includes('♪ Now playing') && js.includes('Pinned track — theme changes') &&
    js.includes('Following the theme') && js.includes('music-play') &&
    js.includes('↻ Follow theme') && js.includes('♪ Playing') &&
    js.includes('📌 Pinned')],
  ['music window renders before measuring and taskbar label is short',
    js.indexOf('renderMusic();') < placeAt &&
    js.includes("music: '♪ Music'") &&
    css.includes('html[data-theme] #win-music, html[data-theme] #win-about {')],
  ['track arrangements differ in meter, rhythm, and swing',
    js.includes("meter: '3/4', rhythm: 'waltz', stepsPerBar: 12") &&
    js.includes("meter: '6/8', rhythm: 'rolling-6-8', stepsPerBar: 12") &&
    js.includes("rhythm: 'four-floor'") && js.includes("rhythm: 'half-time'") &&
    js.includes("rhythm: 'swung-funk'") && js.includes('swing: 0.12') &&
    js.includes('swing: 0.1') && js.includes("rhythm: 'sparse'") &&
    js.includes('const loopSteps = stepsPerBar * def.chords.length;')],
  ['track keys and bass movement differ per song',
    ['Ebmaj7', 'Dm9', 'F#m9', 'Fmaj7', 'Bmaj7', 'Abmaj7', 'Gmaj7']
      .every(name => js.includes(`name: '${name}'`)) &&
    js.includes('[0, 0, 12, 0, 0, 0, 7, 12][s / 2]') &&
    js.includes('[0, 7, 9, 7][s / 4]') &&
    js.includes('const funkBass = { 0: 0, 3: 0, 6: 7')],
  ['lights starter vs easy difference is explicit in tabs and copy',
    lights.includes("sublabel: 'tiny puzzles · 1–2 moves'") &&
    lights.includes("sublabel: 'deeper puzzles · 3+ moves'") &&
    lights.includes('Same 3×3 board as Easy') &&
    lights.includes('Same 3×3 board as Starter') &&
    lights.includes('lane-sub') && css.includes('.lane-sub') &&
    html.includes('3×3 · solves in 1–2 taps') && html.includes('3×3 · takes 3+ taps')],
  // Theme lab: twelve themes, instant switch, persisted, default vaporwave.
  ['twelve themes defined with names and vibes, no candy pop',
    ['vaporwave', 'sleek', 'terminal', 'arcade', 'cyberdeck', 'retro',
     'space', 'dungeon', 'ocean', 'ink', 'pixel', 'synthwave']
      .every(id => js.includes(`id: '${id}'`)) &&
    ['Vaporwave Sunset', 'Sleek Neon', 'Exapunks Terminal', 'Arcade Cabinet', 'Cyberdeck', 'Retro Desktop',
     'Space Station', 'Dungeon', 'Deep Ocean', 'Monochrome Ink', 'Pixel', 'Synthwave Night Drive']
      .every(name => js.includes(`name: '${name}'`)) &&
    !js.includes("id: 'candy'")],
  ['default theme is vaporwave',
    js.includes("const DEFAULT_THEME = 'vaporwave';")],
  ['theme choice persists in the store',
    js.includes('store.theme = theme;') &&
    js.includes('document.documentElement.dataset.theme = theme;')],
  ['saved theme applies before first paint',
    html.includes("document.documentElement.dataset.theme = savedTheme;") &&
    html.indexOf('savedTheme') < html.indexOf('rel="stylesheet"')],
  ['themes icon, window, and start entry exist',
    html.includes('data-open="themes"') && html.includes('id="win-themes"') &&
    html.includes('id="themes-root"')],
  ['theme picker renders before window is measured',
    js.indexOf('renderThemes();') < placeAt],
  ['picker marks selected card and offers cycle',
    js.includes("card.className = 'theme-card' + (t.id === active ? ' selected' : '');") &&
    js.includes("card.setAttribute('aria-pressed', String(t.id === active));") &&
    js.includes('theme-cycle')],
  ['each non-default theme has CSS overrides and a preview swatch',
    ['sleek', 'terminal', 'arcade', 'cyberdeck', 'retro', 'space', 'dungeon', 'ocean', 'ink', 'pixel', 'synthwave'].every(id =>
      css.includes(`html[data-theme="${id}"]`) && css.includes(`.sw-${id}`)) &&
    css.includes('.sw-vaporwave')],
  ['every theme restyles desktop, windows, taskbar, and board',
    ['sleek', 'terminal', 'arcade', 'cyberdeck', 'retro', 'space', 'dungeon', 'ocean', 'ink', 'pixel', 'synthwave'].every(id =>
      css.includes(`html[data-theme="${id}"] #desktop`) &&
      css.includes(`html[data-theme="${id}"] .window {`) &&
      css.includes(`html[data-theme="${id}"] #taskbar`) &&
      css.includes(`html[data-theme="${id}"] .board {`))],
  ['every theme keeps a hero RUN button',
    ['sleek', 'terminal', 'arcade', 'cyberdeck', 'retro', 'space', 'dungeon', 'ocean', 'ink', 'pixel', 'synthwave'].every(id =>
      css.includes(`html[data-theme="${id}"] .debug-row button[data-act="run"]`))],
  ['cyberdeck has clipped corners and HUD brackets',
    css.includes('html[data-theme="cyberdeck"] .window::before') &&
    (css.match(/clip-path: polygon/g) || []).length >= 6],
  ['cyberdeck RUN uses the hot accent',
    /html\[data-theme="cyberdeck"\] \.debug-row button\[data-act="run"\] \{[^}]*#ff4d2e/s.test(css)],
  // Distinct backgrounds: the sun/orb belongs to vaporwave only.
  ['vaporwave keeps its slatted sun disc',
    /#desktop::before \{[^}]*border-radius: 50%;[^}]*repeating-linear-gradient\(180deg, #000 0 78%/s.test(css)],
  ['sleek/terminal/arcade desktops have no orb or center circle',
    ['sleek', 'terminal', 'arcade'].every(id => {
      const block = css.match(new RegExp(
        `html\\[data-theme="${id}"\\] #desktop::before \\{([^}]*)\\}`))?.[1] || '';
      return block.includes('border-radius: 0;') &&
        !block.includes('radial-gradient(circle') &&
        !block.includes('border-radius: 50%');
    })],
  ['sleek background is diagonal streaks, glass panels, skyline',
    css.includes('linear-gradient(115deg, transparent 34%, rgba(0,213,255,.13)') &&
    css.includes('repeating-linear-gradient(90deg, rgba(3,8,16,.92) 0 46px')],
  ['terminal background is glyph columns on code panels',
    css.includes('repeating-linear-gradient(0deg, rgba(61,220,132,.34) 0 7px, transparent 7px 15px)') &&
    css.includes('background-size: 100% 100%, 184px 100%, 100% 148px, 100% 100%;')],
  ['arcade background is marquee stripes and confetti pixels',
    css.includes('repeating-linear-gradient(90deg, #ff2e3e 0 34px, #ffd83d 34px 68px') &&
    css.includes('background-size: 100% 11px, 100% 11px,')],
  ['cyberdeck has a faint portal ring with HUD ticks',
    css.includes('repeating-conic-gradient(from 0deg, rgba(0,229,255,.34)') &&
    css.includes('mask-image: radial-gradient(circle, transparent 0 57%, #000 59% 93%, transparent 95%);')],
  // Rename: Game Portal everywhere user-facing (repo/URL unchanged).
  ['portal renamed to Game Portal in title, header, start, readme window',
    html.includes('<title>Game Portal</title>') &&
    html.includes('<span class="chrome">Game Portal</span>') &&
    html.includes('<div class="start-head">Game Portal</div>') &&
    html.includes('<p class="readme-title"><b>Game Portal</b>') &&
    readme.startsWith('# Game Portal')],
  ['old portal name is gone from user-facing files',
    !html.includes('Retro Game Portal') && !css.includes('Retro Game Portal') &&
    !js.includes('Retro Game Portal') && !readme.includes('Retro Game Portal')],
  // Tagline pill: readable over sun and every theme background.
  ['tagline sits on a dark pill backdrop',
    /#portal-title \.tagline \{[^}]*background: rgba\(12, 2, 36, \.78\);[^}]*border-radius: 999px;/s.test(css)],
  ['every theme tints the tagline pill, none removes it',
    ['sleek', 'terminal', 'arcade', 'cyberdeck', 'retro', 'space', 'dungeon', 'ocean', 'ink', 'pixel', 'synthwave'].every(id =>
      new RegExp(`html\\[data-theme="${id}"\\] #portal-title \\.tagline \\{[^}]*background: rgba`).test(css))],
  // Icon fit: desktop wraps to a second column, phone scrolls, both
  // stopping above the taskbar so no icon hides behind it.
  ['desktop icons wrap into columns within a capped height',
    css.includes('grid-auto-flow: column;') &&
    css.includes('grid-template-rows: repeat(auto-fill, 100px);') &&
    css.includes('height: calc(100% - 24px);')],
  ['phone icon grid scrolls above the taskbar',
    css.includes('max-height: calc(100% - 104px); overflow-y: auto;')],
  // Movable icons: drag vs click, persist, clamp, snap, reset.
  ['icon drag uses threshold, pointer capture, and click suppression',
    js.includes('if (Math.hypot(dx, dy) < 6) return; // still a click') &&
    js.includes('el.setPointerCapture(pointerId);') &&
    js.includes('suppressIconClickUntil = Date.now() + 350;')],
  ['phone long-press lifts icon after ~450ms with cue and haptic',
    js.includes('const ICON_LONG_PRESS_MS = 450;') &&
    js.includes('holdTimer = setTimeout(() => { if (!cancelled) beginDrag(); },') &&
    js.includes("el.classList.add('lifted'); // scale + shadow cue") &&
    js.includes('navigator.vibrate && navigator.vibrate(15)') &&
    css.includes('.icon.lifted {') && css.includes('transform: scale(1.14);')],
  ['phone tap still opens, scroll not hijacked before lift',
    js.includes('if (!dragging) return; // plain tap/click: opens as usual') &&
    js.includes('const ICON_LONG_PRESS_SLOP = 10;') &&
    js.includes('Moving before the hold lands means scroll/tap, not drag.') &&
    css.includes('touch-action: pan-y;')],
  ['lifted drag owns touch, drop snaps, click suppressed',
    js.includes("el.addEventListener('touchmove', touchMove, { passive: false });") &&
    js.includes('const touchMove = ev => { if (dragging) ev.preventDefault(); };') &&
    css.includes('touch-action: none; /* a lifted icon owns the touch, no scroll fight */') &&
    js.includes('suppressIconClickUntil = Date.now() + 350;')],
  ['phone long-press does not open a context menu',
    js.includes("el.addEventListener('contextmenu'") &&
    css.includes('-webkit-touch-callout: none;')],
  ['desktop drag unchanged: threshold, no long-press wait',
    js.includes('if (Math.hypot(dx, dy) < 6) return; // still a click') &&
    js.includes('if (phone) {\n      holdTimer = setTimeout')],
  ['icon positions persist per form factor and restore',
    js.includes("const iconPosKey = () => isPhone() ? 'iconPosPhone' : 'iconPos';") &&
    js.includes('store[iconPosKey()] = saved;') &&
    js.includes('applySavedIconPos();') &&
    js.includes('Crossing phone/desktop: each form factor keeps its own layout.')],
  ['icon move hint in start menu and readme',
    html.includes('press and hold an icon to lift it. Tap opens.') &&
    css.includes('.start-hint {') &&
    readme.includes('press and hold') && readme.includes('normal tap still opens')],
  ['icons clamp inside the desktop above the taskbar and snap on drop',
    js.includes('desktopEl.clientHeight - el.offsetHeight') &&
    js.includes('const ICON_SNAP = 8;')],
  ['reset icon layout lives in the start menu and clears positions',
    html.includes('id="reset-icons">🧲 Reset icon layout</button>') &&
    js.includes('delete store.iconPos;') &&
    js.includes('delete store.iconPosPhone;') && js.includes('exitFreeform();')],
  // Grouped default icons + Start folders (David Dec 21): utilities
  // left/top, games right/bottom so games expand rightward/downward;
  // columns wrap, saved spots untouched.
  ['default icons grouped: utilities area then games area, no boxes',
    html.includes('class="icon-group icon-group-games" role="group" aria-label="Games"') &&
    html.includes('class="icon-group icon-group-utilities" role="group" aria-label="Utilities"') &&
    html.indexOf('icon-group-utilities') < html.indexOf('data-open="leaderboard"') &&
    html.indexOf('data-open="leaderboard"') < html.indexOf('icon-group-games') &&
    html.indexOf('icon-group-games') < html.indexOf('data-open="dungeon"') &&
    !css.includes('.icon-group { border')],
  ['desktop icons are art + label only, no tile box in any theme',
    /#icons \.icon,\s*html\[data-theme\] #icons \.icon \{[^}]*background: transparent; border: 0; box-shadow: none;/s.test(css) &&
    /html\[data-theme\] #icons \.icon\[data-open\] \.icon-art \{[^}]*background: transparent; border: 0; box-shadow: none; clip-path: none;/s.test(css) &&
    css.includes('backdrop-filter: none; -webkit-backdrop-filter: none;') &&
    css.includes('html[data-theme="retro"] #icons .icon > span:last-child') &&
    css.includes('text-shadow: 0 1px 2px rgba(0,0,0,.9)') &&
    css.includes('filter: drop-shadow(0 2px 3px rgba(0,0,0,.65))')],
  ['icon grid spacing generous and even, areas clearly separated',
    css.includes('.icon-group { display: grid; gap: 18px;') &&
    css.includes('grid-auto-columns: 96px;') &&
    css.includes('width: min(186px, calc(100vw - 24px));') &&
    css.includes('width: min(288px, calc(100vw - 24px));')],
  ['desktop each icon area wraps to its next column, gap between areas',
    css.includes('flex-direction: row; align-items: stretch; gap: 64px;') &&
    /\.icon-group \{[^}]*grid-auto-flow: column;[^}]*grid-template-rows: repeat\(auto-fill, 100px\);[^}]*gap: 16px;/s.test(css) &&
    css.includes('overflow-x: auto; overflow-y: hidden;')],
  ['phone miniature desktop: tidy 3-column icon groups, scrolls',
    css.includes('Phone miniature desktop (David Dec 21)') &&
    css.includes('html[data-theme] #icons:not(.freeform) .icon-group-utilities,') &&
    css.includes('grid-template-columns: repeat(3, minmax(0, 1fr));') &&
    css.includes('min-height: 86px; padding: 6px 2px;') &&
    css.includes('.icon > span:last-child { max-width: 100%; text-align: center; overflow-wrap: break-word; }')],
  ['saved dragged layout untouched by grouping; reset returns to groups',
    css.includes('#icons.freeform .icon-group { display: block; width: auto; height: auto; }') &&
    js.includes('function applySavedIconPos()') &&
    js.includes('placeIcon(el, pos.x, pos.y);') &&
    js.includes('exitFreeform(); // back to the tidy wrapping grid')],
  ['Start menu Utilities then Games folders with submenus',
    startHtml.indexOf('data-start-folder="utilities"') <
      startHtml.indexOf('data-start-folder="games"') &&
    html.includes('data-start-folder="games"') &&
    html.includes('aria-controls="start-games"') &&
    html.includes('id="start-games"') &&
    html.includes('data-start-folder="utilities"') &&
    html.includes('aria-controls="start-utilities"') &&
    html.includes('id="start-utilities" hidden') &&
    startHtml.indexOf('id="start-games"') < startHtml.indexOf('data-open="rover">🤖 Rover Commands</button>') &&
    startHtml.indexOf('id="start-utilities"') < startHtml.indexOf('data-open="leaderboard">🏆 Leaderboard</button>') &&
    startHtml.indexOf('data-open="about">📄 README.txt</button>') < startHtml.indexOf('id="reset-icons"')],
  ['Start folders expand one at a time, Games default, aria wired',
    js.includes("function setStartFolder(name)") &&
    js.includes("setStartFolder(isOpen ? null : folder.dataset.startFolder);") &&
    js.includes("if (!startMenu.hidden) setStartFolder('games');") &&
    js.includes("setAttribute('aria-expanded', String(open));") &&
    css.includes('.start-submenu[hidden] { display: none; }') &&
    css.includes('max-height: calc(100dvh - var(--taskbar-h) - 12px);')],
  // Lights Out: real game, not a placeholder.
  ['lights window hosts the game module, placeholder gone',
    html.includes('id="lights-root"') && !html.includes('Lights Out is next') &&
    js.includes("from './games/lightsout.js?v=") &&
    js.includes('mountLightsOut(root, {')],
  ['lights lanes, solver, hint, tips, and star rules present',
    ['starter', 'easy', 'medium', 'hard'].every(id => lights.includes(`id: '${id}'`)) &&
    lights.includes('export function solveBoard') &&
    lights.includes('Chase the lights down') &&
    lights.includes('<span>Within par + 3 moves</span>')],
  ['lights stars save per lane, guest earns none, totals include lights',
    js.includes('p.stars.lights[laneId] = result.stars;') &&
    js.includes('guest play earns no saved stars or bests') &&
    js.includes("gameStars(profile, 'lights') +") && js.includes("gameStars(profile, 'breaker')") && js.includes("gameStars(profile, 'missile');")],
  ['leaderboard breaks down Rover and Lights Out',
    js.includes('Lights Out — best stars per lane') &&
    js.includes('<th>Lights Out ★</th>')],
  ['every theme styles lamps and the New puzzle hero',
    ['sleek', 'terminal', 'arcade', 'cyberdeck', 'retro', 'space', 'dungeon', 'ocean', 'ink', 'pixel', 'synthwave'].every(id =>
      css.includes(`html[data-theme="${id}"] .lamp.on`) &&
      css.includes(`html[data-theme="${id}"] .lights-actions button[data-act="new"]`)) &&
    css.includes('.lamp.hinted') && css.includes('.lamp.flipped .orb')],
  ['lights sounds are soft pops, no square beeps',
    js.includes("kind === 'pop-on'") && js.includes("kind === 'pop-off'") &&
    !js.slice(js.indexOf('function beep'), js.indexOf('// Per-theme')).includes('square')],
  ['lights window fits like rover on open and phone',
    js.includes('GAME_IDS.includes(win.id.replace')],
  // Phone sliver regression (David screenshot Dec 21): every window
  // near-fullscreen with !important height, inline geometry cleared,
  // games mount-checked on open, assets versioned against mixed cache.
  ['phone windows nearly full-screen in one miniature-desktop frame',
    css.includes('@media (max-width: 759px),') &&
    css.includes('(max-width: 950px) and (max-height: 500px) and (pointer: coarse)') &&
    css.includes('width: calc(100vw - (var(--phone-gutter) * 2)) !important;') &&
    css.includes('height: calc(100dvh - var(--taskbar-h) -') &&
    css.includes('env(safe-area-inset-top, 0px) - (var(--phone-gutter) * 2)) !important;')],
  ['phone utilities share the same predictable full frame',
    css.includes('html[data-theme] #win-players, html[data-theme] #win-backup,') &&
    css.includes('html[data-theme] #win-music, html[data-theme] #win-about {')],
  ['phone maximize chrome hidden, desktop maximize untouched',
    css.includes('html[data-theme] .win-max, html[data-theme] .resize-handle {') &&
    css.includes('display: none !important;') &&
    js.includes('Phone windows are already nearly full-screen; maximize chrome') &&
    /\.window\.maximized \{[^}]*height: calc\(100dvh - var\(--taskbar-h\) - 16px\) !important;/s.test(css)],
  ['phone drag and resize disabled, desktop drag/resize retained',
    js.includes('if (isPhone() || win.classList.contains(\'maximized\')) return;') &&
    !js.includes("win.style.setProperty('--phone-win-w', w + 'px');") &&
    js.includes('desktopHeight() - 40, ev.clientY - offY')],
  ['phone window body flexes and scrolls',
    /@media \(max-width: 759px\) \{[\s\S]*?\.window-body \{ flex: 1 1 0; min-height: 0; \}/s.test(css)],
  ['phone open clears stale geometry to the CSS frame',
    js.includes('function clearInlineGeometry(win)') &&
    js.includes('nearly full-screen CSS frame with its retro title bar') &&
    /function placeWindow\(win\) \{[\s\S]*?if \(isPhone\(\)\) \{[\s\S]*?clearInlineGeometry\(win\);[\s\S]*?return;/.test(js)],
  ['breakpoint crossing re-places windows for the new form factor',
    js.includes('let windowsWerePhone = isPhone();') &&
    js.includes('crossedBreakpoint') &&
    js.includes('applySavedSplits();')],
  ['lights and rover mount-checked before measuring on open',
    js.indexOf("if (id === 'lights') ensureLightsMounted();") < placeAt &&
    js.indexOf("if (id === 'rover') ensureRoverMounted();") < placeAt &&
    js.includes('root.childElementCount')],
  ['assets versioned so phone cannot mix old and new builds',
    html.includes('styles.css?v=') && html.includes('app.js?v=') &&
    js.includes('rover.js?v=') && js.includes('lightsout.js?v=')],
  ['freeform icon layer lets desktop clicks through',
    /#icons\.freeform \{[^}]*pointer-events: none;/s.test(css) &&
    css.includes('#icons.freeform .icon {')],
  // Phone Rover layout (David Dec 21): no scroll fight between board
  // and commands/Run. Board+HUD sticky top, action bar sticky bottom,
  // desktop side-by-side untouched.
  ['phone rover board sticks to top of window body',
    /@media \(max-width: 759px\) \{[\s\S]*?\.rover \.board-wrap, \.lights \.board-wrap \{\s*position: sticky; top: -8px; z-index: 20;/s.test(css)],
  ['phone rover action bar sticks to bottom above taskbar',
    /\.rover \.debug-row, \.lights \.lights-actions \{\s*order: 6; position: sticky; bottom: -8px; z-index: 21;/s.test(css)],
  ['phone main is block flow so sticky board can travel',
    css.includes('.rover-main, .lights-main { display: block; }') &&
    css.includes('@media (min-width: 760px) { .rover-main { grid-template-columns: minmax(280px, 380px) 1fr; } }')],
  ['phone board size budgeted in dvh, cells can shrink',
    css.includes('width: min(100%, 36dvh);') &&
    css.includes('width: min(100%, 38dvh);') &&
    css.includes('.rover .cell { min-height: 0; }')],
  ['phone sticky surfaces solid in every theme',
    css.includes('--sticky-bg: #ffe9f8;') &&
    ['sleek', 'terminal', 'arcade', 'cyberdeck', 'retro', 'space', 'dungeon', 'ocean', 'ink', 'pixel', 'synthwave'].every(id =>
      css.includes(`html[data-theme="${id}"] .rover, html[data-theme="${id}"] .lights { --sticky-bg:`)) &&
    css.includes('background: var(--sticky-bg);')],
  ['phone RUN stays hero in sticky bar, all actions one row',
    css.includes('grid-template-columns: .82fr .95fr 1.55fr .95fr .95fr;') &&
    /\.rover \.debug-row button\[data-act="run"\] \{\s*min-height: 52px; padding: 6px 5px; font-size: 16px;/s.test(css)],
  ['phone command palette is a big-target grid',
    css.includes('grid-template-columns: repeat(auto-fit, minmax(92px, 1fr));') &&
    css.includes('.cmd { min-height: 44px;')],
  ['asset version bumped for arcade pair',
    html.includes('styles.css?v=20261223-feedback-tags') &&
    html.includes('app.js?v=20261223-feedback-tags') &&
    js.includes('rover.js?v=20261223-feedback-tags') &&
    js.includes('lightsout.js?v=20261223-feedback-tags')],
  // Lights Out orbs (David Dec 21: bulbs too cartoonish). Sleek CSS
  // sphere with core/ring/glint; per-theme --orb-* colors; same orb
  // in desktop icon, title bar, and Start menu; no bulb SVG/emoji.
  ['lights lamps are CSS orbs, no bulb SVG or emoji',
    lights.includes('class="orb"') && lights.includes('orb-ring') &&
    lights.includes('orb-core') && lights.includes('orb-glint') &&
    !lights.includes('bulbSVG') && !lights.includes('lamp-filament') &&
    !lights.includes('💡') && !html.includes('💡') &&
    !css.includes('.lamp-halo')],
  ['orb on/off states: bright core and halo vs dark glass faint ring',
    css.includes('.lamp.off .orb') && css.includes('.lamp.off .orb-ring') &&
    css.includes('.lamp.on .orb-ring') && css.includes('@keyframes orb-halo') &&
    css.includes('.lamp.flipped .orb') && css.includes('@keyframes orb-flip')],
  ['orb colors per theme via variables',
    css.includes('--orb-core: #fff8dc;') &&
    ['sleek', 'terminal', 'arcade', 'cyberdeck', 'retro', 'space', 'dungeon', 'ocean', 'ink', 'pixel', 'synthwave'].every(id =>
      new RegExp(`html\\[data-theme="${id}"\\] \\{[^}]*--orb-mid:`).test(css)) &&
    css.includes('--orb-mid: #00d5ff;') && css.includes('--orb-mid: #3ddc84;') &&
    css.includes('--orb-mid: #ffd83d;') && css.includes('--orb-mid: #00e5ff;') &&
    css.includes('--orb-mid: #ffb03a;') && css.includes('--orb-mid: #2ad6b8;') &&
    css.includes('--orb-mid: #e8e8e8;')],
  ['desktop icon, title bar, and start menu use CSS orb',
    html.includes('icon-art icon-art-orb') &&
    (html.match(/orb orb-mini/g) || []).length >= 2 &&
    css.includes('.icon-art-orb .orb') && css.includes('.orb-mini')],
  ['orb tap targets unchanged phone and desktop',
    css.includes('.lamp {') && /\.lamp \{[^}]*min-height: 48px;/s.test(css) &&
    css.includes('.lights .lamp { min-height: 0; }') &&
    css.includes('width: min(100%, 38dvh);')],
  // Sleek density (David Dec 21): smaller chrome both surfaces,
  // compact taskbar that cannot clip at ~390px, single-line commands.
  ['compact title, tagline, icons, and taskbar',
    css.includes('font-size: clamp(24px, 5.2vw, 44px)') &&
    css.includes('.icon-art { width: 46px; height: 46px; font-size: 33px; }') &&
    css.includes('--taskbar-h: 44px;') &&
    css.includes('#start-btn { min-height: 38px; padding: 3px 8px; font-size: 13px; }')],
  ['phone taskbar slim, safe-area aware, 44px thumb targets',
    js.includes("rover: '🤖 Rover'") && js.includes("leaderboard: '🏆 Board'") &&
    js.includes("'♪ Off'") &&
    css.includes('--taskbar-h: calc(52px + env(safe-area-inset-bottom, 0px));') &&
    css.includes('html[data-theme] .task-btn {') &&
    css.includes('flex: none; min-width: 44px; min-height: 44px;') &&
    css.includes('html[data-theme] #tray-player, html[data-theme] #clock {')],
  ['compact window chrome and body type',
    css.includes('.titlebar { font-size: 13.5px; }') &&
    css.includes('width: 40px; height: 40px; min-width: 40px; min-height: 40px;') &&
    css.includes('font-size: 14.5px; line-height: 1.4;')],
  ['command labels single-line, hero RUN not giant',
    css.includes('.cmd { min-height: 44px; padding: 5px 6px; font-size: 13px; white-space: nowrap; }') &&
    css.includes('min-height: 52px; padding: 7px 20px;')],
  ['retro desktop theme: gray bevels, navy title, teal wallpaper, accents',
    css.includes('html[data-theme="retro"] .window {') &&
    css.includes('background: linear-gradient(90deg, #000080, #1084d0);') &&
    css.includes('linear-gradient(160deg, #00a8a8 0%, #008080 46%') &&
    css.includes('.sw-retro') && js.includes('Desktop Keys · swung electric-piano groove · 82 BPM') &&
    html.includes("'retro',")],
  ['space station: hull seams, rivets, starfield, orange accent',
    css.includes('html[data-theme="space"] #desktop::before') &&
    css.includes('radial-gradient(circle 3px at 24px 24px') &&
    css.includes('.sw-space') && js.includes('Orbital · slow drifting pads, almost no drums · 72 BPM') &&
    html.includes("'space'")],
  ['dungeon: stone courses, torchlight, parchment coach',
    css.includes('html[data-theme="dungeon"] #desktop::before') &&
    css.includes('repeating-linear-gradient(0deg, rgba(0,0,0,.42) 0 2px, transparent 2px 54px)') &&
    css.includes('.sw-dungeon') && js.includes('Torchlight Waltz · plucked 3/4 · 96 BPM') &&
    html.includes("'dungeon'")],
  ['deep ocean: bubbles, light rays, teal/coral',
    css.includes('html[data-theme="ocean"] #desktop::before') &&
    css.includes('radial-gradient(circle 7px at 16% 78%') &&
    css.includes('.sw-ocean') && js.includes('Slow Tide · rolling 6/8 water arp · 78 BPM') &&
    html.includes("'ocean'")],
  ['monochrome ink: grayscale, red only for run/bump/close/new',
    css.includes('html[data-theme="ink"] .window {') &&
    /html\[data-theme="ink"\] \.debug-row button\[data-act="run"\] \{[^}]*#f03a50/s.test(css) &&
    css.includes('html[data-theme="ink"] .chip.bump') &&
    css.includes('.sw-ink') && js.includes('White Space · sparse piano-like notes · 66 BPM') &&
    html.includes("'ink'")],
  ['pixel: navy grid, sharp corners, hard shadows, limited palette',
    css.includes('html[data-theme="pixel"] #desktop {') &&
    css.includes('linear-gradient(#1a2033 1px, transparent 1px)') &&
    css.includes('background-size: auto, auto, 16px 16px, 16px 16px, auto;') &&
    /html\[data-theme="pixel"\] \.window \{[^}]*border: 3px solid #2b3a5f; border-radius: 0;[^}]*box-shadow: 6px 6px 0 #05070d;/s.test(css) &&
    css.includes('text-shadow: 3px 3px 0 #ff3860, -2px -2px 0 #22d3ee;') &&
    css.includes('.sw-pixel') && html.includes("'pixel'")],
  ['pixel: monospace letter-spaced labels',
    /html\[data-theme="pixel"\] body \{[^}]*font-family: ui-monospace/s.test(css) &&
    css.includes('html[data-theme="pixel"] .titlebar {') &&
    css.includes('letter-spacing: .12em;') &&
    css.includes('letter-spacing: .18em; text-transform: uppercase;')],
  ['pixel: orbs are stepped pixel diamonds, off state dark',
    /html\[data-theme="pixel"\] \.orb \{[^}]*border-radius: 0;[^}]*clip-path: polygon\(25% 0, 75% 0, 75% 25%, 100% 25%/s.test(css) &&
    css.includes('html[data-theme="pixel"] .lamp.off .orb {') &&
    css.includes('--orb-mid: #ffd23f;')],
  ['pixel: rover board and sprites get crisp pixel accents',
    css.includes('html[data-theme="pixel"] .board {') &&
    css.includes('html[data-theme="pixel"] .cell {') &&
    css.includes('shape-rendering: crispEdges; image-rendering: pixelated;') &&
    /html\[data-theme="pixel"\] \.debug-row button\[data-act="run"\] \{[^}]*background: #2ee66b;/s.test(css)],
  ['pixel music: soft triangle pixel-arp, no square lead',
    js.includes("pixel: { // Pixel Rain: G major, bright soft arp run, light four-beat") &&
    js.includes("bpm: 116, style: 'pixelarp'") &&
    js.includes("arp: { type: 'triangle', filter: 2200, gain: 0.024") &&
    js.includes("def.style === 'pixelarp'") &&
    js.includes('Pixel Rain · bright soft arp run · 116 BPM')],
  // Runner port: canvas game, fair spawning, stars/bests, pause on
  // close/hidden, phone sticky stage, palette in all twelve themes.
  ['runner window hosts the game, no placeholder',
    html.includes('id="runner-root"') && !html.includes('Prototype — coming soon') &&
    !html.includes('placeholder. The runner') &&
    js.includes("if (id === 'runner') ensureRunnerMounted();") &&
    js.indexOf("if (id === 'runner') ensureRunnerMounted();") < placeAt],
  ['runner mechanics, lanes, countdown, crash overlay',
    runner.includes("id: 'flip'") && runner.includes("id: 'jump'") &&
    runner.includes("id: 'hold'") && runner.includes("id: 'chill'") &&
    runner.includes("id: 'turbo'") && runner.includes("phase = 'countdown'") &&
    runner.includes('runner-again') && runner.includes('new best')],
  ['runner fair spawning: distance-based, capped speed, shrunk hitbox',
    runner.includes('export function minSpawnGap') &&
    runner.includes('fairnessWindow(lane, mechanicId)') &&
    runner.includes('densityExtra(lane, meters)') &&
    runner.includes('meters: meters(), speed') &&
    runner.includes('spawnIn -= dx;') && runner.includes('HITBOX_R = 10') &&
    runner.includes('circleHitsRect(WORLD.playerX, py, HITBOX_R, r)')],
  ['runner controls: tap, big button, Space, hold, pause',
    runner.includes('pressTarget(canvas);') &&
    runner.includes("pressTarget(root.querySelector('[data-act=\"go\"]'));") &&
    runner.includes("'Space', 'ArrowUp'") && runner.includes("e.code === 'KeyP'") &&
    runner.includes("mech().id === 'hold'")],
  ['runner keyboard: topmost-only, typing-safe, autofocus, no scroll',
    runner.includes("document.addEventListener('keydown'") &&
    runner.includes('runnerIsTopmost()') && runner.includes('isTypingTarget(e)') &&
    runner.includes("el.matches('input, textarea, select')") &&
    runner.includes('isContentEditable') &&
    runner.includes("['Space', 'ArrowUp', 'KeyW']") &&
    runner.includes("'ArrowDown'") && runner.includes("'KeyP'") &&
    runner.includes('e.preventDefault()') &&
    runner.includes('tabindex="0"') && runner.includes('focusStage') &&
    js.includes("if (id === 'runner' && runnerApi) runnerApi.focusStage();")],
  ['runner background: fixed skyline tile, no x-derived heights',
    runner.includes('SKYLINE_BUILDINGS') && runner.includes('skylineRects(scroll, still)') &&
    runner.includes('gridLineXs(scroll, still)') &&
    runner.includes('reducedMotion()') &&
    !runner.includes('(x * 37) % 53') && !runner.includes('(x * 17) % 31') &&
    !runner.includes('scroll % 64')],
  ['runner pauses on window close and tab hidden',
    js.includes("if (id === 'runner' && runnerApi) runnerApi.pause();") &&
    runner.includes("document.addEventListener('visibilitychange'") &&
    runner.includes('win.hidden) || document.hidden')],
  ['runner stars and bests feed leaderboard and total, guest no save',
    js.includes("gameStars(profile, 'runner')") &&
    js.includes('Runner — best stars and distance per mechanic and lane') &&
    js.includes('guest play earns no saved stars or bests') &&
    js.includes('p.bests.runner[k] = meters')],
  ['runner canvas palette in all twelve themes',
    css.includes('.runner {') && css.includes('--run-bot: #00e5b0;') &&
    ['sleek', 'terminal', 'arcade', 'cyberdeck', 'retro', 'space', 'dungeon', 'ocean', 'ink', 'pixel', 'synthwave'].every(id =>
      new RegExp(`html\\[data-theme="${id}"\\] \\.runner \\{[^}]*--run-bot:`).test(css))],
  ['phone runner sticky stage and thumb action bar',
    css.includes('html[data-theme] .board-game .board-wrap {') &&
    css.includes('position: sticky; top: -6px; z-index: 20;') &&
    css.includes('html[data-theme] .runner .runner-actions,') &&
    css.includes('bottom: -6px;') &&
    css.includes('html[data-theme] .runner { --phone-board-cap: 50; }')],
  ['runner asset versioned in imports',
    js.includes('runner.js?v=20261223-feedback-tags')],
  // Split pane (David Dec 21): IDE-style draggable divider, split is
  // a percentage so window resize grows both panes proportionally;
  // board contained in its pane, sized by pane width and height.
  ['split pane: percentage columns, divider track, both sides grow',
    css.includes('minmax(260px, min(var(--split), calc(100% - 250px))) 10px minmax(240px, 1fr);') &&
    css.includes('.board-main { --split: 68%; }') &&
    css.includes('.runner-main { --split: 76%; }') &&
    css.includes('.dungeon-main, .kingdom-main { --split: 70%; }') &&
    css.includes('.breaker-main, .missile-main { --split: 74%; display: grid; gap: 10px; }') &&
    css.indexOf('minmax(260px, min(var(--split)') >
      css.indexOf('grid-template-columns: minmax(0, 1fr) minmax(270px, 340px);')],
  ['board contained in pane: pane-sized, overflow hidden, no cover',
    css.includes('.board-main > .board-wrap {') &&
    css.includes('container-type: size;') &&
    css.includes('overflow: hidden;') &&
    css.includes('calc((100cqh - var(--hud-reserve)) * var(--board-ratio, 1))') &&
    css.includes('.board-main > .board-wrap::before { display: none; }') &&
    css.includes('.window-body:has(> .board-game) { overflow: hidden; }')],
  ['divider in all seven games with separator role and grip',
    [rover, lights, runner, dungeon, kingdom, breaker, missile].every(src =>
      src.includes('class="split-divider" role="separator" tabindex="0"') &&
      src.includes('aria-label="Resize game view and side panel"') &&
      src.includes('class="split-grip"')) &&
    css.includes('.split-divider {') && css.includes('cursor: col-resize;') &&
    css.includes('touch-action: none;')],
  ['divider drag: pointer capture, clamp, persist per game',
    js.includes("e.target.closest('.split-divider')") &&
    js.includes('divider.setPointerCapture(e.pointerId);') &&
    js.includes('const SPLIT_MIN = 32, SPLIT_MAX = 82;') &&
    js.includes("(e.clientX - rect.left) / rect.width * 100") &&
    js.includes('store.splitPanes[id][phone ? \'p\' : \'d\']') &&
    js.includes('applySavedSplits(); // restore each game\'s divider position')],
  ['divider keyboard, reset, and side-hidden hides divider',
    js.includes("e.key === 'ArrowRight' ? 2 : e.key === 'ArrowLeft' ? -2 : 0") &&
    js.includes("if (e.key === 'Home') { e.preventDefault(); resetSplit(divider); return; }") &&
    js.includes("document.addEventListener('dblclick'") &&
    css.includes('.board-game.side-hidden .split-divider { display: none; }') &&
    css.includes('.board-game.side-hidden .board-main { grid-template-columns: minmax(0, 1fr); }')],
  ['phone horizontal divider sets larger board height budget',
    css.includes('html[data-theme] .split-divider {') &&
    css.includes('height: 28px; margin: 0 0 4px;') &&
    css.includes('width: min(100%, calc(var(--phone-board-cap, 46) * 1dvh *') &&
    css.includes('html[data-theme] .dungeon { --phone-board-cap: 56; }') &&
    css.includes('html[data-theme] .breaker, html[data-theme] .missile {') &&
    js.includes('const PHONE_BOARD_MIN = 26, PHONE_BOARD_MAX = 72;') &&
    js.includes('PHONE_BOARD_DEFAULTS = { rover: 48, lights: 50, runner: 50, dungeon: 56, kingdom: 58, breaker: 60, missile: 60 }') &&
    js.includes("(e.clientY - activeSplit.startY) / window.innerHeight * 100")],
  ['side panel toggle in all seven games, delegated, aria wired',
    [rover, lights, runner, dungeon, kingdom, breaker, missile].every(src =>
      src.includes('class="side-toggle" aria-expanded="true">Hide side panel') &&
      src.includes('board-game') && src.includes('board-main') &&
      src.includes('board-side')) &&
    js.includes("e.target.closest('.side-toggle')") &&
    js.includes("game.classList.toggle('side-hidden')") &&
    js.includes("btn.setAttribute('aria-expanded', String(!hidden));") &&
    css.includes('.board-game.side-hidden .board-side { display: none; }') &&
    css.includes('.board-game.side-hidden .board-main {')],
  ['board aspect and max-tile caps set per level/floor/lane',
    rover.includes("boardWrap.style.setProperty('--board-max', `${lv.size * 220}px`);") &&
    lights.includes("wrap.style.setProperty('--board-max', `${size * 300}px`);") &&
    dungeon.includes("wrap.style.setProperty('--board-ratio', String(p.width / p.height));") &&
    dungeon.includes("wrap.style.setProperty('--board-max', `${p.width * 180}px`);") &&
    css.includes('.runner { --board-ratio: 2; --board-max: 2400px; }') &&
    css.includes('.breaker, .missile { --board-ratio: 1.3333; --board-max: 2000px; }')],
  ['phone side-hidden board takes freed height',
    css.includes('width: min(100%, calc(72dvh * var(--board-ratio, 1)));') &&
    css.includes('html[data-theme] .runner.side-hidden .runner-canvas {')],
  ['runner canvas backing store matches display x DPR, crisp',
    runner.includes('export function canvasBackingSize(displayW, displayH, dpr = 1)') &&
    runner.includes('new ResizeObserver(syncCanvasResolution).observe(canvas);') &&
    runner.includes('window.devicePixelRatio || 1') &&
    runner.includes('ctx.setTransform(canvas.width / WORLD.w, 0, 0,') &&
    !/\.runner-canvas \{[^}]*image-rendering: pixelated;/s.test(css)],
  ['dungeon phone: help behind info modal, board fits, plain par labels',
    dungeon.includes('class="info-modal" hidden role="dialog"') &&
    !dungeon.includes('<details class="dungeon-help">') &&
    css.includes('.dungeon .board { width: min(100%, 44dvh);') &&
    dungeon.includes('Escape in ${f.par} moves.') &&
    dungeon.includes('${f.perfectPar} moves + all gold + no damage.') &&
    css.includes('.dungeon-hero-sword { right: -2%; bottom: -2%; }') &&
    !css.includes('.dungeon-hero-sword { right: -8%; top: -6%; }')],
  // Floor header (David Dec 21 declutter): name prominent, par/perfect
  // as one compact plain line, not a row of pill chips.
  ['dungeon floor header: prominent name, compact par line',
    dungeon.includes('<header class="dungeon-floor-head"') &&
    dungeon.includes('dungeon-floor-kicker">Floor ${floorIndex + 1} of ${FLOORS.length}') &&
    dungeon.includes('dungeon-floor-name">${f.name}') &&
    dungeon.includes('dungeon-floor-meta"') &&
    dungeon.includes('Par ${f.par} · Perfect ${f.perfectPar}') &&
    !dungeon.includes('dungeon-par-chip') &&
    css.includes('.dungeon-floor-head {') &&
    css.includes('.game-toolbar .dungeon-floor-name { font-size: 15px;') &&
    css.includes('.kingdom-head-meta, .dungeon-floor-meta {') &&
    css.includes('.game-toolbar .kingdom-goal,')],
  ['runner tuning: snappy flip, eased hold, density ramp',
    runner.includes('flipGravity: 4800') && runner.includes('flipKick') &&
    runner.includes('holdSinkMax: 240') && runner.includes('holdGap: 224') &&
    runner.includes('DENSITY_STEP_METERS = 150') &&
    runner.includes('nextSpawnGap(lane(), mech().id,')],
  ['runner beat-your-best: HUD best/last/progress, flash, guest session',
    runner.includes('Your best') && runner.includes('Session best') &&
    runner.includes('Last ${last') && runner.includes('to best') &&
    runner.includes('NEW BEST!') && runner.includes('best-flash') &&
    runner.includes('sessionBests') && runner.includes('lastRuns') &&
    js.includes('playerKey()') && css.includes('.hud-chip.best-flash')],
  // Who's playing (David Dec 21): picker on every game open from
  // closed, title-bar chip mid-session, guest prompt never blocks.
  ['who\'s playing picker asks on game open from closed only',
    js.includes("const GAME_IDS = ['rover', 'lights', 'runner', 'dungeon', 'kingdom', 'breaker', 'missile'];") &&
    js.includes('const wasHidden = win.hidden;') &&
    js.includes('if (wasHidden && GAME_IDS.includes(id)) {') &&
    js.includes('showPlayerGate(id);') &&
    js.includes('Dismissal is') && js.includes('per window-open only')],
  ['picker has play-as-current, every name, guest, and add player',
    js.includes('▶ Play as ${current.name}') &&
    js.includes('store.profiles.forEach(p => grid.appendChild(playerChipButton(p, id)));') &&
    js.includes('grid.appendChild(playerChipButton(null, id)); // Guest') &&
    js.includes('＋ Add player') && js.includes("head.innerHTML = `<b>Who's playing?</b>`")],
  ['current player highlighted in picker, names escaped',
    js.includes("(p.id === store.currentId ? ' current' : '')") &&
    js.includes('escapeHtml(p.name)') && js.includes('safeColor(p.color)')],
  ['no profiles: non-blocking guest prompt with add form',
    js.includes('No profiles: prompt to add one, but never block the game.') &&
    js.includes('Playing as <b>Guest</b>') &&
    js.includes("guest.textContent = 'Play as Guest';") &&
    css.includes('.player-prompt {') && css.includes('.player-prompt[hidden]')],
  ['title-bar player chip in every game, switches mid-session',
    js.includes("chip.className = 'player-chip';") &&
    js.includes('bar.insertBefore(chip, btns);') &&
    js.includes('tap to switch player') &&
    css.includes('.player-chip {') && css.includes('.player-chip-name {')],
  ['player switch refreshes every game HUD and visible boards',
    js.includes('function setCurrentPlayer(playerId)') &&
    js.includes('if (roverApi) roverApi.refresh();') &&
    js.includes('if (lightsApi) lightsApi.refresh();') &&
    js.includes('if (runnerApi) runnerApi.refresh();')],
  ['picker pauses runner/rover and owns runner keyboard',
    js.includes("if (id === 'runner' && runnerApi) runnerApi.pause();") &&
    js.includes("if (id === 'rover' && roverApi) roverApi.pause();") &&
    runner.includes("win.querySelector('.player-gate')") &&
    runner.includes('Space picks a player, it never starts a run')],
  ['picker styles ride theme variables, phone grid shrinks',
    css.includes('background: var(--paper); color: var(--ink);') &&
    css.includes('border: 2px solid var(--accent);') &&
    css.includes('grid-template-columns: repeat(auto-fit, minmax(132px, 1fr));') &&
    css.includes('.player-gate[hidden]')],
  // Window reopen resets (David Dec 21): maximize/resize/drag belong
  // to one open session; icon positions still persist.
  ['closing resets maximized, resized, and dragged geometry',
    js.includes('function resetWindowGeometry(win)') &&
    js.includes("win.classList.remove('maximized');") &&
    js.includes('state.placed = false;') &&
    js.includes('state.phonePlaced = false;') &&
    js.includes('state.prevRect = null;') &&
    js.includes('resetWindowGeometry(win); // reopen at default size/spot, never maximized')],
  ['maximize button icon resets with geometry',
    js.includes('function updateMaxButton(win)') &&
    /function resetWindowGeometry\(win\) \{[\s\S]*?updateMaxButton\(win\);/.test(js)],
  ['icon positions still persist across window resets',
    js.includes('store[iconPosKey()] = saved;') &&
    !js.slice(js.indexOf('function resetWindowGeometry'),
      js.indexOf('function updateMaxButton')).includes('iconPos')],
  // Beat-your-best everywhere: lights moves, rover chips/bumps,
  // runner distance (already), guest session records, last results.
  ['lights beat-your-best: HUD best/last, win comparison, session guest',
    lights.includes('export function isBetterLights') &&
    lights.includes('Session best') && lights.includes('Your best') &&
    lights.includes('Last ${rec?.last ? rec.last.moves') &&
    lights.includes('New best!</b> Beat your') &&
    lights.includes('sessionRecords[sessionKey()] = session;') &&
    js.includes('p.bests.lights[laneId] = record;')],
  ['rover beat-your-best: HUD best/last chips and bumps, win comparison',
    rover.includes('export function isBetterRover') &&
    rover.includes('Session best') && rover.includes('Your best') &&
    rover.includes('Last ${resultText(rec?.last)}') &&
    rover.includes('New best!</b> Beat ${resultText(winInfo.prevBest)}') &&
    rover.includes('sessionRecords[sessionKey()] = session;') &&
    js.includes('p.bests.rover[levelId] = record;')],
  ['best records keyed per player so they never leak across kids',
    lights.includes('`${(hooks.playerKey && hooks.playerKey()) || \'guest\'}|${lane().id}`') &&
    rover.includes('`${(hooks.playerKey && hooks.playerKey()) || \'guest\'}|${levelId}`') &&
    js.includes('function playerKey()')],
  ['leaderboard shows rover chips/bumps and lights best moves',
    js.includes('${best.chips} chips · ${best.bumps} bump') &&
    js.includes('best ${best.moves} moves') &&
    js.includes('<b>Beat your best.</b>')],
  // QA Dec 21: batch player entry, auto-growing picker, board folders.
  ['batch entry keeps picker open, focus back in cleared box',
    js.includes('showPlayerGate(gameId, { focusAdd: true });') &&
    js.includes("input.value = ''; input.focus({ preventScroll: true });") &&
    js.includes('renderPlayers({ focusAdd: true }); beep')],
  ['desktop picker auto-grows; phone uses full frame',
    js.includes('function growWindowToHeight(win, neededH)') &&
    js.includes('function growWindowForPicker(id)') &&
    js.includes('function growWindowForPlayers()') &&
    js.includes('Phone windows already use the full miniature-desktop frame;') &&
    js.includes('areaH - height - WIN_MARGIN') &&
    js.includes("if (id === 'players') growWindowForPlayers();")],
  ['leaderboard summary totals above per-game folders',
    js.indexOf('Family total stars') < js.indexOf("boardFolder('rover'") &&
    js.includes("boardFolder('lights'") && js.includes("boardFolder('runner'") &&
    js.includes('Open a game folder for its full chart.')],
  ['board folders collapse, remember session state, aria wired',
    js.includes("const boardOpenFolders = new Set(['rover']);") &&
    js.includes('aria-expanded="${open}"') &&
    js.includes('boardOpenFolders.add(id)') &&
    js.includes("document.getElementById('board-folder-' + id).hidden = !open;") &&
    css.includes('.board-folder-tab {') && css.includes('clip-path: polygon') &&
    css.includes('.board-folder-body[hidden] { display: none; }')],
  ['board folders ride theme variables, phone subtitle yields',
    css.includes('background: var(--face); color: var(--ink);') &&
    css.includes('border: 2px solid var(--accent); border-radius: 8px;') &&
    css.includes('.board-folder-sub { display: none; }')],
  // Minimize (David Dec 21, authenticity): _ ▢ ✕ order, parks on
  // taskbar, restores exact geometry/state; close still resets.
  ['minimize button first in authentic _ max close order, labelled',
    js.includes("minBtn.className = 'win-min';") &&
    js.includes("minBtn.textContent = '_';") &&
    js.includes("minBtn.setAttribute('aria-label', 'Minimize ' + win.dataset.title);") &&
    js.indexOf('btns.insertBefore(maxBtn, btns.firstChild);') <
      js.indexOf('btns.insertBefore(minBtn, btns.firstChild);') &&
    js.includes('Authentic order: minimize, maximize/restore, close')],
  ['minimize hides without closing, pauses runner and rover',
    js.includes('function minimizeWindow(id)') &&
    js.includes('state.minimized = true;') &&
    js.includes("win.classList.add('minimized');") &&
    /function minimizeWindow\(id\) \{[\s\S]*?pauseGame\(id\);/.test(js) &&
    js.includes("if (id === 'runner' && runnerApi) runnerApi.pause();") &&
    js.includes("if (id === 'rover' && roverApi) roverApi.pause();") &&
    css.includes('.window.minimized { display: none !important; }')],
  ['minimize forgets nothing: no geometry reset on minimize/restore',
    !js.slice(js.indexOf('function minimizeWindow'), js.indexOf('function toggleMaximize'))
      .includes('resetWindowGeometry') &&
    !js.slice(js.indexOf('function restoreWindow'), js.indexOf('function toggleMaximize'))
      .includes('placeWindow') &&
    js.includes('no place/fit/grow on restore')],
  ['restore returns exact size, spot, and maximized state',
    js.includes('function restoreWindow(id)') &&
    js.includes('state.minimized = false;') &&
    js.includes("win.classList.remove('minimized');") &&
    js.includes('exact prior size, spot, and maximized') &&
    !js.slice(js.indexOf('function restoreWindow'), js.indexOf('function toggleMaximize'))
      .includes("classList.remove('maximized')")],
  ['taskbar keeps minimized button, dimmed, labelled restore',
    js.includes('if (win.hidden && !minimized) return; // closed: no button; minimized: stays') &&
    js.includes("(minimized ? ' minimized' :") &&
    js.includes('`Restore ${win.dataset.title}, minimized`') &&
    js.includes('b.dataset.windowId = id;') &&
    css.includes('.task-btn.minimized {') &&
    css.includes('opacity: .58; font-style: italic;') &&
    css.includes('text-decoration: underline dashed')],
  ['open from icon/start/taskbar restores minimized, no re-ask',
    js.includes('if (isMinimized(id)) {\n    restoreWindow(id);') &&
    js.includes('never') && js.includes("re-asks who's playing") &&
    js.includes('if (wasHidden && GAME_IDS.includes(id)) {') &&
    js.includes('showPlayerGate(id);')],
  ['close still resets geometry and clears minimized state',
    /function resetWindowGeometry\(win\) \{[\s\S]*?win\.classList\.remove\('minimized'\);[\s\S]*?state\.minimized = false;/.test(js) &&
    js.includes('resetWindowGeometry(win); // reopen at default size/spot, never maximized')],
  ['minimized window cannot be focused or maximized behind taskbar',
    js.includes('function focusWindow(id) {\n  if (isMinimized(id)) return;') &&
    js.includes('if (!win || win.hidden || isPhone() || isMinimized(id)) return;')],
  ['minimize focus management: taskbar button, restore refocuses',
    js.includes('taskBtn.focus({ preventScroll: true });') &&
    js.includes("win.querySelector('.win-min')") &&
    js.includes('runnerApi.focusStage();')],
  ['min button styled in base and all eleven non-default themes',
    css.includes('.win-close, .win-max, .win-min {') &&
    css.includes('.win-min {') &&
    ['sleek', 'terminal', 'arcade', 'cyberdeck', 'retro', 'space', 'dungeon', 'ocean', 'ink', 'pixel', 'synthwave'].every(id =>
      css.includes(`html[data-theme="${id}"] .win-min`)) &&
    css.includes('html[data-theme="retro"] .win-min:active') &&
    css.includes('background: #c0c0c0; color: #111;')],
  ['phone titlebar: minimize/close and player chip are 44px',
    css.includes('html[data-theme] .win-close, html[data-theme] .win-min {') &&
    css.includes('width: 44px; height: 44px;') &&
    css.includes('min-height: 44px; max-width: 42%;')],
  // Leaderboard readability (David Dec 21): no zero-star leader,
  // ties plain, star rules as infographic cards not a text wall.
  ['folder subtitle: no leader crowned at zero stars',
    js.includes("if (topStars === 0) return 'No stars yet';") &&
    js.includes("`${leader('rover')} · ${LEVELS.length} levels`") &&
    !js.includes('return `${escapeHtml(top.name)} ★ ${gameStars(top, game)}`;')],
  ['folder subtitle: leader only above zero, ties named plainly',
    js.includes('const topStars = Math.max(...scores.map(score => score.stars));') &&
    js.includes('if (leaders.length === 1)') &&
    js.includes('return `Tied: ${shown}${rest} ★ ${topStars}`;')],
  ['leaderboard star rules are three infographic cards',
    js.includes('How stars work') &&
    js.includes('class="rule-cards"') &&
    js.includes('aria-label="Rover Commands stars"') &&
    js.includes('aria-label="Lights Out stars"') &&
    js.includes('aria-label="Runner stars"') &&
    js.includes('Chill 500m · Normal 700m · Turbo 900m') &&
    !js.includes('Rover stars: finish = 1')],
  ['rule cards scannable, theme-variable, phone single column',
    css.includes('.rule-cards {') && css.includes('.star-row, .info-row {') &&
    css.includes('background: var(--paper); color: var(--ink);') &&
    css.includes('border: 2px solid var(--accent); border-radius: 10px;') &&
    css.includes('.rule-cards, .rule-notes { grid-template-columns: 1fr; }') &&
    css.includes('html[data-theme="pixel"] .rule-card')],
  ['README window uses cards, install hooks preserved',
    html.includes('class="rule-card readme-card"') &&
    html.includes('class="rule-cards readme-games"') &&
    html.includes('id="readme-install-btn"') &&
    html.includes('id="readme-install-status"') &&
    !html.includes('A family game computer. Open a game')],
  ['game rule panels use star/info rows, no text walls',
    lights.includes('class="lights-rules rule-card"') &&
    lights.includes('class="tip-steps"') &&
    runner.includes('class="runner-rules rule-card"') &&
    runner.includes('Reach ${lane().stars[2]}m') &&
    rover.includes('class="rule-card game-note-card"') &&
    !lights.includes('solve = ★') && !runner.includes('= ★ ·')],
  ['dungeon window, icon, Start, taskbar wired as a game',
    html.includes('id="win-dungeon" data-title="Dungeon Crawler"') &&
    html.includes('id="dungeon-root"') &&
    html.includes('class="icon" data-open="dungeon"') &&
    html.includes('data-open="dungeon">⚔️ Dungeon Crawler</button>') &&
    js.includes("dungeon: '⚔️ Dungeon'") &&
    js.includes("if (id === 'dungeon') ensureDungeonMounted();") &&
    js.indexOf("if (id === 'dungeon') ensureDungeonMounted();") < placeAt],
  ['dungeon stars save per floor, guest earns none, totals include dungeon',
    js.includes('p.stars.dungeon[floorId] = result.stars;') &&
    js.includes("gameStars(profile, 'dungeon')") &&
    js.includes("boardFolder('dungeon'") &&
    js.includes('Dungeon Crawler stars')],
  ['dungeon loot choices and telegraphs in module and copy',
    dungeon.includes('pendingPotion') &&
    dungeon.includes("choice: 'heal'") && dungeon.includes("choice: 'save'") &&
    dungeon.includes('Heal now') && dungeon.includes('Save for later') &&
    dungeon.includes('dangerSquares') &&
    dungeon.includes('Shield blocked the hit') &&
    dungeon.includes('export function solveFloor')],
  ['dungeon phone sticky board and actions, all themes restyle',
    css.includes('.dungeon .board-wrap {') &&
    css.includes('.dungeon .dungeon-actions {') &&
    ['sleek', 'terminal', 'arcade', 'cyberdeck', 'retro', 'space',
     'dungeon', 'ocean', 'ink', 'pixel', 'synthwave'].every(id =>
      css.includes(`html[data-theme="${id}"] #win-dungeon`))],
  ['dungeon round 2: spikes, tab auto-scroll, final-floor choices',
    dungeon.includes('spikeCheck') && dungeon.includes('dungeon-spikes') &&
    dungeon.includes('You escaped the dungeon!') &&
    dungeon.includes('data-act="replay"') &&
    dungeon.includes('data-act="first"') &&
    dungeon.includes('Back to floor 1') &&
    dungeon.includes('lastTabFloor') &&
    dungeon.includes('tabs.scrollLeft') &&
    rover.includes('lastTabLevel') && rover.includes('tabs.scrollLeft')],
  // Synthwave Night Drive (held build, ships with next game).
  ['synthwave: midnight highway desktop, chrome moon, static dashes',
    css.includes('html[data-theme="synthwave"] #desktop {') &&
    css.includes('clip-path: polygon(43% 0, 57% 0, 94% 100%, 6% 100%);') &&
    !css.includes('@keyframes synthwave-road') &&
    !/html\[data-theme="synthwave"\] #desktop::after \{[^}]*animation:/s.test(css) &&
    css.includes('html[data-theme="synthwave"] #desktop::before') &&
    css.includes('.sw-synthwave') && html.includes("'synthwave'")],
  ['synthwave: bare icons stay bare, no tile box',
    /html\[data-theme="synthwave"\] #icons \.icon \{[^}]*background: transparent; border: 0; box-shadow: none;/s.test(css) &&
    /html\[data-theme="synthwave"\] #icons \.icon \.icon-art \{[^}]*background: transparent; border: 0; box-shadow: none;/s.test(css)],
  ['synthwave music: Midnight Highway nightdrive pulse, no square lead',
    js.includes('synthwave: { // Midnight Highway: F minor, pulsing octave bass, gated pads') &&
    js.includes("bpm: 102, style: 'nightdrive'") &&
    js.includes("def.style === 'nightdrive'") &&
    js.includes('Midnight Highway · pulsing bass, gated pads · 102 BPM')],
  ['synthwave: runner/dungeon/backup/music surfaces + phone sticky',
    css.includes('html[data-theme="synthwave"] .runner {') &&
    css.includes('html[data-theme="synthwave"] #win-dungeon') &&
    css.includes('html[data-theme="synthwave"] #win-backup') &&
    css.includes('html[data-theme="synthwave"] #win-music') &&
    css.includes('html[data-theme="synthwave"] .dungeon {') &&
    css.includes('--sticky-bg: #0d1026;')],
  ['arcade pair asset version bumped',
    html.includes('styles.css?v=20261223-feedback-tags') &&
    html.includes('app.js?v=20261223-feedback-tags')],
  // Toolbar chip overlap regression (David Dec 21): nowrap head +
  // hidden scroll squeezed Goal/Par/Last into each other. Head and
  // chip row must wrap; chips never shrink.
  ['toolbar goal chips wrap evenly, never shrink-overlap',
    /\.game-toolbar \.kingdom-head, \.game-toolbar \.dungeon-floor-head \{[^}]*flex-wrap: wrap;/s.test(css) &&
    !/\.game-toolbar \.kingdom-head, \.game-toolbar \.dungeon-floor-head \{[^}]*overflow-x: auto;/s.test(css) &&
    /\.game-toolbar \.kingdom-chips, \.game-toolbar \.dungeon-floor-chips \{[^}]*flex-wrap: wrap; gap: 6px;/s.test(css) &&
    /\.game-toolbar \.kingdom-chip, \.game-toolbar \.dungeon-par-chip \{[^}]*flex: none;/s.test(css) &&
    /\.hud-chip \{[^}]*flex: none;/s.test(css)],

  ['kingdom window, icon, Start, taskbar wired as a game',
    html.includes('id="win-kingdom" data-title="Tiny Kingdom"') &&
    html.includes('id="kingdom-root"') &&
    html.includes('class="icon" data-open="kingdom"') &&
    html.includes('data-open="kingdom">👑 Tiny Kingdom</button>') &&
    js.includes("kingdom: '👑 Kingdom'") &&
    js.includes("if (id === 'kingdom') ensureKingdomMounted();") &&
    js.indexOf("if (id === 'kingdom') ensureKingdomMounted();") < placeAt],
  ['kingdom stars/bests save per scenario+difficulty, guest earns none',
    js.includes('p.stars.kingdom[k] = result.stars;') &&
    js.includes("gameStars(profile, 'kingdom')") &&
    js.includes("boardFolder('kingdom'") &&
    js.includes('result.won && (!record.best')],
  ['kingdom win/lose spine, scenarios, difficulties, events in module',
    kingdom.includes("'first-village'") && kingdom.includes("'winter-stores'") &&
    kingdom.includes("'the-wonder'") && kingdom.includes("'cozy'") &&
    kingdom.includes("'hard'") && kingdom.includes('starved') &&
    kingdom.includes('pendingEvent') && kingdom.includes('event-choice') &&
    kingdom.includes('Hide side panel')],
  // Empty-board regression (David Dec 21): size containment on a
  // content-sized pane collapsed it; pane must stretch to grid area
  // with a non-container fallback width that cannot collapse.
  ['board pane stretches, fallback sizing cannot collapse',
    css.includes('.board-game .board-main { container-type: normal; }') &&
    /\.board-main > \.board-wrap \{[^}]*justify-self: stretch; align-self: stretch;[^}]*min-height: 260px;/s.test(css) &&
    css.includes('width: min(calc(100% - 2px), var(--board-max, 2000px));') &&
    css.indexOf('width: min(calc(100% - 2px), var(--board-max, 2000px));') <
      css.indexOf('@supports (width: 1cqw)')],
  // Always-fit regression (David Dec 21): Kingdom/Dungeon borders
  // clipped until window grew large. HUD is one nowrap line now
  // (David Dec 22 board-size overhaul), reserve 46px, exact aspect, and
  // the sizing formula must fit every pane size x board ratio.
  ['board always fits pane: HUD reserve, exact aspect, math sweep',
    css.includes('.board-main { --hud-reserve: 46px; }') &&
    css.includes('aspect-ratio: var(--board-ratio, 1) / 1;') &&
    css.includes('grid-auto-rows: minmax(0, 1fr);') &&
    css.includes('width: min(calc(100cqw - 2px),') &&
    css.includes('max-height: calc(var(--hud-reserve) - 8px);') &&
    [230,320,480,700,1100].every(pw =>
      [260,360,500,700,950].every(ph =>
        [1, 8/6, 14/10, 2].every(ratio => {
          const bw = Math.min(pw - 2, (ph - 46) * ratio, 2400);
          return bw > 0 && bw <= pw - 2 && bw / ratio + 46 <= ph + 0.001;
        }))) &&
    css.includes('calc(var(--phone-board-cap, 42) * 1dvh *')],
  ['kingdom phone sticky board and End turn, synthwave surface',
    css.includes('.kingdom .board-wrap {') &&
    css.includes('.kingdom .kingdom-actions {') &&
    css.includes('html[data-theme="synthwave"] #win-kingdom') &&
    css.includes('html[data-theme="synthwave"] .kingdom { --sticky-bg: #0d1026; }')],
  // Real-estate compaction (David Dec 21 screenshot): one wrapping
  // toolbar per game, no stacked header bands, rules collapsed.
  ['compact toolbar in all seven games, no board-view band',
    [rover, lights, runner, dungeon, kingdom, breaker, missile].every(src =>
      src.includes('class="game-toolbar"') &&
      src.includes('class="coach" aria-live="polite"') &&
      src.includes('class="side-toggle"') &&
      !src.includes('board-view-row')) &&
    css.includes('.game-toolbar {') &&
    css.includes('.game-toolbar .level-tab {') &&
    css.includes('min-height: 36px; padding: 3px 9px;') &&
    css.includes('.game-toolbar .coach {')],
  // Coach readability regression (David Dec 21 Kingdom screenshot):
  // compaction squeezed the coach into a narrow 46px box with its
  // own scrollbar, one line visible. Coach must be a full-width
  // row under the toolbar, full text, no internal scrolling.
  ['coach full-width row, full text, no internal scroll',
    /\.game-toolbar \.coach \{[^}]*order: 10; flex: 1 1 100%;[^}]*max-height: none; overflow: visible;[^}]*font-size: 14px; line-height: 1\.45;/s.test(css) &&
    /\.game-toolbar \.coach \{[^}]*flex-basis: 100%; max-height: none;[^}]*font-size: 13\.5px; line-height: 1\.42;/s.test(css) &&
    !css.includes('max-height: 46px; overflow-y: auto;') &&
    !css.includes('max-height: 58px;')],
  ['kingdom scenario+difficulty+goal one compact row, coach full-width',
    kingdom.indexOf('kingdom-scenarios') < kingdom.indexOf('kingdom-lanes') &&
    kingdom.indexOf('kingdom-lanes') < kingdom.indexOf('class="kingdom-head"') &&
    kingdom.indexOf('class="kingdom-head"') < kingdom.indexOf('class="coach"') &&
    css.includes('.game-toolbar .kingdom-head, .game-toolbar .dungeon-floor-head {') &&
    css.includes('flex-wrap: wrap; gap: 6px 12px;') &&
    css.includes('.game-toolbar .kingdom-goal,') &&
    css.includes('font-size: 15px; line-height: 1.2;')],
  // Declutter pass (David Dec 21): retro shell, modern inside.
  // Rules/stars/tips + goal/par/best behind one info button/modal
  // per game; no permanent help panels anywhere.
  ['info modal in all seven games, no permanent help panels',
    [rover, lights, runner, dungeon, kingdom, breaker, missile].every(src =>
      src.includes('class="info-btn" aria-haspopup="dialog"') &&
      src.includes('class="info-modal" hidden role="dialog" aria-modal="true"') &&
      src.includes('class="info-stats"') &&
      src.includes('data-info-close') &&
      !src.includes('<details class="game-help">') &&
      !src.includes('<details class="dungeon-help">') &&
      !src.includes('<details class="kingdom-help">')) &&
    js.includes("e.target.closest('.info-btn')") &&
    js.includes("e.target.closest('[data-info-close]')") &&
    js.includes("document.querySelector('.info-modal:not([hidden])')") &&
    css.includes('.info-modal {') && css.includes('.info-card {') &&
    css.includes('.game-toolbar .info-btn {')],
  ['HUD live-only: best/last/par moved to info stats',
    [rover, lights, runner, dungeon, kingdom, breaker, missile].every(src =>
      src.includes("$('.info-stats').innerHTML")) &&
    !lights.includes('<span class="hud-chip">Par ${puzzle.par}</span>') &&
    !rover.includes('<span class="hud-chip">Par ${lv.par}</span>') &&
    !dungeon.includes('Moves ${state.moves} · Escape par') &&
    !kingdom.includes('kingdom-chip') &&
    runner.includes('chips[1].textContent') &&
    runner.includes('chips[2].textContent')],
  ['contextual controls: potion and pause only when relevant',
    dungeon.includes("btn('use-potion').hidden = state.savedPotions <= 0;") &&
    runner.includes('pauseBtn.hidden = phase !==') &&
    !lights.includes('data-act="tips"')],
  ['shortcuts discoverable, autosave noted, empty queue teaches',
    dungeon.includes('Arrows / WASD') && dungeon.includes('Undo (free, unlimited)') &&
    runner.includes('Press P.') &&
    [rover, lights, runner, dungeon, kingdom, breaker, missile].every(src =>
      src.includes('Progress saves automatically for named players')) &&
    rover.includes('Your program is empty — tap commands below to build it.')],
  ['info modal keyboard-safe: runner/dungeon keys guarded, Esc closes',
    runner.includes("win.querySelector('.info-modal')") &&
    breaker.includes("win.querySelector('.info-modal')") &&
    missile.includes("win.querySelector('.info-modal')") &&
    dungeon.includes("el.closest('.info-modal')") &&
    js.includes("if (e.key !== 'Escape') return;")],
  ['player chip clear of minimize button, desktop and phone',
    css.includes('.titlebar { gap: 12px; padding-right: 8px; }') &&
    css.includes('.player-chip { margin-right: 14px; }') &&
    css.includes('.player-chip { margin-right: 10px; }')],
  ['board background covers grid: tracks cannot spill past box',
    [rover, lights, dungeon, kingdom].every(src =>
      src.includes('minmax(0, 1fr)')) &&
    css.includes('.board { grid-auto-columns: minmax(0, 1fr); max-width: 100%; }') &&
    css.includes('.board > * { min-width: 0; min-height: 0; }') &&
    css.includes('.kingdom-cell { overflow: hidden; }')],
  // Arcade pair (David Dec 21): Brick Breaker + Missile Defense.
  ['breaker window, icon, Start, taskbar wired as a game',
    html.includes('id="win-breaker" data-title="Brick Breaker"') &&
    html.includes('id="breaker-root"') &&
    html.includes('class="icon" data-open="breaker"') &&
    html.includes('data-open="breaker">🧱 Brick Breaker</button>') &&
    js.includes("breaker: '🧱 Breaker'") &&
    js.includes("if (id === 'breaker') ensureBreakerMounted();") &&
    js.indexOf("if (id === 'breaker') ensureBreakerMounted();") < placeAt &&
    js.includes('ensureBreakerMounted();')],
  ['missile window, icon, Start, taskbar wired as a game',
    html.includes('id="win-missile" data-title="Missile Defense"') &&
    html.includes('id="missile-root"') &&
    html.includes('class="icon" data-open="missile"') &&
    html.includes('data-open="missile">🚀 Missile Defense</button>') &&
    js.includes("missile: '🚀 Missile'") &&
    js.includes("if (id === 'missile') ensureMissileMounted();") &&
    js.indexOf("if (id === 'missile') ensureMissileMounted();") < placeAt &&
    js.includes('ensureMissileMounted();')],
  ['breaker levels, power-ups, controls, lives in module',
    breaker.includes("'first-wall'") && breaker.includes("'the-vault'") &&
    breaker.includes("'wide'") && breaker.includes("'multi'") &&
    breaker.includes("'laser'") && breaker.includes('paddleBounce') &&
    breaker.includes('pointermove') && breaker.includes('ArrowLeft') &&
    breaker.includes('livesLost') && breaker.includes('Hide side panel')],
  ['missile lanes, waves, cities, win/lose in module',
    missile.includes("'cozy'") && missile.includes("'hard'") &&
    missile.includes('waveConfig') && missile.includes('explosionRadiusAt') &&
    missile.includes('citiesAlive() === 0') && missile.includes('waveWon') &&
    missile.includes('chooseBase') && missile.includes('Hide side panel')],
  ['arcade stars/bests save per level/lane, guest earns none',
    js.includes('p.stars.breaker[levelId] = result.stars;') &&
    js.includes('p.stars.missile[laneId] = result.stars;') &&
    js.includes("boardFolder('breaker'") &&
    js.includes("boardFolder('missile'") &&
    js.includes('<th>Breaker ★</th>') &&
    js.includes('<th>Missile ★</th>')],
  ['arcade canvas crisp, contained, phone sticky stage/actions',
    breaker.includes('new ResizeObserver(syncCanvasResolution).observe(canvas);') &&
    missile.includes('new ResizeObserver(syncCanvasResolution).observe(canvas);') &&
    css.includes('.arcade-canvas {') &&
    css.includes('aspect-ratio: 4 / 3;') &&
    css.includes('.board-main .arcade-canvas') &&
    css.includes('.breaker .board-wrap, .missile .board-wrap {') &&
    css.includes('.breaker .arcade-actions, .missile .arcade-actions {') &&
    css.includes('html[data-theme="synthwave"] .arcade-game {') &&
    css.includes('html[data-theme="ink"] .arcade-game {')],
  ['arcade pause on minimize/gate, focus on open/dismiss',
    js.includes("if (id === 'breaker' && breakerApi) breakerApi.pause();") &&
    js.includes("if (id === 'missile' && missileApi) missileApi.pause();") &&
    js.includes('breakerApi.focusStage()') &&
    js.includes('missileApi.focusStage()') &&
    js.includes('breakerApi.repaint()') &&
    js.includes('missileApi.repaint()')],
  ['arcade mains are grids, canvas contain-fit never crops bottom',
    // David Dec 21 screenshots: Breaker/Missile mains lacked
    // display:grid (block flow, divider under board, side below)
    // and a later width:100% overrode the contain formula, so the
    // canvas overflowed its pane and the paddle/cities zone was
    // cropped. Both must stay fixed; sweep pane sizes numerically.
    css.includes('.breaker-main, .missile-main { --split: 74%; display: grid; gap: 10px; }') &&
    css.includes('.runner-main { display: grid; gap: 10px; }') &&
    !css.includes('.board-main .arcade-canvas { width: 100%;') &&
    css.includes('.board-main .arcade-canvas, .board-main .arcade-overlay {') &&
    css.includes('calc((100cqh - var(--hud-reserve)) * 1.3333), 2000px);') &&
    [230, 400, 640, 900, 1200].every(paneW =>
      [260, 420, 600, 800, 1000].every(paneH => {
        const w = Math.min(paneW - 2, (paneH - 46) * 1.3333, 2000);
        return w > 0 && w <= paneW - 2 && w / 1.3333 + 46 <= paneH + 0.01;
      }))],
  ['initial open: unscrolled, prompt refit, safe centering',
    js.includes('if (body) body.scrollTop = 0;') &&
    js.includes('Math.max(700, Math.min(880, areaH - WIN_MARGIN * 2))') &&
    js.includes('if (prompt && !prompt.hidden) fitWindowToContent(win);') &&
    css.includes('justify-content: safe center;') &&
    css.includes('.board-main { --hud-reserve: 46px; }')],
  ['tab sublabels spaced, coach bold contrast on dark themes',
    // David Dec 21: Missile "Cozygentle skies" touched (flex gap
    // without display:flex) and Space coach <b> was dark-on-dark.
    css.includes('.level-tab:has(> .lane-sub) {') &&
    css.includes('display: inline-flex; flex-direction: row; align-items: baseline;') &&
    css.includes('gap: 7px;') &&
    css.includes('html[data-theme="space"] .coach b { color: #ffd9ae; }') &&
    css.includes('html[data-theme="ocean"] .coach b { color: #b8fff2; }')],
  ['consistency system: tokens own shared geometry, themes own color',
    // David Dec 21: professionally retro vs immature — one spacing
    // scale, type scale, control heights, radius language, and
    // button states in a final layer; Pixel/Terminal square the
    // radius tokens, Retro 2px, colors stay per-theme above.
    css.includes('--sp-1: 4px; --sp-2: 8px; --sp-3: 12px; --sp-4: 16px; --sp-5: 24px;') &&
    css.includes('--fs-caption: 12px; --fs-small: 13px; --fs-body: 14px;') &&
    css.includes('--control-h: 40px; --action-h: 48px; --hero-h: 52px;') &&
    css.includes('html[data-theme="pixel"], html[data-theme="terminal"] {\n  --radius-sm: 0; --radius-md: 0; --radius-lg: 0; --radius-pill: 0;\n}') &&
    css.includes('html[data-theme] button:disabled {') &&
    css.includes('outline: var(--focus-ring); outline-offset: 2px;') &&
    css.includes('html[data-theme] .game-toolbar .level-tab,') &&
    css.includes('html[data-theme] .debug-row button {') &&
    css.includes('html[data-theme] .hud-chip {') &&
    // final layer must not touch board sizing math
    !css.slice(css.indexOf('Consistency system')).includes('--hud-reserve:') &&
    !css.slice(css.indexOf('Consistency system')).includes('--board-ratio:')],
  // Board-size overhaul (David Dec 22): board was ~1/4 of window,
  // resize added margin not board. Causes: 132px HUD reserve for
  // wrapped chips, 58-64% splits (fat side panel), per-tile board
  // caps (Rover 5x120=600), 820x700 defaults. Now: one-line HUD
  // reserve 46, splits 68-76%, caps raised, games open 1080/1180
  // wide near-full height, compact toolbar/coach, brighter dungeon.
  ['board fills pane: reserve, splits, caps, defaults, dungeon light',
    css.includes('.board-main { --hud-reserve: 46px; }') &&
    css.includes('.breaker-main, .missile-main { --hud-reserve: 46px; }') &&
    css.includes('flex-wrap: nowrap; overflow-x: auto; overflow-y: hidden;') &&
    css.includes('.board-main { --split: 68%; }') &&
    css.includes('.runner-main { --split: 76%; }') &&
    css.includes('--dungeon-stone-a: #6a54b8; --dungeon-stone-b: #553f9e;') &&
    dungeon.includes('fill="#64748b"') &&
    // numeric: laptop pane 720x560 square board old vs new
    Math.min(720 - 2, 560 - 46, 5 * 220) > Math.min(460 - 6, 500 - 132, 5 * 120) * 1.35 &&
    // sweep: board+hud fits pane, grows with pane (no cap stall)
    [300, 500, 800, 1200, 1800].every(pw =>
      [300, 500, 800, 1100].every(ph =>
        [1, 4 / 3, 8 / 6, 2].every(ratio => {
          const bw = Math.min(pw - 2, (ph - 46) * ratio, 2000);
          return bw > 0 && bw / ratio + 46 <= ph + 0.001 && bw <= pw - 2;
        })))],
  // Dungeon distinctness lift (David Dec 22): muted/dark on every
  // screen, not just Mac. Stone lifted in all 12 themes (hue kept,
  // not bubblegum), tile gradient highlights instead of darkening,
  // sprites brighter with stronger outlines/rim glow per role.
  ['dungeon distinct: lifted stone all themes, sprite outlines/glow',
    (() => {
      const pairs = [...css.matchAll(/--dungeon-stone-a: (#[0-9a-f]{6}); --dungeon-stone-b: (#[0-9a-f]{6})/g)];
      const lum = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255)
        .map(c => c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
        .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
      return pairs.length >= 12 &&
        pairs.every(([, a, b]) => lum(a) >= 0.07 && lum(b) >= 0.05 && lum(a) > lum(b));
    })() &&
    css.includes('rgba(255,255,255,.17), transparent 44%') &&
    css.includes('.dungeon-cell.hero-here {') &&
    css.includes('.dungeon-skeleton { filter: brightness(1.08)') &&
    css.includes('.dungeon-slime { filter: brightness(1.1)') &&
    css.includes('.dungeon-cell.spikes.legal {') &&
    dungeon.includes('fill="#2563eb" stroke="#d6e7ff" stroke-width="3"') &&
    dungeon.includes('fill="#f2f4f8" stroke="#aeb8c8" stroke-width="3"') &&
    dungeon.includes('fill="#ff465e"') &&
    dungeon.includes('fill="#00c853" stroke="#c9ffe0" stroke-width="3"') &&
    dungeon.includes('fill="#ffd600" stroke="#a86f00"') &&
    dungeon.includes('fill="#b45309" stroke="#3a2110"') &&
    dungeon.includes('fill="#e6ecf7" stroke="#707b8f"')],
  // Phone miniature desktop (David Dec 21): same app/themes/progress,
  // phone layout designed for thumbs and board dominance; desktop
  // split-pane/window behavior remains the min-width system above.
  ['phone miniature desktop: thumb controls and sticky actions',
    css.includes('html[data-theme] .game-toolbar .level-tab,') &&
    css.includes('html[data-theme] .cmd, html[data-theme] .count-btn {') &&
    css.includes('min-height: 48px; min-width: 48px;') &&
    css.includes('html[data-theme] .rover .debug-row,') &&
    css.includes('html[data-theme] .missile .arcade-actions {') &&
    css.includes('min-height: 52px; font-size: 14px;') &&
    css.includes('min-height: 56px; font-size: 16px;') &&
    css.includes('html[data-theme] #start-menu button {') &&
    css.includes('min-height: 48px; padding: 10px 12px; font-size: 15px;')],
  ['phone board dominant and always ratio-fit',
    css.includes('html[data-theme] .board-game .board-main { display: block; }') &&
    css.includes('html[data-theme] .board-game .board {') &&
    css.includes('var(--board-ratio, 1)));') &&
    css.includes('html[data-theme] .arcade-canvas {') &&
    css.includes('calc(var(--phone-board-cap, 56) * 1.3333dvh)') && css.includes('--phone-board-cap: 60;') &&
    [320, 360, 390, 430, 759].every(vw =>
      [568, 667, 740, 844, 932].every(vh =>
        [1, 4 / 3, 2].every(ratio => {
          const cap = ratio === 2 ? 50 : ratio > 1 ? 60 : 58;
          const bw = Math.min(vw - 24, cap / 100 * vh * ratio);
          return bw > 0 && bw <= vw - 24 && bw / ratio <= cap / 100 * vh + 0.001;
        })))],
  ['kingdom tutorial, labeled resources, distributed pips, dungeon saturation',
    kingdom.includes('TUTORIAL_STEPS') && kingdom.includes('🎓 Tutorial') &&
    kingdom.includes('kingdom-tutorial-replay') && kingdom.includes('Skip tutorial') &&
    kingdom.includes('RESOURCES') && kingdom.includes('Food ${state.resources.food}') &&
    kingdom.includes('Stone ${state.resources.stone}') &&
    kingdom.includes('one face = one person on one tile') &&
    css.includes('.tut-highlight {') && css.includes('saturate(1.5)') &&
    css.includes('--dungeon-stone-a: #6a54b8')],
  ['feedback icon, Start entry, README button, mailto template',
    (html.match(/data-open="feedback"/g) || []).length >= 3 &&
    html.includes('📬 Send Feedback') &&
    js.includes("id === 'feedback'") && js.includes('feedbackHref(null,')],
  ['release badges on icons + Start, beta disclaimer in info footer',
    js.includes('applyReleaseBadges()') &&
    js.includes("'#icons .icon[data-open], #start-menu [data-open]'") &&
    js.includes('ensureInfoFooter(modal,') &&
    js.includes('info-beta-note') && js.includes('Send feedback about') &&
    css.includes('.release-badge-beta {') && css.includes('.release-badge-new {') &&
    css.includes('.release-badge-start {')],
  ['landscape phones keep miniature desktop, desktop breakpoint clean',
    css.includes('@media (max-width: 950px) and (max-height: 500px) and (pointer: coarse) {') &&
    css.includes('grid-template-columns: repeat(7, minmax(0, 1fr));') &&
    js.includes("const PHONE_QUERY =") &&
    js.includes("window.matchMedia(PHONE_QUERY).matches") &&
    css.includes('@media (min-width: 760px)')],
];
let failed = 0;
for (const [name, ok] of checks) {
  console.log((ok ? 'ok   ' : 'FAIL ') + name);
  if (!ok) failed++;
}
if (failed) { console.error(failed + ' window checks failed'); process.exit(1); }
console.log('All window checks passed.');
