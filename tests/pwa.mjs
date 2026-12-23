// PWA checks: manifest is valid and installable-shaped, icons exist at
// their declared sizes, the service worker precaches exactly files that
// exist (app shell + all games), update strategy is network-first HTML /
// cache-first versioned assets, and install UI + registration are wired.
import { existsSync, readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = rel => readFileSync(new URL(rel, root), 'utf8');
const html = read('index.html');
const js = read('app.js');
const sw = read('sw.js');
const manifest = JSON.parse(read('manifest.webmanifest'));

function pngSize(rel) {
  const buf = readFileSync(new URL(rel, root));
  const signature = [137, 80, 78, 71, 13, 10, 26, 10];
  if (!signature.every((byte, i) => buf[i] === byte)) return null;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

const versionMatch = html.match(/styles\.css\?v=([\w-]+)/);
const version = versionMatch && versionMatch[1];
const shellEntries = [...sw.matchAll(/'(\.\/[^']*)'|`(\.\/[^`]*)`/g)]
  .map(m => (m[1] || m[2]).replace('${ASSET_VERSION}', version));
const precache = shellEntries.filter(entry =>
  entry === './' || entry.includes('.') || entry.includes('?v='));

const checks = [
  ['manifest names the app', manifest.name === 'Game Portal' &&
    manifest.short_name === 'Game Portal'],
  ['manifest is standalone with relative start/scope',
    manifest.display === 'standalone' && manifest.start_url === './' &&
    manifest.scope === './' && manifest.id === './'],
  ['manifest theme/background colors set',
    /^#[0-9a-f]{6}$/i.test(manifest.theme_color) &&
    /^#[0-9a-f]{6}$/i.test(manifest.background_color)],
  ['manifest has 192 + 512 + maskable icons',
    manifest.icons.some(i => i.sizes === '192x192') &&
    manifest.icons.some(i => i.sizes === '512x512' && i.purpose === 'any') &&
    manifest.icons.some(i => i.sizes === '512x512' && i.purpose === 'maskable')],
  ['every manifest icon exists at its declared size',
    manifest.icons.every(icon => {
      if (!existsSync(new URL(icon.src, root))) return false;
      const [w, h] = icon.sizes.split('x').map(Number);
      const actual = pngSize(icon.src);
      return actual && actual.width === w && actual.height === h;
    })],
  ['apple touch icon exists at 180x180',
    (() => { const s = pngSize('icons/apple-touch-icon.png');
      return s && s.width === 180 && s.height === 180; })()],
  ['index links manifest, theme color, and touch icon',
    html.includes('<link rel="manifest" href="manifest.webmanifest">') &&
    html.includes('<meta name="theme-color" content="#160a33">') &&
    html.includes('rel="apple-touch-icon" href="icons/apple-touch-icon.png"') &&
    html.includes('name="mobile-web-app-capable" content="yes"')],
  ['link preview meta: absolute OG/Twitter image, url, title',
    html.includes('<meta property="og:title" content="Game Portal">') &&
    html.includes('<meta property="og:url" content="https://davidedelstein.github.io/retro-game-portal/">') &&
    html.includes('<meta property="og:image" content="https://davidedelstein.github.io/retro-game-portal/icons/icon-512.png">') &&
    html.includes('<meta name="twitter:card" content="summary">') &&
    html.includes('<meta name="twitter:image" content="https://davidedelstein.github.io/retro-game-portal/icons/icon-512.png">') &&
    existsSync(new URL('icons/icon-512.png', root))],
  ['asset version consistent across html, app imports, and SW',
    !!version && html.includes(`app.js?v=${version}`) &&
    ['rover', 'lightsout', 'runner', 'dungeon', 'kingdom', 'breaker', 'missile'].every(game =>
      js.includes(`games/${game}.js?v=${version}`)) &&
    sw.includes(`const ASSET_VERSION = '${version}';`)],
  ['SW precaches shell, manifest, styles, app, and all games',
    ['./', './index.html', './manifest.webmanifest',
     `./styles.css?v=${version}`, `./app.js?v=${version}`,
     `./persistence.js?v=${version}`, `./release.js?v=${version}`,
     `./games/rover.js?v=${version}`, `./games/lightsout.js?v=${version}`,
     `./games/runner.js?v=${version}`, `./games/dungeon.js?v=${version}`,
     `./games/kingdom.js?v=${version}`, `./games/breaker.js?v=${version}`,
     `./games/missile.js?v=${version}`,
     './icons/icon-192.png', './icons/icon-512.png',
     './icons/icon-maskable-512.png']
      .every(entry => precache.includes(entry))],
  ['every precached file exists on disk',
    precache.every(entry => {
      const path = entry.replace(/^\.\//, '').split('?')[0];
      return path === '' || existsSync(new URL(path, root));
    })],
  ['SW cache name is versioned and old caches are deleted',
    sw.includes('const CACHE_NAME = `game-portal-${ASSET_VERSION}`;') &&
    sw.includes("key.startsWith('game-portal-') && key !== CACHE_NAME") &&
    sw.includes('caches.delete(key)')],
  ['SW installs precache and activates promptly',
    sw.includes('cache.addAll(APP_SHELL)') &&
    sw.includes('self.skipWaiting()') &&
    sw.includes('self.clients.claim()')],
  ['HTML is network-first with cached-shell offline fallback',
    sw.includes("request.mode === 'navigate'") &&
    sw.includes('event.respondWith(networkFirst(request))') &&
    sw.includes("cache.match('./index.html')")],
  ['versioned assets are cache-first',
    sw.includes("url.searchParams.has('v')") &&
    sw.includes('event.respondWith(cacheFirst(request))')],
  ['manifest/icons are stale-while-revalidate',
    sw.includes('event.respondWith(staleWhileRevalidate(request, event))')],
  ['SW only handles same-origin GET requests',
    sw.includes("request.method !== 'GET'") &&
    sw.includes('url.origin !== self.location.origin')],
  ['app registers the service worker at root scope',
    js.includes("'serviceWorker' in navigator") &&
    js.includes("new URL('./sw.js', document.baseURI)") &&
    js.includes("{ scope: './' }")],
  ['install prompt is captured for Start/README buttons',
    js.includes("window.addEventListener('beforeinstallprompt'") &&
    js.includes('deferredInstallPrompt = event;') &&
    js.includes('await promptEvent.prompt();') &&
    js.includes("window.addEventListener('appinstalled'")],
  ['install buttons exist in Start menu and README window',
    html.includes('id="start-install-btn"') &&
    html.includes('id="readme-install-btn"') &&
    js.includes("getElementById('start-install-btn')") &&
    js.includes("getElementById('readme-install-btn')")],
  ['fallback install instructions cover desktop, Android, iOS',
    html.includes('install icon at the right end of the address bar') &&
    html.includes('>Android</span><span>Chrome') && html.includes('Install app') &&
    html.includes('Add to Home Screen')],
  ['installed app hides install UI and says offline-ready',
    js.includes("matchMedia('(display-mode: standalone)')") &&
    js.includes('btn.hidden = installed;') &&
    html.includes('plays offline after the first load')],
];

let failed = 0;
for (const [name, ok] of checks) {
  if (!ok) { console.error(`FAIL: ${name}`); failed++; }
}
if (failed) {
  console.error(`${failed} PWA check(s) failed.`);
  process.exit(1);
}
console.log(`All PWA checks passed (${checks.length}).`);
