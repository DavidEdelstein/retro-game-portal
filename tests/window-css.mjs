// Static checks: windows must stay above the taskbar and scroll internally.
import { readFileSync } from 'node:fs';
const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
const js = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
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
];
let failed = 0;
for (const [name, ok] of checks) {
  console.log((ok ? 'ok   ' : 'FAIL ') + name);
  if (!ok) failed++;
}
if (failed) { console.error(failed + ' window checks failed'); process.exit(1); }
console.log('All window checks passed.');
