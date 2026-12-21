// Static checks: windows must stay above the taskbar, scroll internally,
// and fit their full content height on every open (first open and reopen,
// for every window). Also covers player removal and the music loop wiring.
import { readFileSync } from 'node:fs';
const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
const js = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const openWindowAt = js.indexOf('function openWindow');
const placeAt = js.indexOf('placeWindow(win);', openWindowAt);
const checks = [
  ['taskbar height variable', css.includes('--taskbar-h: 52px')],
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
  ['rover keeps its larger desired height up to 780',
    js.includes("const desiredH = win.id === 'win-rover' ? 780 : naturalH;")],
  ['fit-on-open skips phone and maximized windows',
    js.includes("if (win.hidden || isPhone() || win.classList.contains('maximized')) return;")],
  ['fit-on-open clamps top so window stays above taskbar',
    js.includes('Math.max(WIN_MARGIN, areaH - height - WIN_MARGIN)')],
  ['every window exists and opens through the same fit path',
    ['win-rover', 'win-lights', 'win-runner', 'win-leaderboard', 'win-players', 'win-about']
      .every(id => html.includes(`id="${id}"`)) &&
    placeAt > openWindowAt],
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
  ['remove re-renders leaderboard when it exists',
    js.includes("if (windows.get('leaderboard')) renderLeaderboard();")],
  // Music: synthesized loop, lookahead scheduler, clean stop.
  ['music is a 96 BPM four-chord loop',
    js.includes('const MUSIC_BPM = 96;') &&
    ['Am9', 'Fmaj7', 'Cmaj7', 'G6'].every(name => js.includes(`name: '${name}'`))],
  ['music uses a lookahead scheduler',
    js.includes('state.timer = setInterval(scheduler, 25);') &&
    js.includes('while (state.nextTime < ctx.currentTime + 0.12)')],
  ['music master gain is capped at 0.5',
    js.includes('exponentialRampToValueAtTime(0.5, ctx.currentTime + 0.4)')],
  ['music stop clears the scheduler and ramps down',
    js.includes('if (state.timer) clearInterval(state.timer);') &&
    js.includes('state.master.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);')],
  ['music button label and pressed state are explicit',
    js.includes("'🔇 Music off'") && js.includes("'🔊 Music on'") &&
    html.includes('id="music-btn" title="Turn music on" aria-pressed="false"')],
];
let failed = 0;
for (const [name, ok] of checks) {
  console.log((ok ? 'ok   ' : 'FAIL ') + name);
  if (!ok) failed++;
}
if (failed) { console.error(failed + ' window checks failed'); process.exit(1); }
console.log('All window checks passed.');
