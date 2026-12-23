// Game Portal shell: windows, profiles, leaderboard, sound.
import { mountRover, LEVELS } from './games/rover.js?v=20261223-backup-share';
import { mountLightsOut, LANES } from './games/lightsout.js?v=20261223-backup-share';
import { mountRunner, MECHANICS, LANES as RUNNER_LANES, boardKey } from './games/runner.js?v=20261223-backup-share';
import { mountDungeon, FLOORS } from './games/dungeon.js?v=20261223-backup-share';
import { mountKingdom, SCENARIOS, DIFFICULTIES, boardKey as kingdomKey } from './games/kingdom.js?v=20261223-backup-share';
import { mountBreaker, LEVELS as BREAKER_LEVELS } from './games/breaker.js?v=20261223-backup-share';
import { mountMissile, LANES as MISSILE_LANES } from './games/missile.js?v=20261223-backup-share';

import { migrateStore, freshStore, makeBackup, backupFilename,
  backupShareCandidates, backupReminderDue, BACKUP_SNOOZE_DAYS,
  backupToCode, parseBackup, mergeStores } from './persistence.js?v=20261223-backup-share';

// Visible build number (Backup + README windows). Version scheme
// (David, Dec 23): small fixes take a decimal (1.1, 1.2, ...), a
// major feature/overhaul takes the next full number. Bump this in
// the same edit as the asset/SW version so a screenshot identifies
// the build a phone is actually running.
const BUILD_NUMBER = 'v1.1';
import { GAME_RELEASES, BETA_NOTE, releaseBadge, feedbackHref }
  from './release.js?v=20261223-backup-share';

const STORE_KEY = 'retro-game-portal.v1';
const COLORS = ['#c0392b', '#2471a3', '#1e8449', '#7d3c98', '#b7950b', '#ca6f1e', '#117a65', '#922b21'];

let store = load();
function load() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.profiles)) {
        // Schema migration preserves every existing field/slice and
        // only initializes slices for games added since; progress is
        // never reset by an update.
        const migrated = migrateStore(parsed);
        if (JSON.stringify(migrated) !== raw)
          try { localStorage.setItem(STORE_KEY, JSON.stringify(migrated)); }
          catch (e) { /* storage unavailable */ }
        return migrated;
      }
    }
  } catch (e) { /* fall through to fresh store */ }
  return freshStore();
}
function save() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch (e) { /* storage unavailable */ }
}
function currentProfile() {
  return store.profiles.find(p => p.id === store.currentId) || null;
}
function gameStars(profile, game) {
  return Object.values((profile.stars || {})[game] || {}).reduce((a, b) => a + b, 0);
}
function totalStars(profile) {
  return gameStars(profile, 'rover') + gameStars(profile, 'lights') +
    gameStars(profile, 'runner') + gameStars(profile, 'dungeon') +
    gameStars(profile, 'kingdom') + gameStars(profile, 'breaker') +
    gameStars(profile, 'missile');
}

// ---------- Installable PWA (offline after first load) ----------
// The service worker precaches the app shell and all seven games.
// HTML is network-first there, so updates are never stuck behind a
// stale cached index; versioned assets are cache-first.
let deferredInstallPrompt = null;
function isInstalledApp() {
  return window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true;
}
function updateInstallUI(message = '') {
  const installed = isInstalledApp();
  document.querySelectorAll('.install-btn').forEach(btn => {
    btn.hidden = installed;
    btn.textContent = deferredInstallPrompt
      ? '⬇ Install app' : '⬇ Install app — how';
  });
  const hint = document.getElementById('start-install-hint');
  if (hint) hint.hidden = installed;
  const status = document.getElementById('readme-install-status');
  if (status) status.textContent = installed
    ? 'Game Portal is installed on this device and plays offline.'
    : message;
}
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault(); // offer install from Start/README instead
  deferredInstallPrompt = event;
  updateInstallUI();
});
window.addEventListener('appinstalled', () => {
  deferredInstallPrompt = null;
  updateInstallUI();
});
async function handleInstallClick(fromStartMenu) {
  if (isInstalledApp()) { updateInstallUI(); return; }
  if (deferredInstallPrompt) {
    const promptEvent = deferredInstallPrompt;
    deferredInstallPrompt = null;
    await promptEvent.prompt();
    const choice = await promptEvent.userChoice;
    updateInstallUI(choice && choice.outcome === 'accepted'
      ? 'Installing Game Portal…' :
      'Install dismissed. The browser install icon/menu still works.');
    return;
  }
  // No prompt event (Safari, Firefox, already offered, or criteria not
  // met yet): show the per-platform instructions in the README window.
  if (fromStartMenu) openWindow('about');
  updateInstallUI('Use your browser install icon/menu — steps are right here.');
}
document.getElementById('start-install-btn')
  .addEventListener('click', () => handleInstallClick(true));
document.getElementById('readme-install-btn')
  .addEventListener('click', () => handleInstallClick(false));
// Update flow: when a new service worker takes over, offer a reload.
// Reloading only re-reads localStorage — names, stars, and bests are
// untouched (the service worker caches files, never progress, and
// nothing here clears storage).
let updateToastShown = false;
function showUpdateToast() {
  if (updateToastShown) return;
  updateToastShown = true;
  const toast = document.createElement('div');
  toast.className = 'update-toast';
  toast.setAttribute('role', 'status');
  toast.innerHTML = '<span><b>New version ready.</b> ' +
    'Reloading keeps every player, star, and best.</span>' +
    '<button type="button" class="primary update-reload">Reload</button>' +
    '<button type="button" class="update-later">Later</button>';
  toast.querySelector('.update-reload').onclick = () => {
    save(); // flush progress before the reload, belt and braces
    window.location.reload();
  };
  toast.querySelector('.update-later').onclick = () => {
    toast.remove();
    updateToastShown = false;
  };
  document.body.appendChild(toast);
}
if ('serviceWorker' in navigator) {
  const hadController = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController) showUpdateToast(); // an update, not first install
  });
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register(new URL('./sw.js', document.baseURI), { scope: './' })
      .then(registration => {
        registration.update();
        registration.addEventListener('updatefound', () => {
          const installing = registration.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed' &&
                navigator.serviceWorker.controller) showUpdateToast();
          });
        });
        // Long sessions still notice new builds.
        setInterval(() => registration.update(), 60 * 60 * 1000);
        document.addEventListener('visibilitychange', () => {
          if (!document.hidden) registration.update();
        });
      })
      .catch(() => { /* offline play is a bonus; portal still runs */ });
  });
}

// ---------- Themes (live lab: switch instantly, choice persisted) ----------
const THEMES = [
  { id: 'vaporwave', name: 'Vaporwave Sunset',
    vibe: 'Sunset gradient, chrome title, candy neon. The current look.',
    music: 'Sunset Drive · dreamy pads + arpeggio · 96 BPM' },
  { id: 'sleek', name: 'Sleek Neon',
    vibe: 'Deep slate city grid, glass panels, diagonal light streaks. Grown-up.',
    music: 'Neon Glide · four-on-the-floor synthwave · 104 BPM' },
  { id: 'terminal', name: 'Exapunks Terminal',
    vibe: 'Charcoal code panels: phosphor green, amber, glyph columns, sharp corners.',
    music: 'Phosphor Drift · half-time industrial ambient · 76 BPM' },
  { id: 'arcade', name: 'Arcade Cabinet',
    vibe: 'Black cabinet starfield, marquee stripes, confetti pixels, primary neon.',
    music: 'Cabinet Groove · swung synth-funk · 112 BPM' },
  { id: 'cyberdeck', name: 'Cyberdeck',
    vibe: 'Modern hacker deck: black glass, portal ring, HUD brackets, clipped corners.',
    music: 'Blackglass Pulse · deep dotted pulse · 100 BPM' },
  { id: 'retro', name: 'Retro Desktop',
    vibe: 'Fun retro OS: gray beveled windows, navy title bars, teal wallpaper, retrowave accents.',
    music: 'Desktop Keys · swung electric-piano groove · 82 BPM' },
  { id: 'space', name: 'Space Station',
    vibe: 'Dark hull panels, rivets and seams, orange accents, starfield viewport.',
    music: 'Orbital · slow drifting pads, almost no drums · 72 BPM' },
  { id: 'dungeon', name: 'Dungeon',
    vibe: 'Dark stone, torchlight amber glow, parchment panels, a touch of fantasy serif.',
    music: 'Torchlight Waltz · plucked 3/4 · 96 BPM' },
  { id: 'ocean', name: 'Deep Ocean',
    vibe: 'Blue glass, bubbles and light rays, teal and coral accents.',
    music: 'Slow Tide · rolling 6/8 water arp · 78 BPM' },
  { id: 'ink', name: 'Monochrome Ink',
    vibe: 'Black, white, and gray. Minimal, strong contrast, one red accent.',
    music: 'White Space · sparse piano-like notes · 66 BPM' },
  { id: 'pixel', name: 'Pixel',
    vibe: 'Classy pixel geometry: navy grid, sharp corners, hard shadows, limited palette.',
    music: 'Pixel Rain · bright soft arp run · 116 BPM' },
  { id: 'synthwave', name: 'Synthwave Night Drive',
    vibe: 'Midnight highway: chrome title, neon edge lines, dark glass. Vaporwave after dark.',
    music: 'Midnight Highway · pulsing bass, gated pads · 102 BPM' },
];
const DEFAULT_THEME = 'vaporwave';
function currentTheme() {
  return THEMES.some(t => t.id === store.theme) ? store.theme : DEFAULT_THEME;
}
function applyTheme(id, announce = true) {
  const theme = THEMES.some(t => t.id === id) ? id : DEFAULT_THEME;
  const changed = theme !== store.theme;
  store.theme = theme;
  document.documentElement.dataset.theme = theme;
  if (typeof runnerApi !== 'undefined' && runnerApi) runnerApi.repaint();
  if (typeof breakerApi !== 'undefined' && breakerApi) breakerApi.repaint();
  if (typeof missileApi !== 'undefined' && missileApi) missileApi.repaint();
  save();
  // In Follow-theme mode, playing music switches with the look. A pinned
  // track is David's explicit pick, so theme changes never override it.
  // stopMusic ramps the old graph down and clears its scheduler first,
  // so tracks never stack. Muted stays muted.
  if (changed && musicMode() === 'follow' && !store.muted && music) {
    stopMusic(); startMusic(theme);
  }
  if (changed) { updateMusicBtn(); renderMusic(); }
  if (announce) beep('tap');
  return theme;
}
function renderThemes() {
  const root = document.getElementById('themes-root');
  const active = currentTheme();
  root.innerHTML = `
    <p>Tap a theme and the whole portal changes instantly — desktop, windows,
    taskbar, and Rover. Your choice is remembered on this device. Compare
    them live, then keep the one that feels right. Music follows the theme
    by default; open <b>Music</b> to pin any track instead.</p>
    <div class="theme-grid"></div>
    <button type="button" class="theme-cycle">↻ Next theme</button>`;
  const grid = root.querySelector('.theme-grid');
  THEMES.forEach(t => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'theme-card' + (t.id === active ? ' selected' : '');
    card.dataset.themeCard = t.id;
    card.setAttribute('aria-pressed', String(t.id === active));
    card.innerHTML = `
      <span class="theme-swatch sw-${t.id}" aria-hidden="true">
        <span class="sw-bar"></span><span class="sw-dot"></span><span class="sw-dot"></span><span class="sw-dot"></span>
      </span>
      <span class="theme-name">${t.name}${t.id === active ? ' ✓' : ''}</span>
      <span class="theme-vibe">${t.vibe}</span>
      <span class="theme-music">♪ ${t.music}</span>`;
    card.onclick = () => { applyTheme(t.id); renderThemes(); };
    grid.appendChild(card);
  });
  root.querySelector('.theme-cycle').onclick = () => {
    const next = THEMES[(THEMES.findIndex(t => t.id === currentTheme()) + 1) % THEMES.length];
    applyTheme(next.id);
    renderThemes();
  };
}

// ---------- Sound (WebAudio, starts only after a user tap) ----------
let audioCtx = null;
function ensureAudio() {
  try {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      audioCtx = new AC();
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  } catch (e) { return null; }
}
function tone(freq, dur = 0.12, type = 'square', gain = 0.04) {
  if (store.muted) return;
  const ctx = ensureAudio();
  if (!ctx) return;
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = type; osc.frequency.value = freq;
  g.gain.setValueAtTime(gain, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
  osc.connect(g); g.connect(ctx.destination);
  osc.start(); osc.stop(ctx.currentTime + dur);
}
function beep(kind) {
  // Soft synthesized pops/clicks only — warm triangle/sine, never buzzy.
  if (kind === 'win') { tone(523, .16, 'triangle', .05); setTimeout(() => tone(659, .16, 'triangle', .05), 120); setTimeout(() => tone(784, .26, 'triangle', .055), 240); }
  else if (kind === 'bump') tone(140, .2, 'triangle', .06);
  else if (kind === 'pop-on') tone(560, .09, 'triangle', .045);
  else if (kind === 'pop-off') tone(340, .09, 'sine', .04);
  else if (kind === 'hint') tone(740, .14, 'sine', .04);
  else tone(660, .06, 'triangle', .03);
}


// ---------- Music picker: follow the theme, or pin a track ----------
// Track ids match theme ids (each theme's home track), but playback is
// independent: Follow-theme is the default; pinning a song keeps it
// playing across theme changes until Follow theme is chosen again.
const TRACK_INFO = [
  { id: 'vaporwave', title: 'Sunset Drive', vibe: 'Dreamy pads, plucky arp, soft backbeat' },
  { id: 'sleek', title: 'Neon Glide', vibe: 'Driving four-on-the-floor, pulsing bass, descending arp' },
  { id: 'terminal', title: 'Phosphor Drift', vibe: 'Half-time industrial wash, sparse high notes' },
  { id: 'arcade', title: 'Cabinet Groove', vibe: 'Swung synth-funk, syncopated bass and key stabs' },
  { id: 'cyberdeck', title: 'Blackglass Pulse', vibe: 'Deep dotted sub pulse, tense sparse motif' },
  { id: 'retro', title: 'Desktop Keys', vibe: 'Swung electric-piano chords, walking bass' },
  { id: 'space', title: 'Orbital', vibe: 'Very slow drifting pads, almost no drums' },
  { id: 'dungeon', title: 'Torchlight Waltz', vibe: 'Plucked folk line in 3/4, frame-drum downbeat' },
  { id: 'ocean', title: 'Slow Tide', vibe: 'Rolling 6/8 wave arp, bubbles, long space' },
  { id: 'ink', title: 'White Space', vibe: 'Sparse piano-like notes and silence, no drums' },
  { id: 'pixel', title: 'Pixel Rain', vibe: 'Bright soft arp run over a light four-beat' },
  { id: 'synthwave', title: 'Midnight Highway', vibe: 'Pulsing octave bass, gated pads, sparse neon lead' },
];
function musicMode() {
  return store.musicMode === 'pinned' &&
    TRACK_INFO.some(t => t.id === store.musicTrack) ? 'pinned' : 'follow';
}
function selectedTrackId() {
  return musicMode() === 'pinned' ? store.musicTrack : currentTheme();
}
function trackInfo(id) {
  return TRACK_INFO.find(t => t.id === id) || TRACK_INFO[0];
}
function themeName(id) {
  return (THEMES.find(t => t.id === id) || THEMES[0]).name;
}
function nowPlayingId() {
  return music && !store.muted ? music.trackId : null;
}
function playTrack(id) {
  // Tapping a track pins it and plays it now, unmuting if needed.
  store.musicMode = 'pinned';
  store.musicTrack = trackInfo(id).id;
  store.muted = false;
  save();
  if (!music || music.trackId !== store.musicTrack) {
    stopMusic();
    startMusic(store.musicTrack);
  }
  updateMusicBtn();
  renderMusic();
}
function followThemeMusic() {
  store.musicMode = 'follow';
  save();
  if (!store.muted && music && music.trackId !== currentTheme()) {
    stopMusic();
    startMusic(currentTheme());
  }
  updateMusicBtn();
  renderMusic();
}
function renderMusic() {
  const root = document.getElementById('music-root');
  if (!root) return;
  const mode = musicMode();
  const selected = selectedTrackId();
  const playing = nowPlayingId();
  const shown = trackInfo(playing || selected);
  root.innerHTML = `
    <div class="music-now">
      <span class="music-now-label">${playing ? '♪ Now playing' : '♪ Paused'}</span>
      <b>${shown.title}</b>
      <span>${shown.vibe} · ${TRACKS[shown.id].bpm} BPM</span>
      <span class="music-mode-note">${mode === 'pinned'
        ? 'Pinned track — theme changes will not switch the music.'
        : `Following the theme — ${themeName(currentTheme())} plays its home track.`}</span>
    </div>
    <div class="music-controls">
      <button type="button" class="music-play">${store.muted ? '▶ Play' : '❚❚ Pause'}</button>
      <button type="button" class="music-follow${mode === 'follow' ? ' selected' : ''}"
        aria-pressed="${mode === 'follow'}">↻ Follow theme</button>
    </div>
    <p class="music-help">Tap any track to pin it and hear it now. It stays
    pinned across themes until you choose Follow theme.</p>
    <div class="track-list" role="list" aria-label="Music tracks"></div>`;
  root.querySelector('.music-play').onclick = () => {
    setMusic(store.muted);
    renderMusic();
  };
  root.querySelector('.music-follow').onclick = followThemeMusic;
  const list = root.querySelector('.track-list');
  TRACK_INFO.forEach(info => {
    const pinned = mode === 'pinned' && store.musicTrack === info.id;
    const isPlaying = playing === info.id;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'track-row' + (pinned ? ' pinned' : '') + (isPlaying ? ' playing' : '');
    b.dataset.track = info.id;
    b.setAttribute('aria-pressed', String(pinned));
    b.innerHTML = `
      <span class="track-main"><b>${info.title}</b><span>${info.vibe}</span></span>
      <span class="track-meta"><span class="track-theme">${themeName(info.id)}</span>
      <span>${TRACKS[info.id].bpm} BPM</span>
      ${isPlaying ? '<span class="track-badge">♪ Playing</span>' : ''}
      ${pinned ? '<span class="track-badge">📌 Pinned</span>' : ''}</span>`;
    b.onclick = () => playTrack(info.id);
    list.appendChild(b);
  });
}

// Per-theme synthesized tracks: one engine, twelve track definitions.
// Each track sets tempo, chords (bass root, pad notes, arp/lead line),
// voice character, delay space, and a step-pattern style. No audio
// files; everything is oscillators plus one generated noise buffer.
// 16 steps per bar, 4 bars per loop.
const TRACKS = {
  vaporwave: { // Sunset Drive: dreamy pads + plucky arp, soft backbeat
    bpm: 96, style: 'dreamy', meter: '4/4', rhythm: 'backbeat', stepsPerBar: 16, swing: 0,
    delay: { wet: 0.18, feedback: 0.35, filter: 2400 },
    pad: { type: 'triangle', filter: 950, gain: 0.055, attack: 0.9, detune: 6, send: 0.35 },
    arp: { type: 'triangle', gain: 0.05, send: 0.7, shimmer: true },
    bass: { type: 'sine', filter: 520, gain: 0.14 },
    chords: [
      { name: 'Am9',   bass: 45, pad: [57, 60, 64, 67], arp: [69, 72, 76, 79, 83, 79, 76, 72] },
      { name: 'Fmaj7', bass: 41, pad: [53, 57, 60, 64], arp: [65, 69, 72, 76, 79, 76, 72, 69] },
      { name: 'Cmaj7', bass: 36, pad: [52, 59, 64, 67], arp: [72, 76, 79, 83, 84, 83, 79, 76] },
      { name: 'G6',    bass: 43, pad: [55, 59, 62, 64], arp: [67, 71, 74, 76, 79, 76, 74, 71] },
    ],
  },
  sleek: { // Neon Glide: Eb major, four-on-the-floor, eighth-note bass pulse
    bpm: 104, style: 'glide', meter: '4/4', rhythm: 'four-floor', stepsPerBar: 16, swing: 0,
    delay: { wet: 0.16, feedback: 0.34, filter: 2300 },
    pad: { type: 'triangle', filter: 1250, gain: 0.042, attack: 0.45, detune: 6, send: 0.32 },
    arp: { type: 'triangle', filter: 2000, gain: 0.022, attack: 0.015, send: 0.65, shimmer: true },
    bass: { type: 'triangle', filter: 680, gain: 0.11 },
    chords: [
      { name: 'Ebmaj7', bass: 39, pad: [51, 55, 58, 62], arp: [75, 70, 67, 63, 67, 70, 75, 79] },
      { name: 'Cm9',    bass: 36, pad: [55, 60, 63, 67], arp: [79, 75, 72, 67, 63, 67, 72, 75] },
      { name: 'Abmaj7', bass: 44, pad: [56, 60, 63, 67], arp: [80, 77, 75, 72, 68, 72, 75, 77] },
      { name: 'Bb6',    bass: 46, pad: [58, 62, 65, 67], arp: [82, 79, 77, 74, 70, 74, 77, 79] },
    ],
  },
  terminal: { // Phosphor Drift: D minor, half-time, no snare, sparse motif
    bpm: 76, style: 'ambient', meter: '4/4', rhythm: 'half-time', stepsPerBar: 16, swing: 0,
    delay: { wet: 0.28, feedback: 0.5, filter: 1500 },
    pad: { type: 'triangle', filter: 650, gain: 0.05, attack: 2.0, detune: 10, send: 0.55 },
    arp: { type: 'sine', filter: 1300, gain: 0.02, attack: 0.05, send: 0.95, shimmer: false },
    bass: { type: 'sine', filter: 300, gain: 0.13 },
    chords: [
      { name: 'Dm9',   bass: 38, pad: [57, 60, 64, 65], arp: [77, 74, 69, 81, 76, 72, 69, 65] },
      { name: 'Bbmaj7', bass: 34, pad: [53, 57, 58, 62], arp: [74, 70, 65, 77, 72, 69, 65, 62] },
      { name: 'Fmaj7', bass: 41, pad: [53, 57, 60, 64], arp: [76, 72, 69, 79, 76, 72, 69, 65] },
      { name: 'A7sus4', bass: 45, pad: [55, 57, 61, 64], arp: [76, 73, 69, 81, 76, 73, 69, 64] },
    ],
  },
  arcade: { // Cabinet Groove: swung synth-funk, syncopated bass, key stabs
    bpm: 112, style: 'funk', meter: '4/4', rhythm: 'swung-funk', stepsPerBar: 16, swing: 0.12,
    delay: { wet: 0.13, feedback: 0.3, filter: 2500 },
    pad: { type: 'triangle', filter: 1600, gain: 0.03, attack: 0.1, detune: 4, send: 0.25 },
    arp: { type: 'triangle', filter: 2300, gain: 0.024, attack: 0.01, send: 0.5, shimmer: false },
    bass: { type: 'triangle', filter: 720, gain: 0.14 },
    chords: [
      { name: 'Dm9',  bass: 38, pad: [57, 60, 64, 67], arp: [69, 72, 76, 79, 76, 72, 69, 65] },
      { name: 'G9',   bass: 43, pad: [55, 59, 62, 65], arp: [71, 74, 77, 79, 77, 74, 71, 67] },
      { name: 'Cmaj9', bass: 36, pad: [52, 59, 62, 64], arp: [72, 76, 79, 83, 79, 76, 72, 69] },
      { name: 'Am9',  bass: 45, pad: [57, 60, 64, 67], arp: [69, 72, 76, 79, 76, 72, 69, 64] },
    ],
  },
  cyberdeck: { // Blackglass Pulse: F# minor, dotted sub pulse, tense motif
    bpm: 100, style: 'pulse', meter: '4/4', rhythm: 'dotted-pulse', stepsPerBar: 16, swing: 0,
    delay: { wet: 0.26, feedback: 0.48, filter: 1600 },
    pad: { type: 'triangle', filter: 520, gain: 0.046, attack: 1.2, detune: 8, send: 0.5 },
    arp: { type: 'sine', filter: 1450, gain: 0.027, attack: 0.03, send: 0.95, shimmer: true },
    bass: { type: 'sine', filter: 260, gain: 0.18 },
    chords: [
      { name: 'F#m9',  bass: 30, pad: [54, 57, 61, 64], arp: [66, 73, 69, 76, 73, 69, 66, 61] },
      { name: 'Dmaj7', bass: 38, pad: [54, 57, 61, 62], arp: [66, 73, 69, 74, 73, 69, 66, 62] },
      { name: 'Bm9',   bass: 35, pad: [54, 57, 61, 64], arp: [71, 74, 78, 81, 78, 74, 71, 66] },
      { name: 'C#m7',  bass: 37, pad: [52, 56, 59, 61], arp: [68, 71, 76, 80, 76, 71, 68, 64] },
    ],
  },
  retro: { // Desktop Keys: F major, swung electric piano, walking bass
    bpm: 82, style: 'retrokeys', meter: '4/4', rhythm: 'swung-keys', stepsPerBar: 16, swing: 0.1,
    delay: { wet: 0.15, feedback: 0.32, filter: 2100 },
    pad: { type: 'triangle', filter: 1250, gain: 0.038, attack: 0.3, detune: 5, send: 0.3 },
    arp: { type: 'triangle', filter: 2050, gain: 0.026, attack: 0.012, send: 0.55, shimmer: true },
    bass: { type: 'triangle', filter: 600, gain: 0.12 },
    chords: [
      { name: 'Fmaj7', bass: 41, pad: [53, 57, 60, 64], arp: [72, 69, 65, 76, 72, 69, 65, 60] },
      { name: 'Dm7',   bass: 38, pad: [53, 57, 60, 62], arp: [69, 72, 74, 77, 74, 72, 69, 65] },
      { name: 'Bbmaj7', bass: 34, pad: [53, 57, 58, 62], arp: [70, 74, 77, 81, 77, 74, 70, 65] },
      { name: 'C6',    bass: 36, pad: [52, 55, 60, 64], arp: [72, 76, 79, 81, 79, 76, 72, 67] },
    ],
  },
  space: { // Orbital: B major, very slow pads, no drum kit
    bpm: 72, style: 'orbit', meter: '4/4', rhythm: 'drifting', stepsPerBar: 16, swing: 0,
    delay: { wet: 0.34, feedback: 0.56, filter: 1450 },
    pad: { type: 'triangle', filter: 580, gain: 0.052, attack: 2.2, detune: 9, send: 0.6 },
    arp: { type: 'sine', filter: 1550, gain: 0.021, attack: 0.05, send: 0.95, shimmer: true },
    bass: { type: 'sine', filter: 280, gain: 0.15 },
    chords: [
      { name: 'Bmaj7', bass: 35, pad: [51, 54, 58, 63], arp: [75, 78, 82, 78, 75, 70, 66, 63] },
      { name: 'G#m9',  bass: 32, pad: [51, 54, 58, 63], arp: [75, 78, 82, 86, 82, 78, 75, 70] },
      { name: 'Emaj7', bass: 40, pad: [52, 56, 59, 63], arp: [76, 80, 83, 87, 83, 80, 76, 71] },
      { name: 'F#6',   bass: 42, pad: [54, 58, 61, 63], arp: [78, 82, 85, 87, 85, 82, 78, 73] },
    ],
  },
  dungeon: { // Torchlight Waltz: D dorian, plucked 3/4, frame-drum downbeat
    bpm: 96, style: 'quest', meter: '3/4', rhythm: 'waltz', stepsPerBar: 12, swing: 0,
    delay: { wet: 0.18, feedback: 0.34, filter: 1850 },
    pad: { type: 'triangle', filter: 850, gain: 0.04, attack: 0.9, detune: 6, send: 0.38 },
    arp: { type: 'triangle', filter: 1950, gain: 0.032, attack: 0.006, send: 0.6, shimmer: false },
    bass: { type: 'triangle', filter: 520, gain: 0.13 },
    chords: [
      { name: 'Dm9',   bass: 38, pad: [57, 60, 64, 65], arp: [69, 72, 76, 74, 72, 69, 65, 62] },
      { name: 'Cadd9', bass: 36, pad: [55, 60, 62, 64], arp: [72, 76, 79, 76, 72, 67, 64, 60] },
      { name: 'Am7',   bass: 45, pad: [57, 60, 64, 67], arp: [69, 76, 79, 76, 72, 69, 64, 60] },
      { name: 'Gadd9', bass: 43, pad: [55, 59, 62, 69], arp: [71, 74, 79, 74, 71, 67, 62, 59] },
    ],
  },
  ocean: { // Slow Tide: C major in rolling 6/8, wave arp, no snare
    bpm: 78, style: 'tide', meter: '6/8', rhythm: 'rolling-6-8', stepsPerBar: 12, swing: 0,
    delay: { wet: 0.34, feedback: 0.56, filter: 1650 },
    pad: { type: 'triangle', filter: 760, gain: 0.05, attack: 2.0, detune: 9, send: 0.62 },
    arp: { type: 'sine', filter: 1750, gain: 0.024, attack: 0.03, send: 0.95, shimmer: true },
    bass: { type: 'sine', filter: 350, gain: 0.14 },
    chords: [
      { name: 'Cmaj9', bass: 36, pad: [52, 59, 62, 64], arp: [72, 76, 79, 83, 79, 76, 74, 72] },
      { name: 'Em9',   bass: 40, pad: [52, 55, 59, 66], arp: [71, 74, 79, 83, 79, 74, 71, 67] },
      { name: 'Fmaj9', bass: 41, pad: [53, 57, 60, 67], arp: [72, 76, 79, 84, 79, 76, 72, 69] },
      { name: 'G6',    bass: 43, pad: [55, 59, 62, 64], arp: [74, 79, 83, 79, 74, 71, 67, 62] },
    ],
  },
  pixel: { // Pixel Rain: G major, bright soft arp run, light four-beat
    bpm: 116, style: 'pixelarp', meter: '4/4', rhythm: 'arp-run', stepsPerBar: 16, swing: 0,
    delay: { wet: 0.17, feedback: 0.34, filter: 2300 },
    pad: { type: 'triangle', filter: 1100, gain: 0.04, attack: 0.7, detune: 5, send: 0.35 },
    arp: { type: 'triangle', filter: 2200, gain: 0.024, attack: 0.008, send: 0.6, shimmer: true },
    bass: { type: 'triangle', filter: 620, gain: 0.115 },
    chords: [
      { name: 'Gmaj7', bass: 43, pad: [55, 59, 62, 66], arp: [71, 74, 78, 83, 78, 74, 71, 67] },
      { name: 'Em9',   bass: 40, pad: [52, 55, 59, 66], arp: [71, 74, 78, 83, 78, 74, 71, 67] },
      { name: 'Cmaj7', bass: 36, pad: [52, 55, 59, 64], arp: [72, 76, 79, 83, 79, 76, 72, 67] },
      { name: 'D6',    bass: 38, pad: [54, 57, 62, 66], arp: [74, 78, 81, 86, 81, 78, 74, 69] },
    ],
  },
  ink: { // White Space: Ab major, sparse piano-like notes, no drums
    bpm: 66, style: 'ink', meter: '4/4', rhythm: 'sparse', stepsPerBar: 16, swing: 0,
    delay: { wet: 0.26, feedback: 0.46, filter: 2000 },
    pad: { type: 'sine', filter: 850, gain: 0.024, attack: 1.8, detune: 4, send: 0.45 },
    arp: { type: 'sine', filter: 2400, gain: 0.034, attack: 0.004, send: 0.7, shimmer: true },
    bass: { type: 'sine', filter: 400, gain: 0.095 },
    chords: [
      { name: 'Abmaj7', bass: 32, pad: [51, 55, 56, 60], arp: [68, 75, 72, 80, 75, 72, 68, 63] },
      { name: 'Fm7',    bass: 41, pad: [53, 56, 60, 63], arp: [68, 72, 75, 80, 75, 72, 68, 63] },
      { name: 'Dbmaj7', bass: 37, pad: [53, 56, 60, 61], arp: [73, 77, 80, 84, 80, 77, 73, 68] },
      { name: 'Eb6',    bass: 39, pad: [51, 55, 58, 60], arp: [70, 75, 79, 82, 79, 75, 70, 65] },
    ],
  },
  synthwave: { // Midnight Highway: F minor, pulsing octave bass, gated pads
    bpm: 102, style: 'nightdrive', meter: '4/4', rhythm: 'highway-pulse', stepsPerBar: 16, swing: 0,
    delay: { wet: 0.22, feedback: 0.42, filter: 1900 },
    pad: { type: 'triangle', filter: 780, gain: 0.048, attack: 0.55, detune: 7, send: 0.45 },
    arp: { type: 'triangle', filter: 2100, gain: 0.026, attack: 0.01, send: 0.8, shimmer: true },
    bass: { type: 'triangle', filter: 560, gain: 0.13 },
    chords: [
      { name: 'Fm9',    bass: 41, pad: [53, 56, 60, 63], arp: [65, 68, 72, 75, 79, 75, 72, 68] },
      { name: 'Dbmaj7', bass: 37, pad: [53, 56, 60, 61], arp: [73, 77, 80, 84, 80, 77, 73, 68] },
      { name: 'Abmaj7', bass: 44, pad: [56, 60, 63, 67], arp: [80, 77, 75, 72, 68, 72, 75, 77] },
      { name: 'Eb6',    bass: 39, pad: [51, 55, 58, 60], arp: [70, 75, 79, 82, 79, 75, 70, 65] },
    ],
  },
};
const midiHz = m => 440 * Math.pow(2, (m - 69) / 12);
let music = null; // live graph + scheduler state, or null when stopped

function startMusic(trackId = selectedTrackId()) {
  if (music) return; // never stack a second loop
  const def = TRACKS[trackId] || TRACKS[DEFAULT_THEME];
  trackId = TRACKS[trackId] ? trackId : DEFAULT_THEME;
  const stepDur = 60 / def.bpm / 4; // one 16th note at this track's tempo
  const ctx = ensureAudio();
  if (!ctx) return; // no WebAudio: fail quietly, preference still saved
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, ctx.currentTime);
  master.gain.exponentialRampToValueAtTime(0.5, ctx.currentTime + 0.4);
  const glue = ctx.createDynamicsCompressor();
  glue.threshold.value = -18; glue.ratio.value = 4;
  master.connect(glue); glue.connect(ctx.destination);
  // Dotted-eighth feedback delay as a reverb-ish space.
  const delay = ctx.createDelay(2);
  delay.delayTime.value = stepDur * 3;
  const delayFilter = ctx.createBiquadFilter();
  delayFilter.type = 'lowpass'; delayFilter.frequency.value = def.delay.filter;
  const feedback = ctx.createGain(); feedback.gain.value = def.delay.feedback;
  const wet = ctx.createGain(); wet.gain.value = def.delay.wet;
  delay.connect(delayFilter); delayFilter.connect(feedback); feedback.connect(delay);
  delay.connect(wet); wet.connect(master);
  const noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const noiseData = noiseBuf.getChannelData(0);
  for (let i = 0; i < noiseData.length; i++) noiseData[i] = Math.random() * 2 - 1;

  const state = {
    master, delay, noiseBuf, timer: null, step: 0, trackId, themeId: trackId,
    nextTime: ctx.currentTime + 0.06, sources: new Set(),
  };
  music = state;
  const track = src => {
    state.sources.add(src);
    src.onended = () => state.sources.delete(src);
    return src;
  };
  const env = (peak, t, attack, decayEnd) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, decayEnd);
    return g;
  };
  const osc = (type, freq, t, stopAt) => {
    const o = track(ctx.createOscillator());
    o.type = type; o.frequency.setValueAtTime(freq, t);
    o.start(t); o.stop(stopAt);
    return o;
  };
  const noise = (t, dur) => {
    const src = track(ctx.createBufferSource());
    src.buffer = noiseBuf; src.loop = true;
    src.start(t); src.stop(t + dur + 0.05);
    return src;
  };

  function padChord(chord, t) {
    const barDur = stepDur * (def.stepsPerBar || 16);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = def.pad.filter;
    const g = env(def.pad.gain, t, def.pad.attack, t + barDur + 0.7);
    filter.connect(g);
    g.connect(master);
    const send = ctx.createGain(); send.gain.value = def.pad.send;
    g.connect(send); send.connect(delay);
    chord.pad.forEach(m => {
      [-def.pad.detune, def.pad.detune].forEach(cents => { // detuned pair = chorus
        const o = osc(def.pad.type, midiHz(m), t, t + barDur + 0.8);
        o.detune.value = cents;
        o.connect(filter);
      });
    });
  }
  function arpNote(m, t, dur = 0.38) {
    const g = env(def.arp.gain, t, def.arp.attack || 0.005, t + dur);
    g.connect(master);
    const send = ctx.createGain(); send.gain.value = def.arp.send;
    g.connect(send); send.connect(delay);
    const note = osc(def.arp.type, midiHz(m), t, t + dur + 0.04);
    if (def.arp.filter) { // filtered arp: warm, never buzzy
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass'; filter.frequency.value = def.arp.filter;
      note.connect(filter); filter.connect(g);
    } else note.connect(g);
    if (def.arp.shimmer) {
      const shimmer = env(0.012, t, 0.005, t + dur * 0.6);
      shimmer.connect(g);
      osc('sine', midiHz(m + 12), t, t + dur * 0.65).connect(shimmer);
    }
  }
  function bassNote(m, t, dur) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = def.bass.filter;
    const g = env(def.bass.gain, t, 0.01, t + dur);
    filter.connect(g); g.connect(master);
    osc(def.bass.type, midiHz(m), t, t + dur + 0.05).connect(filter);
    if (def.bass.type === 'sine' || def.bass.type === 'triangle') {
      const body = env(0.05, t, 0.01, t + dur * 0.8);
      body.connect(filter);
      osc('triangle', midiHz(m), t, t + dur + 0.05).connect(body);
    }
  }
  function kick(t, peak) {
    const o = osc('sine', 120, t, t + 0.22);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    const g = env(peak, t, 0.002, t + 0.2); o.connect(g); g.connect(master);
  }
  function snare(t, peak = 0.07) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = 1800; filter.Q.value = 0.8;
    noise(t, 0.16).connect(filter);
    const g = env(peak, t, 0.002, t + 0.15); filter.connect(g); g.connect(master);
    const body = env(0.025, t, 0.002, t + 0.08);
    osc('triangle', 190, t, t + 0.09).connect(body); body.connect(master);
  }
  function hat(t, peak, dur) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass'; filter.frequency.value = 7000;
    noise(t, dur).connect(filter);
    const g = env(peak, t, 0.001, t + dur); filter.connect(g); g.connect(master);
  }
  function noiseSweep(t, dur, peak = 0.035) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.Q.value = 6;
    filter.frequency.setValueAtTime(300, t);
    filter.frequency.exponentialRampToValueAtTime(3200, t + dur * 0.7);
    filter.frequency.exponentialRampToValueAtTime(500, t + dur);
    noise(t, dur).connect(filter);
    const g = env(peak, t, dur * 0.35, t + dur);
    filter.connect(g); g.connect(master);
    const send = ctx.createGain(); send.gain.value = 0.5;
    g.connect(send); send.connect(delay);
  }
  function scheduleStep(step, t) {
    const stepsPerBar = def.stepsPerBar || 16;
    const bar = Math.floor(step / stepsPerBar) % def.chords.length;
    const chord = def.chords[bar];
    const s = step % stepsPerBar;
    if (def.style === 'dreamy') { // Sunset Drive: original backbeat pattern
      if (s === 0) padChord(chord, t);
      if (s % 2 === 0) arpNote(chord.arp[s / 2], t);
      const bassHits = { 0: [0, 0.55], 6: [7, 0.28], 8: [0, 0.5], 11: [12, 0.25], 14: [7, 0.3] };
      if (bassHits[s]) bassNote(chord.bass + bassHits[s][0], t, bassHits[s][1]);
      if (s === 0 || s === 8) kick(t, 0.2);
      if (s === 10) kick(t, 0.09); // soft ghost kick
      if (s === 4 || s === 12) snare(t, 0.055);
      if (s % 2 === 0) hat(t, s % 4 === 2 ? 0.034 : 0.017, s === 14 ? 0.16 : 0.04);
    } else if (def.style === 'glide') { // Neon Glide: four-floor + eighth bass
      if (s === 0) padChord(chord, t);
      if (s % 2 === 0) arpNote(chord.arp[s / 2], t, 0.3); // descending line
      if (s % 2 === 0)
        bassNote(chord.bass + [0, 0, 12, 0, 0, 0, 7, 12][s / 2], t, 0.22);
      if (s % 4 === 0) kick(t, 0.13); // four-on-the-floor, low
      if (s === 4 || s === 12) snare(t, 0.026);
      if (s % 4 === 2) hat(t, 0.02, 0.07); // offbeat hats
    } else if (def.style === 'ambient') { // Phosphor Drift: half-time wash
      if (s === 0) padChord(chord, t);
      if (s === 0 || s === 10) arpNote(chord.arp[bar % 8], t, 1.5);
      if (s === 0) bassNote(chord.bass, t, 2.2);
      if (s === 0) kick(t, 0.08); // one soft pulse per bar, no snare
      if (s === 3 || s === 11) hat(t, 0.008, 0.1); // irregular machine ticks
    } else if (def.style === 'funk') { // Cabinet Groove: swung syncopation
      if (s === 0) padChord(chord, t);
      if ([0, 3, 6, 10].includes(s)) // warm key stabs, chord tones
        [chord.pad[1], chord.pad[3]].forEach(m => arpNote(m + 12, t, 0.42));
      if (s === 7 || s === 15) arpNote(chord.arp[(s - 1) / 2], t, 0.4); // lead flicks
      const funkBass = { 0: 0, 3: 0, 6: 7, 8: 0, 11: 12, 13: 10, 14: 7 };
      if (s in funkBass) bassNote(chord.bass + funkBass[s], t, 0.26);
      if (s === 0 || s === 8 || s === 10) kick(t, 0.15);
      if (s === 4 || s === 12) snare(t, 0.04);
      hat(t, s % 2 ? 0.008 : 0.016, 0.04); // sixteenth hats, low
    } else if (def.style === 'retrokeys') { // Desktop Keys: swung, walking bass
      if (s === 0) padChord(chord, t);
      if ([0, 7, 10].includes(s)) // electric-piano chord touches
        [chord.pad[1], chord.pad[2], chord.pad[3]].forEach(m => arpNote(m + 12, t, 0.7));
      if ([4, 12, 14].includes(s)) arpNote(chord.arp[(s / 2) % 8], t, 0.55);
      if (s % 4 === 0)
        bassNote(chord.bass + [0, 7, 9, 7][s / 4], t, 0.55); // walking quarters
      if (s === 0 || s === 8) kick(t, 0.12);
      if (s === 4 || s === 12) snare(t, 0.02); // brush-soft
      if (s % 4 === 0) hat(t, 0.01, 0.08);
    } else if (def.style === 'orbit') { // Orbital: pads and gravity, no kit
      if (s === 0) { padChord(chord, t); noiseSweep(t, stepDur * stepsPerBar, 0.008); }
      if (s === 0 || s === 9) arpNote(chord.arp[(bar + s) % 8], t, 1.6);
      if (s === 0) bassNote(chord.bass, t, 2.6);
    } else if (def.style === 'quest') { // Torchlight Waltz: 3/4, beats 2-3 plucks
      if (s === 0) padChord(chord, t);
      if (s === 0) { bassNote(chord.bass, t, 0.8); kick(t, 0.1); }
      if (s === 4 || s === 8) // chord plucks on waltz beats 2 and 3
        [chord.pad[1], chord.pad[3]].forEach(m => arpNote(m + 12, t, 0.55));
      if ([0, 2, 6, 10].includes(s)) arpNote(chord.arp[(s / 2 + bar) % 8], t, 0.65);
      if (s === 8) hat(t, 0.01, 0.09);
    } else if (def.style === 'tide') { // Slow Tide: rolling 6/8 wave
      if (s === 0) padChord(chord, t);
      if (s % 2 === 0) arpNote(chord.arp[s / 2], t, 0.9); // wave up and back
      if (s === 3 || s === 9) arpNote(chord.arp[(s + bar) % 8] + 12, t, 0.7); // bubbles
      if (s === 0 || s === 6) bassNote(chord.bass, t, 1.1);
      if (s % 3 === 0) hat(t, 0.008, 0.12); // shaker on the 6/8 beats
    } else if (def.style === 'pixelarp') { // Pixel Rain: sixteenth arp run
      if (s === 0) padChord(chord, t);
      arpNote(chord.arp[s % 8], t, 0.24); // every sixteenth, soft
      if (s % 2 === 0) bassNote(chord.bass + (s % 8 === 6 ? 7 : 0), t, 0.2);
      if (s % 4 === 0) kick(t, 0.1);
      if (s === 4 || s === 12) snare(t, 0.02);
      if (s % 4 === 2) hat(t, 0.012, 0.045);
    } else if (def.style === 'ink') { // White Space: one note, then silence
      if (s === 0) padChord(chord, t);
      if ((bar % 2 === 0 && s === 0) || (bar % 2 === 1 && s === 10))
        arpNote(chord.arp[bar % 8], t, 1.9);
      if (s === 0 && bar % 2 === 0) bassNote(chord.bass, t, 1.8);
    } else if (def.style === 'nightdrive') { // Midnight Highway: driving pulse, sparse lead
      if (s === 0) padChord(chord, t);
      if ([0, 4, 8, 12].includes(s)) // gated pad stabs on the beat
        [chord.pad[1], chord.pad[3]].forEach(m => arpNote(m + 12, t, 0.3));
      if (s === 6 || s === 14) arpNote(chord.arp[(s + bar) % 8], t, 0.55); // neon lead flicks
      if (s % 2 === 0) // eighth-note octave bass: the highway pulse
        bassNote(chord.bass + (s % 4 === 2 ? 12 : 0), t, 0.21);
      if (s % 4 === 0) kick(t, 0.14); // four-on-the-floor, low
      if (s === 4 || s === 12) snare(t, 0.038); // gated backbeat, delay does the tail
      if (s % 4 === 2) hat(t, 0.016, 0.06); // offbeat hats
    } else { // Blackglass Pulse: dotted sub throb, tense motif
      if (s === 0) { padChord(chord, t); noiseSweep(t, stepDur * stepsPerBar, 0.014); }
      if (s === 0 || s === 11) arpNote(chord.arp[(bar + s) % 8], t, 1.0);
      if ([0, 6, 8, 14].includes(s)) bassNote(chord.bass, t, s === 0 ? 0.9 : 0.45);
      if (s === 0 || s === 10) kick(t, 0.13);
      if (s === 12) hat(t, 0.012, 0.1);
    }
  }
  function scheduler() {
    if (music !== state) return; // stopped or replaced: do not reschedule
    // If the tab was throttled, skip the backlog instead of bursting.
    if (state.nextTime < ctx.currentTime - 0.05)
      state.nextTime = ctx.currentTime + 0.06;
    const stepsPerBar = def.stepsPerBar || 16;
    const loopSteps = stepsPerBar * def.chords.length;
    while (state.nextTime < ctx.currentTime + 0.12) {
      // Swing delays odd sixteenths (funk / retro keys) without
      // drifting the grid: the next step still lands on time.
      const swingAt = (state.step % stepsPerBar) % 2
        ? (def.swing || 0) * stepDur : 0;
      scheduleStep(state.step, state.nextTime + swingAt);
      state.step = (state.step + 1) % loopSteps; // seamless loop
      state.nextTime += stepDur;
    }
  }
  scheduler();
  state.timer = setInterval(scheduler, 25);
}
function stopMusic() {
  if (!music) return;
  const state = music;
  music = null; // a rapid re-toggle builds a fresh graph, never stacks
  if (state.timer) clearInterval(state.timer);
  const ctx = audioCtx;
  if (!ctx) return;
  const now = ctx.currentTime;
  state.master.gain.cancelScheduledValues(now);
  state.master.gain.setValueAtTime(Math.max(state.master.gain.value, 0.0001), now);
  state.master.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
  setTimeout(() => {
    state.sources.forEach(src => { try { src.stop(); } catch (e) { /* already ended */ } });
    state.sources.clear();
    try { state.master.disconnect(); } catch (e) { /* already gone */ }
    try { state.delay.disconnect(); } catch (e) { /* already gone */ }
  }, 180);
}
function setMusic(on) {
  store.muted = !on;
  save();
  stopMusic();
  if (on) startMusic(selectedTrackId());
  updateMusicBtn();
  renderMusic();
}
function updateMusicBtn() {
  const btn = document.getElementById('music-btn');
  if (!btn) return;
  const info = trackInfo(nowPlayingId() || selectedTrackId());
  btn.textContent = store.muted ? '♪ Off' : '♪ On';
  btn.title = `Music: ${info.title} (${store.muted ? 'paused' : 'playing'}) — open music picker`;
  btn.setAttribute('aria-label', btn.title);
  btn.setAttribute('aria-pressed', String(!store.muted));
}
// Taskbar ♪ opens the picker (play/pause lives inside it), so choosing
// a track never requires hunting through Themes.
document.getElementById('music-btn').addEventListener('click', () => openWindow('music'));

// ---------- Window manager ----------
const GAME_IDS = ['rover', 'lights', 'runner', 'dungeon', 'kingdom', 'breaker', 'missile'];
const windows = new Map();
const winState = new Map();
let zTop = 10;
const WIN_MARGIN = 8;
// One phone breakpoint, shared with the miniature-desktop CSS:
// narrow screens, plus short coarse-pointer landscape phones.
const PHONE_QUERY =
  '(max-width: 759px), (max-width: 950px) and (max-height: 500px) and (pointer: coarse)';
const isPhone = () => window.matchMedia(PHONE_QUERY).matches;
const taskbarHeight = () => {
  const value = parseFloat(getComputedStyle(document.documentElement)
    .getPropertyValue('--taskbar-h'));
  return Number.isFinite(value) && value > 0 ? value : 44;
};
const desktopHeight = () =>
  Math.max(240, window.innerHeight - taskbarHeight());

function clampWindow(win) {
  if (win.classList.contains('maximized') || win.hidden) return;
  if (isPhone()) {
    // Phone miniature desktop: CSS owns the nearly full-screen
    // frame. Clear any stale desktop/drag geometry so it can never
    // shrink, offset, or strand the window.
    clearInlineGeometry(win);
    return;
  }
  const maxW = Math.max(280, window.innerWidth - WIN_MARGIN * 2);
  const maxH = Math.max(220, desktopHeight() - WIN_MARGIN * 2);
  const rect = win.getBoundingClientRect();
  const width = Math.min(rect.width, maxW);
  const height = Math.min(rect.height, maxH);
  if (width !== rect.width) win.style.width = width + 'px';
  if (height !== rect.height) win.style.height = height + 'px';
  // Keep at least 140px of title bar reachable horizontally, and the whole
  // title bar above the taskbar vertically.
  const minLeft = -(width - 140);
  const maxLeft = window.innerWidth - 140;
  const left = Math.max(minLeft, Math.min(maxLeft, rect.left));
  const top = Math.max(0, Math.min(desktopHeight() - 48, rect.top));
  win.style.left = left + 'px';
  win.style.top = top + 'px';
}

// Fit-on-open: every desktop open from closed sizes the window to its
// full natural content height at its default width, so no window ever
// opens as a sliver that needs a manual resize. Closing a window resets
// its geometry (see closeWindow), so a reopened window is never still
// maximized, resized, or dragged off to where it was left. Within one
// open session, dragging/resizing/maximizing work as usual. Phone and
// maximized windows are CSS-sized and left untouched. Callers must
// render dynamic content and unhide the window before this measures it
// (openWindow does both).
function fitWindowToContent(win) {
  if (win.hidden || isPhone() || win.classList.contains('maximized')) return;
  const areaH = desktopHeight();
  const maxW = Math.max(280, window.innerWidth - WIN_MARGIN * 2);
  const before = win.getBoundingClientRect();
  if (before.width > maxW) win.style.width = maxW + 'px';
  // Measure natural height at the placed width. The CSS max-height caps
  // this at the desktop area, which is also the clamp applied below, so
  // taller content simply scrolls inside a full-height window.
  win.style.height = 'auto';
  const naturalH = win.getBoundingClientRect().height;
  const prompt = win.querySelector('.player-prompt:not([hidden])');
  // Games open big (David Dec 22): near-full desktop height so the
  // board is immediately playable; maximize/resize grows it further.
  const isGameWin = GAME_IDS.includes(win.id.replace('win-', ''));
  const desiredH = isGameWin
    ? Math.max(700, Math.min(880, areaH - WIN_MARGIN * 2)) +
      (prompt ? prompt.offsetHeight : 0) : naturalH;
  const minH = Math.min(260, areaH - WIN_MARGIN * 2);
  const maxH = Math.max(minH, areaH - WIN_MARGIN * 2);
  const height = Math.max(minH, Math.min(desiredH, maxH));
  win.style.height = height + 'px';
  // Clamp the placed position: at least 140px of title bar reachable
  // horizontally, and the whole window above the taskbar when it fits
  // (otherwise pinned to the top margin).
  const rect = win.getBoundingClientRect();
  const left = Math.max(-(rect.width - 140),
    Math.min(window.innerWidth - 140, rect.left));
  const top = Math.max(0,
    Math.min(Math.max(WIN_MARGIN, areaH - height - WIN_MARGIN), rect.top));
  win.style.left = left + 'px';
  win.style.top = top + 'px';
}

// Auto-grow (David Dec 21): adding names must never force a manual
// maximize. A window grows to fit the picker / player list, clamped
// above the taskbar; only at the clamp does content scroll inside.
// Grow-only: a window the user sized bigger is never shrunk here.
function growWindowToHeight(win, neededH) {
  // Phone windows already use the full miniature-desktop frame;
  // picker/player content scrolls inside it when needed.
  if (!win || win.hidden || isPhone() ||
      win.classList.contains('maximized')) return;
  const areaH = desktopHeight();
  const maxH = Math.max(220, areaH - WIN_MARGIN * 2);
  const rect = win.getBoundingClientRect();
  const height = Math.min(maxH, Math.max(rect.height, Math.ceil(neededH)));
  if (height <= rect.height + 1) return;
  win.style.height = height + 'px';
  const top = Math.max(WIN_MARGIN,
    Math.min(rect.top, areaH - height - WIN_MARGIN));
  win.style.top = top + 'px';
}
function growWindowForPicker(id) {
  const win = windows.get(id);
  const card = win && win.querySelector('.player-gate-card');
  if (!card) return;
  const titleH = win.querySelector('.titlebar').offsetHeight;
  growWindowToHeight(win, titleH + card.offsetHeight + 30);
}
function growWindowForPlayers() {
  const win = windows.get('players');
  const body = win && win.querySelector('.window-body');
  if (!body) return;
  const titleH = win.querySelector('.titlebar').offsetHeight;
  // Extra breathing room keeps the last card's border and button
  // shadows from being clipped or visually swallowed at the bottom.
  growWindowToHeight(win, titleH + body.scrollHeight + 16);
}

function clearInlineGeometry(win) {
  win.style.left = ''; win.style.top = '';
  win.style.width = ''; win.style.height = '';
  win.style.removeProperty('--phone-win-w');
  win.style.removeProperty('--phone-win-h');
}
function placeWindow(win) {
  const state = winState.get(win.id);
  if (isPhone()) {
    // Phone miniature desktop: every window opens in the same
    // nearly full-screen CSS frame with its retro title bar.
    state.phonePlaced = true;
    clearInlineGeometry(win);
    state.prevRect = null;
    return;
  }
  if (!state.placed) {
    state.placed = true;
    if (!isPhone()) {
      const cascade = (state.cascade || 0) * 24;
      const gameId = win.id.replace('win-', '');
      const desiredW = win.classList.contains('small') ? 420
        : ['runner', 'breaker', 'missile'].includes(gameId) ? 1180
        : GAME_IDS.includes(gameId) ? 1080 : 820;
      const width = Math.min(desiredW, window.innerWidth - WIN_MARGIN * 2);
      win.style.width = width + 'px';
      win.style.left = Math.max(WIN_MARGIN,
        Math.min(window.innerWidth - width - WIN_MARGIN,
          Math.round((window.innerWidth - width) / 2) + cascade)) + 'px';
      win.style.top = (18 + cascade) + 'px';
    }
  }
  // Opening from closed (and refocusing) refits height to content. On
  // a phone this returns immediately and CSS sizes the window.
  fitWindowToContent(win);
}

// Closing forgets geometry: maximized/resized/dragged state belongs to
// one open session only (David Dec 21). Reopening always lands at the
// default size and spot, ready to maximize again. Desktop icon
// positions are separate and still persist.
function resetWindowGeometry(win) {
  const state = winState.get(win.id);
  win.classList.remove('maximized');
  win.classList.remove('minimized');
  if (state) state.minimized = false;
  clearInlineGeometry(win);
  if (state) {
    state.placed = false;
    state.phonePlaced = false;
    state.prevRect = null;
  }
  updateMaxButton(win);
}
function updateMaxButton(win) {
  const btn = win.querySelector('.win-max');
  if (!btn) return;
  const maxed = win.classList.contains('maximized');
  btn.textContent = maxed ? '❐' : '▢';
  btn.setAttribute('aria-label', (maxed ? 'Restore ' : 'Maximize ') + win.dataset.title);
  btn.title = maxed ? 'Restore' : 'Maximize';
}

// Minimize is the authentic third title-bar button (_ ▢ ✕): the
// window hides to the taskbar without closing. Unlike close, it
// forgets nothing — size, spot, maximized state, scroll, player
// picker, and game state all come back exactly as left. Runner and
// Rover pause while minimized, same as on close.
function isMinimized(id) {
  const win = windows.get(id);
  const state = win && winState.get(win.id);
  return !!(win && state && state.minimized);
}
function pauseGame(id) {
  if (id === 'runner' && runnerApi) runnerApi.pause();
  if (id === 'rover' && roverApi) roverApi.pause();
  if (id === 'breaker' && breakerApi) breakerApi.pause();
  if (id === 'missile' && missileApi) missileApi.pause();
}
function minimizeWindow(id) {
  const win = windows.get(id);
  const state = win && winState.get(win.id);
  if (!win || win.hidden || !state || state.minimized) return;
  pauseGame(id);
  state.minimized = true;
  win.classList.add('minimized');
  win.classList.remove('focused');
  win.hidden = true;
  // Focus passes to the next visible window, like a real desktop;
  // if none is left, focus lands on this window's taskbar button.
  let nextId = null, nextZ = -1;
  windows.forEach((other, otherId) => {
    if (other.hidden || isMinimized(otherId)) return;
    const z = parseInt(other.style.zIndex, 10) || 0;
    if (z > nextZ) { nextZ = z; nextId = otherId; }
  });
  if (nextId) focusWindow(nextId); else renderTaskButtons();
  const taskBtn = document.querySelector(`.task-btn[data-window-id="${id}"]`);
  if (taskBtn) taskBtn.focus({ preventScroll: true });
}
function restoreWindow(id) {
  const win = windows.get(id);
  const state = win && winState.get(win.id);
  if (!win || !state || !state.minimized) return false;
  const body = win.querySelector('.window-body');
  const scrollTop = body ? body.scrollTop : 0;
  state.minimized = false;
  win.classList.remove('minimized');
  win.hidden = false;
  // Refresh dynamic lists (scores may have moved while minimized)
  // without touching geometry: no place/fit/grow on restore, so the
  // window returns to its exact prior size, spot, and maximized
  // state. Game windows are not re-rendered — their state is live.
  if (id === 'leaderboard') renderLeaderboard();
  if (id === 'players') renderPlayers();
  if (id === 'backup') updateBackupSummary();
  if (id === 'themes') renderThemes();
  if (id === 'music') renderMusic();
  if (body) body.scrollTop = scrollTop;
  focusWindow(id);
  if (id === 'runner' && runnerApi && !playerGateOpen(id)) runnerApi.focusStage();
  if (id === 'breaker' && breakerApi && !playerGateOpen(id)) breakerApi.focusStage();
  if (id === 'missile' && missileApi && !playerGateOpen(id)) missileApi.focusStage();
  else if (playerGateOpen(id)) {
    const first = win.querySelector('.player-gate .play-as-current, .player-gate .player-gate-chip');
    if (first) first.focus({ preventScroll: true });
  } else {
    const minBtn = win.querySelector('.win-min');
    if (minBtn) minBtn.focus({ preventScroll: true });
  }
  return true;
}

function toggleMaximize(id) {
  const win = windows.get(id);
  // Phone windows are already nearly full-screen; maximize chrome
  // is desktop-only in the miniature-desktop layout.
  if (!win || win.hidden || isPhone() || isMinimized(id)) return;
  const state = winState.get(win.id);
  if (win.classList.contains('maximized')) {
    win.classList.remove('maximized');
    if (state.prevRect) Object.assign(win.style, state.prevRect);
    clampWindow(win);
  } else {
    state.prevRect = {
      left: win.style.left, top: win.style.top,
      width: win.style.width, height: win.style.height
    };
    win.classList.add('maximized');
  }
  updateMaxButton(win);
  focusWindow(id);
}

document.querySelectorAll('.window').forEach((win, index) => {
  const id = win.id.replace('win-', '');
  windows.set(id, win);
  winState.set(win.id, { placed: false, prevRect: null, cascade: index % 4, minimized: false });
  const btns = win.querySelector('.win-btns');
  const minBtn = document.createElement('button');
  minBtn.type = 'button';
  minBtn.className = 'win-min';
  minBtn.textContent = '_';
  minBtn.title = 'Minimize';
  minBtn.setAttribute('aria-label', 'Minimize ' + win.dataset.title);
  minBtn.addEventListener('click', () => minimizeWindow(id));
  const maxBtn = document.createElement('button');
  maxBtn.type = 'button';
  maxBtn.className = 'win-max';
  maxBtn.textContent = '▢';
  maxBtn.title = 'Maximize';
  maxBtn.setAttribute('aria-label', 'Maximize ' + win.dataset.title);
  maxBtn.addEventListener('click', () => toggleMaximize(id));
  // Authentic order: minimize, maximize/restore, close (_ ▢ ✕).
  btns.insertBefore(maxBtn, btns.firstChild);
  btns.insertBefore(minBtn, btns.firstChild);
  const handle = document.createElement('div');
  handle.className = 'resize-handle';
  handle.title = 'Drag to resize';
  handle.setAttribute('aria-hidden', 'true');
  win.appendChild(handle);
  if (GAME_IDS.includes(id)) createPlayerChrome(win, id);
  win.querySelector('.win-close').addEventListener('click', () => closeWindow(id));
  win.addEventListener('pointerdown', () => focusWindow(id));
  makeDraggable(win);
  makeResizable(win, handle);
});
function focusWindow(id) {
  if (isMinimized(id)) return;
  windows.forEach((win, wid) => win.classList.toggle('focused', wid === id));
  const win = windows.get(id);
  if (win) win.style.zIndex = ++zTop;
  renderTaskButtons();
}
function openWindow(id) {
  // Send Feedback is a utility, not a window: it opens the player's
  // own mail app with a prefilled template (David Dec 22).
  if (id === 'feedback') {
    document.getElementById('start-menu').hidden = true;
    window.location.href = feedbackHref(null, isPhone() ? 'Phone' : 'Computer');
    return;
  }
  const win = windows.get(id);
  if (!win) return;
  // A minimized window is still open: restoring it (taskbar, icon, or
  // Start) brings back its exact geometry and game state, and never
  // re-asks who's playing. Only a closed window opens fresh.
  if (isMinimized(id)) {
    restoreWindow(id);
    document.getElementById('start-menu').hidden = true;
    return;
  }
  const wasHidden = win.hidden;
  win.hidden = false;
  // Fresh open starts unscrolled: a retained scroll offset could
  // leave the board top cut off until a manual resize (David Dec 21).
  if (wasHidden) {
    const body = win.querySelector('.window-body');
    if (body) body.scrollTop = 0;
  }
  // Render dynamic content before measuring, or an empty window body
  // gets measured as a title-bar-height sliver and stays that way.
  if (id === 'leaderboard') renderLeaderboard();
  if (id === 'players') renderPlayers();
  // Backup is a utility window, not a game: no who's-playing picker.
  // Render on open from closed; refocusing preserves a pasted code,
  // restore choice, and status already in the window.
  if (id === 'backup' && wasHidden) renderBackup();
  else if (id === 'backup') updateBackupSummary();
  if (id === 'themes') renderThemes();
  if (id === 'music') renderMusic();
  if (id === 'rover') ensureRoverMounted();
  if (id === 'lights') ensureLightsMounted();
  if (id === 'runner') ensureRunnerMounted();
  if (id === 'dungeon') ensureDungeonMounted();
  if (id === 'kingdom') ensureKingdomMounted();
  if (id === 'breaker') ensureBreakerMounted();
  if (id === 'missile') ensureMissileMounted();
  placeWindow(win);
  if (id === 'players') growWindowForPlayers();
  focusWindow(id);
  // Games ask who's playing on every open from closed (not on taskbar
  // refocus, not per level/run), so stars and bests land on the right
  // kid. The title-bar player chip reopens the picker mid-session.
  if (wasHidden && GAME_IDS.includes(id)) {
    showPlayerGate(id);
    // The no-profiles guest prompt takes layout height after the
    // fit above; refit so the board pane is correct on first open.
    const prompt = win.querySelector('.player-prompt');
    if (prompt && !prompt.hidden) fitWindowToContent(win);
  }
  // Runner: autofocus the stage so Space/arrows work without a click,
  // once the who's-playing picker has been answered.
  if (id === 'runner' && runnerApi && !playerGateOpen(id)) runnerApi.focusStage();
  document.getElementById('start-menu').hidden = true;
}
function closeWindow(id) {
  const win = windows.get(id);
  pauseGame(id);
  hidePlayerGate(id);
  if (win) {
    win.hidden = true;
    win.classList.remove('focused');
    resetWindowGeometry(win); // reopen at default size/spot, never maximized
  }
  renderTaskButtons();
}
function renderTaskButtons() {
  const bar = document.getElementById('task-buttons');
  bar.innerHTML = '';
  windows.forEach((win, id) => {
    const minimized = isMinimized(id);
    if (win.hidden && !minimized) return; // closed: no button; minimized: stays
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.windowId = id;
    b.className = 'task-btn' +
      (minimized ? ' minimized' : win.classList.contains('focused') ? ' active' : '');
    const SHORT = { rover: '🤖 Rover', lights: '◉ Lights', runner: '🏃 Runner', dungeon: '⚔️ Dungeon', kingdom: '👑 Kingdom', breaker: '🧱 Breaker', missile: '🚀 Missile',
      leaderboard: '🏆 Board', players: '👥 Players', backup: '💾 Backup', themes: '🎨 Themes', music: '♪ Music', about: '📄 README' };
    b.textContent = SHORT[id] || win.dataset.title;
    b.title = minimized ? `Restore ${win.dataset.title} (minimized)` : win.dataset.title;
    b.setAttribute('aria-label', minimized
      ? `Restore ${win.dataset.title}, minimized`
      : `Focus ${win.dataset.title}`);
    if (minimized) b.setAttribute('aria-pressed', 'true');
    b.onclick = () => openWindow(id); // restore minimized / focus open
    bar.appendChild(b);
  });
}
function makeDraggable(win) {
  const bar = win.querySelector('.titlebar');
  bar.addEventListener('dblclick', e => {
    if (!e.target.closest('button')) toggleMaximize(win.id.replace('win-', ''));
  });
  bar.addEventListener('pointerdown', e => {
    // Phone windows use the fixed miniature-desktop frame.
    if (isPhone() || win.classList.contains('maximized')) return;
    if (e.button !== undefined && e.button !== 0) return;
    if (e.target.closest('button, input, select, textarea, a')) return;
    const rect = win.getBoundingClientRect();
    const offX = e.clientX - rect.left, offY = e.clientY - rect.top;
    win.style.width = rect.width + 'px';
    win.style.height = rect.height + 'px';
    win.style.left = rect.left + 'px';
    win.style.top = rect.top + 'px';
    bar.setPointerCapture(e.pointerId);
    bar.style.cursor = 'grabbing';
    const move = ev => {
      const width = win.getBoundingClientRect().width;
      const reach = 140;
      const left = Math.max(-(width - reach),
        Math.min(window.innerWidth - reach, ev.clientX - offX));
      const top = Math.max(0,
        Math.min(desktopHeight() - 40, ev.clientY - offY));
      win.style.left = left + 'px';
      win.style.top = top + 'px';
    };
    const up = () => {
      bar.style.cursor = '';
      bar.removeEventListener('pointermove', move);
      bar.removeEventListener('pointerup', up);
      bar.removeEventListener('pointercancel', up);
    };
    bar.addEventListener('pointermove', move);
    bar.addEventListener('pointerup', up);
    bar.addEventListener('pointercancel', up);
    e.preventDefault();
  });
}
function makeResizable(win, handle) {
  handle.addEventListener('pointerdown', e => {
    if (isPhone() || win.classList.contains('maximized')) return;
    if (e.button !== undefined && e.button !== 0) return;
    const rect = win.getBoundingClientRect();
    const startX = e.clientX, startY = e.clientY;
    const startW = rect.width, startH = rect.height;
    handle.setPointerCapture(e.pointerId);
    const move = ev => {
      const maxW = Math.max(300, window.innerWidth - rect.left - WIN_MARGIN);
      const maxH = Math.max(240, desktopHeight() - rect.top - WIN_MARGIN);
      const w = Math.max(Math.min(280, maxW),
        Math.min(maxW, startW + ev.clientX - startX));
      const h = Math.max(Math.min(240, maxH),
        Math.min(maxH, startH + ev.clientY - startY));
      win.style.width = w + 'px';
      win.style.height = h + 'px';
    };
    const up = () => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', up);
      handle.removeEventListener('pointercancel', up);
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', up);
    handle.addEventListener('pointercancel', up);
    e.preventDefault();
    e.stopPropagation();
  });
}
let windowsWerePhone = isPhone();
window.addEventListener('resize', () => {
  const phone = isPhone();
  const crossedBreakpoint = phone !== windowsWerePhone;
  windowsWerePhone = phone;
  windows.forEach(win => {
    if (win.hidden) return;
    if (crossedBreakpoint && !win.classList.contains('maximized')) {
      // Rotation / form-factor change: phone gets the fixed frame;
      // desktop refits instead of inheriting phone geometry.
      const state = winState.get(win.id);
      if (state) { state.placed = false; state.phonePlaced = false; }
      clearInlineGeometry(win);
      placeWindow(win);
    } else clampWindow(win);
  });
  if (crossedBreakpoint && typeof applySavedSplits === 'function')
    applySavedSplits();
});
document.querySelectorAll('[data-open]').forEach(el => {
  el.addEventListener('click', () => openWindow(el.dataset.open));
});
const startMenu = document.getElementById('start-menu');
// Start folders: Utilities then Games (matching the desktop areas)
// expand in place, one at a time,
// so the menu stays short. Games opens by default each time the menu
// opens (the games are the point); tapping the open folder closes it.
// Folder buttons carry no data-open, so they never launch a window.
const startFolders = [...startMenu.querySelectorAll('.start-folder')];
function setStartFolder(name) {
  startFolders.forEach(folder => {
    const open = folder.dataset.startFolder === name;
    folder.querySelector('.start-folder-btn')
      .setAttribute('aria-expanded', String(open));
    folder.querySelector('.start-submenu').hidden = !open;
  });
}
startFolders.forEach(folder => {
  const btn = folder.querySelector('.start-folder-btn');
  btn.addEventListener('click', () => {
    const isOpen = btn.getAttribute('aria-expanded') === 'true';
    setStartFolder(isOpen ? null : folder.dataset.startFolder);
  });
});
document.getElementById('start-btn').addEventListener('click', e => {
  e.stopPropagation();
  startMenu.hidden = !startMenu.hidden;
  if (!startMenu.hidden) setStartFolder('games');
});
document.addEventListener('click', e => {
  if (!startMenu.hidden && !e.target.closest('#start-menu')) startMenu.hidden = true;
});
// Board view toggle (David Dec 21): every game can hide its side
// panel (controls/instructions) so the board takes the whole window;
// the board auto-sizes to the freed space in CSS. Delegated because
// game modules render their own markup.
document.addEventListener('click', e => {
  const btn = e.target.closest('.side-toggle');
  if (!btn) return;
  const game = btn.closest('.board-game');
  if (!game) return;
  const hidden = game.classList.toggle('side-hidden');
  btn.setAttribute('aria-expanded', String(!hidden));
  btn.textContent = hidden ? 'Show side panel' : 'Hide side panel';
});

// Release tags (David Dec 22): BETA while a game is still being
// polished, NEW for 14 days after release (release.js owns the
// data/logic). Badge rides the desktop icon and the Start entry so
// returning players spot what just landed.
function applyReleaseBadges() {
  document.querySelectorAll('#icons .icon[data-open], #start-menu [data-open]')
    .forEach(el => {
      const badge = releaseBadge(el.dataset.open);
      if (!badge || el.querySelector('.release-badge')) return;
      const tag = document.createElement('span');
      tag.className = 'release-badge release-badge-' + badge.toLowerCase() +
        (el.classList.contains('icon') ? '' : ' release-badge-start');
      tag.textContent = badge;
      tag.setAttribute('aria-label',
        badge === 'BETA' ? 'beta, still being polished' : 'new game');
      if (el.classList.contains('icon')) el.prepend(tag);
      else el.appendChild(tag);
    });
}
applyReleaseBadges();

// Info-modal footer: beta disclaimer (when beta) + a feedback link
// prefilled with this game's name, so a bug report takes one tap.
function ensureInfoFooter(modal, gameId) {
  const card = modal.querySelector('.info-card');
  if (!card) return;
  const rel = GAME_RELEASES[gameId];
  const name = (rel && rel.name) || gameId;
  let footer = card.querySelector('.info-footer');
  if (!footer) {
    footer = document.createElement('div');
    footer.className = 'info-footer';
    card.appendChild(footer);
  }
  const note = rel && rel.beta
    ? `<p class="info-beta-note">${BETA_NOTE}</p>` : '';
  footer.innerHTML = note +
    `<a class="info-feedback-link" href="${feedbackHref(name, isPhone() ? 'Phone' : 'Computer')}">` +
    `📬 Send feedback about ${name}</a>`;
}

// Info modal (David Dec 21 declutter): rules/stars/tips and
// goal/par/best live behind one ⓘ button per game instead of
// permanent help panels and chip rows. Retro shell, modern
// progressive disclosure inside. Delegated like the side toggle.
let lastInfoBtn = null;
function closeInfoModal(modal) {
  if (!modal || modal.hidden) return;
  modal.hidden = true;
  if (lastInfoBtn) { lastInfoBtn.focus({ preventScroll: true }); lastInfoBtn = null; }
}
document.addEventListener('click', e => {
  const openBtn = e.target.closest('.info-btn');
  if (openBtn) {
    const game = openBtn.closest('.board-game');
    const modal = game && game.querySelector('.info-modal');
    if (!modal) return;
    lastInfoBtn = openBtn;
    const win = openBtn.closest('.window');
    if (win) ensureInfoFooter(modal, win.id.replace(/^win-/, ''));
    modal.hidden = false;
    const close = modal.querySelector('.info-close');
    if (close) close.focus({ preventScroll: true });
    return;
  }
  const closeEl = e.target.closest('[data-info-close]');
  if (closeEl) closeInfoModal(closeEl.closest('.info-modal'));
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  const modal = document.querySelector('.info-modal:not([hidden])');
  if (modal) { e.preventDefault(); closeInfoModal(modal); }
});

// Split pane (David Dec 21): IDE-style draggable divider between the
// game view and the side panel in every game. Desktop: the split is
// a percentage, so resizing/maximizing the window grows BOTH panes
// proportionally and the board stays contained in its pane. Phone:
// the divider is horizontal and sets the board's height budget
// (dvh), so the sticky board never covers coach or actions.
// Drag, arrow keys, or double-click/Home to reset. The chosen split
// persists per game, desktop and phone separately.
const SPLIT_MIN = 32, SPLIT_MAX = 82;
const PHONE_BOARD_MIN = 26, PHONE_BOARD_MAX = 72;
const SPLIT_DEFAULTS = { rover: 58, lights: 58, runner: 68, dungeon: 60, kingdom: 60, breaker: 64, missile: 64 };
const PHONE_BOARD_DEFAULTS = { rover: 48, lights: 50, runner: 50, dungeon: 56, kingdom: 58, breaker: 60, missile: 60 };
const clampNum = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
function splitGameId(el) {
  const win = el.closest('.window');
  return win ? win.id.replace(/^win-/, '') : null;
}
function applySplit(divider, value, phone) {
  const game = divider.closest('.board-game');
  const main = divider.closest('.board-main');
  if (!game || !main) return;
  if (phone) {
    game.style.setProperty('--phone-board-cap', String(value));
    divider.setAttribute('aria-orientation', 'horizontal');
    divider.setAttribute('aria-valuemin', String(PHONE_BOARD_MIN));
    divider.setAttribute('aria-valuemax', String(PHONE_BOARD_MAX));
  } else {
    main.style.setProperty('--split', value + '%');
    divider.setAttribute('aria-orientation', 'vertical');
    divider.setAttribute('aria-valuemin', String(SPLIT_MIN));
    divider.setAttribute('aria-valuemax', String(SPLIT_MAX));
  }
  divider.setAttribute('aria-valuenow', String(Math.round(value)));
}
function persistSplit(divider, value, phone) {
  const id = splitGameId(divider);
  if (!id) return;
  if (!store.splitPanes || typeof store.splitPanes !== 'object') store.splitPanes = {};
  if (!store.splitPanes[id]) store.splitPanes[id] = {};
  store.splitPanes[id][phone ? 'p' : 'd'] = Math.round(value * 10) / 10;
  save();
}
function resetSplit(divider) {
  const id = splitGameId(divider);
  const game = divider.closest('.board-game');
  const main = divider.closest('.board-main');
  if (main) main.style.removeProperty('--split');
  if (game) game.style.removeProperty('--phone-board-cap');
  if (id && store.splitPanes) { delete store.splitPanes[id]; save(); }
  const phone = isPhone();
  divider.setAttribute('aria-orientation', phone ? 'horizontal' : 'vertical');
  divider.setAttribute('aria-valuenow',
    String(phone ? (PHONE_BOARD_DEFAULTS[id] || 42) : (SPLIT_DEFAULTS[id] || 58)));
}
function applySavedSplits() {
  document.querySelectorAll('.split-divider').forEach(divider => {
    const id = splitGameId(divider);
    const saved = (store.splitPanes && store.splitPanes[id]) || {};
    if (Number.isFinite(saved.d))
      applySplit(divider, clampNum(saved.d, SPLIT_MIN, SPLIT_MAX), false);
    if (Number.isFinite(saved.p))
      applySplit(divider, clampNum(saved.p, PHONE_BOARD_MIN, PHONE_BOARD_MAX), true);
    if (!Number.isFinite(saved.d) && !Number.isFinite(saved.p)) {
      resetSplit(divider);
      return;
    }
    // Aria describes the divider in the current form factor, even
    // when only the other form factor has a saved split.
    const phone = isPhone();
    const current = phone ? saved.p : saved.d;
    divider.setAttribute('aria-orientation', phone ? 'horizontal' : 'vertical');
    divider.setAttribute('aria-valuemin',
      String(phone ? PHONE_BOARD_MIN : SPLIT_MIN));
    divider.setAttribute('aria-valuemax',
      String(phone ? PHONE_BOARD_MAX : SPLIT_MAX));
    divider.setAttribute('aria-valuenow', String(Math.round(
      Number.isFinite(current) ? current
        : (phone ? (PHONE_BOARD_DEFAULTS[id] || 42)
                 : (SPLIT_DEFAULTS[id] || 58)))));
  });
}
let activeSplit = null;
document.addEventListener('pointerdown', e => {
  const divider = e.target.closest('.split-divider');
  if (!divider) return;
  const game = divider.closest('.board-game');
  const main = divider.closest('.board-main');
  if (!game || !main || game.classList.contains('side-hidden')) return;
  e.preventDefault();
  divider.focus({ preventScroll: true });
  const phone = isPhone();
  const id = splitGameId(divider);
  const saved = (store.splitPanes && store.splitPanes[id]) || {};
  activeSplit = {
    divider, main, game, phone, id,
    startX: e.clientX, startY: e.clientY,
    startValue: phone
      ? (Number.isFinite(saved.p) ? saved.p : (PHONE_BOARD_DEFAULTS[id] || 42))
      : (Number.isFinite(saved.d) ? saved.d : (SPLIT_DEFAULTS[id] || 58)),
    value: null,
  };
  divider.setPointerCapture(e.pointerId);
  divider.classList.add('dragging');
  game.classList.add('splitting');
});
document.addEventListener('pointermove', e => {
  if (!activeSplit) return;
  const { divider, main, phone } = activeSplit;
  let value;
  if (phone) {
    value = clampNum(activeSplit.startValue +
      (e.clientY - activeSplit.startY) / window.innerHeight * 100,
      PHONE_BOARD_MIN, PHONE_BOARD_MAX);
  } else {
    const rect = main.getBoundingClientRect();
    if (!rect.width) return;
    value = clampNum((e.clientX - rect.left) / rect.width * 100,
      SPLIT_MIN, SPLIT_MAX);
  }
  activeSplit.value = value;
  applySplit(divider, value, phone);
});
function endSplitDrag() {
  if (!activeSplit) return;
  const { divider, game, phone, value } = activeSplit;
  divider.classList.remove('dragging');
  game.classList.remove('splitting');
  if (value != null) persistSplit(divider, value, phone);
  activeSplit = null;
}
document.addEventListener('pointerup', endSplitDrag);
document.addEventListener('pointercancel', endSplitDrag);
document.addEventListener('dblclick', e => {
  const divider = e.target.closest('.split-divider');
  if (divider) resetSplit(divider);
});
document.addEventListener('keydown', e => {
  const divider = e.target.closest && e.target.closest('.split-divider');
  if (!divider) return;
  const phone = isPhone();
  const id = splitGameId(divider);
  const saved = (store.splitPanes && store.splitPanes[id]) || {};
  let value = phone
    ? (Number.isFinite(saved.p) ? saved.p : (PHONE_BOARD_DEFAULTS[id] || 42))
    : (Number.isFinite(saved.d) ? saved.d : (SPLIT_DEFAULTS[id] || 58));
  if (e.key === 'Home') { e.preventDefault(); resetSplit(divider); return; }
  const step = phone
    ? (e.key === 'ArrowDown' ? 2 : e.key === 'ArrowUp' ? -2 : 0)
    : (e.key === 'ArrowRight' ? 2 : e.key === 'ArrowLeft' ? -2 : 0);
  if (!step) return;
  e.preventDefault();
  value = phone
    ? clampNum(value + step, PHONE_BOARD_MIN, PHONE_BOARD_MAX)
    : clampNum(value + step, SPLIT_MIN, SPLIT_MAX);
  applySplit(divider, value, phone);
  persistSplit(divider, value, phone);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !startMenu.hidden) {
    startMenu.hidden = true;
    document.getElementById('start-btn').focus({ preventScroll: true });
  }
});

// ---------- Movable icons ----------
// Desktop: drag an icon like a real desktop; a plain click still opens
// it (drag starts past a small movement threshold, and the click after
// a drag is swallowed). Phone: a normal tap opens, scrolling the icon
// grid stays free, and press-and-hold (~450ms) lifts the icon so it
// can be dragged; releasing drops it with the same light snap. Phone
// and desktop positions persist separately, so arranging one never
// scrambles the other. Positions clamp inside the desktop above the
// taskbar.
const desktopEl = document.getElementById('desktop');
const iconsEl = document.getElementById('icons');
const iconEls = [...iconsEl.querySelectorAll('.icon')];
const ICON_SNAP = 8;
const ICON_LONG_PRESS_MS = 450;
const ICON_LONG_PRESS_SLOP = 10; // px of movement that cancels the hold
let suppressIconClickUntil = 0;
const iconPosKey = () => isPhone() ? 'iconPosPhone' : 'iconPos';

function clampIconPos(el, x, y) {
  return {
    x: Math.max(0, Math.min(desktopEl.clientWidth - el.offsetWidth, x)),
    y: Math.max(0, Math.min(desktopEl.clientHeight - el.offsetHeight, y)),
  };
}
function placeIcon(el, x, y) {
  const pos = clampIconPos(el, x, y);
  el.style.left = pos.x + 'px';
  el.style.top = pos.y + 'px';
  return pos;
}
// Switch the grid to absolute spots, keeping every icon exactly where
// it currently sits unless a saved position says otherwise.
function enterFreeform() {
  if (iconsEl.classList.contains('freeform')) return;
  const desk = desktopEl.getBoundingClientRect();
  const spots = iconEls.map(el => {
    const r = el.getBoundingClientRect();
    return { el, x: r.left - desk.left, y: r.top - desk.top };
  });
  iconsEl.classList.add('freeform');
  spots.forEach(({ el, x, y }) => placeIcon(el, x, y));
}
function exitFreeform() {
  iconsEl.classList.remove('freeform');
  iconEls.forEach(el => { el.style.left = ''; el.style.top = ''; });
}
function applySavedIconPos() {
  const saved = store[iconPosKey()];
  if (!saved || !Object.keys(saved).length) { exitFreeform(); return; }
  enterFreeform();
  iconEls.forEach(el => {
    const pos = saved[el.dataset.open];
    if (pos && Number.isFinite(pos.x) && Number.isFinite(pos.y))
      placeIcon(el, pos.x, pos.y);
    else placeIcon(el, parseFloat(el.style.left) || 0,
      parseFloat(el.style.top) || 0); // re-clamp to current size
  });
}
function persistIconPos() {
  const saved = {};
  iconEls.forEach(el => {
    saved[el.dataset.open] = {
      x: Math.round(parseFloat(el.style.left) || 0),
      y: Math.round(parseFloat(el.style.top) || 0),
    };
  });
  store[iconPosKey()] = saved;
  save();
}
iconEls.forEach(el => {
  el.title = 'Tap to open · drag to move (phone: press and hold)';
  // Swallow the click that follows a drag so dropping never opens.
  el.addEventListener('click', e => {
    if (Date.now() < suppressIconClickUntil) {
      e.preventDefault();
      e.stopPropagation();
    }
  }, true);
  // A phone long-press must lift the icon, not open a context menu.
  el.addEventListener('contextmenu', e => { if (isPhone()) e.preventDefault(); });
  el.addEventListener('pointerdown', e => {
    if (e.button !== 0 || e.isPrimary === false) return;
    const phone = isPhone();
    const pointerId = e.pointerId;
    const startX = e.clientX, startY = e.clientY;
    let dragging = false, cancelled = false, origin = null, holdTimer = null;
    const beginDrag = () => {
      dragging = true;
      enterFreeform();
      origin = {
        x: parseFloat(el.style.left) || 0,
        y: parseFloat(el.style.top) || 0,
      };
      el.classList.add('dragging');
      if (phone) {
        el.classList.add('lifted'); // scale + shadow cue
        try { navigator.vibrate && navigator.vibrate(15); } catch (err) { /* no haptics */ }
      }
      try { el.setPointerCapture(pointerId); } catch (err) { /* already released */ }
    };
    // Once lifted, the drag owns the touch: no grid scroll underneath.
    // Before the lift nothing is prevented, so scrolling stays free.
    const touchMove = ev => { if (dragging) ev.preventDefault(); };
    const move = ev => {
      if (ev.pointerId !== pointerId || cancelled) return;
      const dx = ev.clientX - startX, dy = ev.clientY - startY;
      if (!dragging) {
        if (phone) {
          // Moving before the hold lands means scroll/tap, not drag.
          if (Math.hypot(dx, dy) > ICON_LONG_PRESS_SLOP) {
            cancelled = true;
            if (holdTimer) clearTimeout(holdTimer);
          }
          return;
        }
        if (Math.hypot(dx, dy) < 6) return; // still a click
        beginDrag();
      }
      ev.preventDefault();
      placeIcon(el, origin.x + dx, origin.y + dy);
    };
    const finish = () => {
      if (holdTimer) clearTimeout(holdTimer);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', finish);
      el.removeEventListener('pointercancel', finish);
      el.removeEventListener('touchmove', touchMove);
      if (!dragging) return; // plain tap/click: opens as usual
      el.classList.remove('dragging', 'lifted');
      // Light snap-to-grid, then clamp so it can never hide under
      // the taskbar or off the desktop edge.
      placeIcon(el,
        Math.round((parseFloat(el.style.left) || 0) / ICON_SNAP) * ICON_SNAP,
        Math.round((parseFloat(el.style.top) || 0) / ICON_SNAP) * ICON_SNAP);
      persistIconPos();
      suppressIconClickUntil = Date.now() + 350;
    };
    if (phone) {
      holdTimer = setTimeout(() => { if (!cancelled) beginDrag(); },
        ICON_LONG_PRESS_MS);
    }
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', finish);
    el.addEventListener('pointercancel', finish);
    el.addEventListener('touchmove', touchMove, { passive: false });
  });
});
document.getElementById('reset-icons').addEventListener('click', () => {
  delete store.iconPos;
  delete store.iconPosPhone;
  save();
  exitFreeform(); // back to the tidy wrapping grid
  startMenu.hidden = true;
  beep('tap');
});
let iconsWerePhone = isPhone();
window.addEventListener('resize', () => {
  const phone = isPhone();
  if (phone !== iconsWerePhone) {
    // Crossing phone/desktop: each form factor keeps its own layout.
    iconsWerePhone = phone;
    exitFreeform();
  }
  applySavedIconPos(); // restore + re-clamp saved spots to the new size
});
applySavedIconPos();
function tickClock() {
  const now = new Date();
  document.getElementById('clock').textContent =
    now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}
tickClock();
setInterval(tickClock, 20000);

// ---------- Who's playing: picker on game open + title-bar chip ----------
// Kids share one device, so a game opened from closed asks who's
// playing before stars/bests can land on the wrong name. Dismissal is
// per window-open only: close and reopen asks again; levels and runs
// inside one open session never re-ask. The small player chip in each
// game title bar switches player mid-session. With no profiles yet the
// prompt is a non-blocking bar (add a name, or play as Guest) instead
// of an overlay.
function safeColor(color) {
  return /^#[0-9a-f]{6}$/i.test(color || '') ? color : '#7d3c98';
}
function createPlayerChrome(win, id) {
  const bar = win.querySelector('.titlebar');
  const btns = win.querySelector('.win-btns');
  const chip = document.createElement('button');
  chip.type = 'button';
  chip.className = 'player-chip';
  chip.dataset.playerChip = id;
  chip.setAttribute('aria-expanded', 'false');
  chip.onclick = () => {
    const prompt = win.querySelector('.player-prompt');
    if (playerGateOpen(id) || (prompt && !prompt.hidden)) dismissPlayerGate(id);
    else showPlayerGate(id, { focusPrompt: true });
  };
  bar.insertBefore(chip, btns);
  const prompt = document.createElement('div');
  prompt.className = 'player-prompt';
  prompt.hidden = true;
  win.insertBefore(prompt, win.querySelector('.window-body'));
  const gate = document.createElement('div');
  gate.className = 'player-gate';
  gate.hidden = true;
  gate.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); dismissPlayerGate(id); }
  });
  win.appendChild(gate);
  updatePlayerChip(win);
}
function updatePlayerChip(win) {
  const chip = win.querySelector('.player-chip');
  if (!chip) return;
  const p = currentProfile();
  chip.innerHTML = p
    ? `<span class="player-chip-dot" style="background:${safeColor(p.color)}" aria-hidden="true">${escapeHtml(p.name.slice(0, 1).toUpperCase())}</span>` +
      `<span class="player-chip-name">${escapeHtml(p.name)}</span><span aria-hidden="true">▾</span>`
    : `<span aria-hidden="true">👤</span><span class="player-chip-name">Guest</span><span aria-hidden="true">▾</span>`;
  chip.title = p ? `Playing as ${p.name} — tap to switch player`
    : 'Playing as Guest — tap to pick a player';
  chip.setAttribute('aria-label', chip.title);
}
function renderPlayerChrome() {
  GAME_IDS.forEach(id => {
    const win = windows.get(id);
    if (win) updatePlayerChip(win);
  });
}
function playerGateOpen(id) {
  const win = windows.get(id);
  const gate = win && win.querySelector('.player-gate');
  return !!gate && !gate.hidden;
}
function showPlayerGate(id, opts = {}) {
  const win = windows.get(id);
  if (!win) return;
  if (id === 'runner' && runnerApi) runnerApi.pause();
  if (id === 'rover' && roverApi) roverApi.pause();
  if (id === 'breaker' && breakerApi) breakerApi.pause();
  if (id === 'missile' && missileApi) missileApi.pause();
  renderPlayerChrome();
  const gate = win.querySelector('.player-gate');
  const prompt = win.querySelector('.player-prompt');
  const chip = win.querySelector('.player-chip');
  if (!store.profiles.length) {
    // No profiles: prompt to add one, but never block the game.
    gate.hidden = true;
    renderPlayerPrompt(id);
    prompt.hidden = false;
    if (chip) chip.setAttribute('aria-expanded', 'true');
    if (opts.focusPrompt) {
      const input = prompt.querySelector('input');
      if (input) input.focus();
    }
    return;
  }
  prompt.hidden = true;
  renderPlayerGate(id);
  gate.hidden = false;
  if (chip) chip.setAttribute('aria-expanded', 'true');
  growWindowForPicker(id);
  if (opts.focusAdd) {
    const input = gate.querySelector('.player-gate-add input');
    if (input) { input.value = ''; input.focus({ preventScroll: true }); }
    return;
  }
  const first = gate.querySelector('.play-as-current, .player-gate-chip');
  if (first) first.focus({ preventScroll: true });
}
function hidePlayerGate(id) {
  const win = windows.get(id);
  if (!win) return;
  const gate = win.querySelector('.player-gate');
  const prompt = win.querySelector('.player-prompt');
  const chip = win.querySelector('.player-chip');
  if (gate) gate.hidden = true;
  if (prompt) prompt.hidden = true;
  if (chip) chip.setAttribute('aria-expanded', 'false');
}
function dismissPlayerGate(id) {
  hidePlayerGate(id);
  if (id === 'runner' && runnerApi) runnerApi.focusStage();
  if (id === 'breaker' && breakerApi) breakerApi.focusStage();
  if (id === 'missile' && missileApi) missileApi.focusStage();
}
function choosePlayer(playerId, gameId) {
  setCurrentPlayer(playerId);
  beep('tap');
  dismissPlayerGate(gameId);
}
function playerChipButton(p, gameId) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'player-btn player-gate-chip' +
    (p && p.id === store.currentId ? ' current' : '') +
    (!p && !store.currentId ? ' current' : '');
  b.setAttribute('aria-pressed',
    String(p ? p.id === store.currentId : !store.currentId));
  b.innerHTML = p
    ? `<span class="avatar" style="background:${safeColor(p.color)}">${escapeHtml(p.name.slice(0, 1).toUpperCase())}</span>` +
      `<span class="player-gate-name">${escapeHtml(p.name)}</span>` +
      `<span class="muted">★ ${totalStars(p)}</span>` +
      (p.id === store.currentId ? '<span aria-hidden="true">✓</span>' : '')
    : `<span class="avatar guest-avatar" aria-hidden="true">👤</span>` +
      `<span class="player-gate-name">Guest</span>` +
      `<span class="muted">no saved stars</span>` +
      (!store.currentId ? '<span aria-hidden="true">✓</span>' : '');
  b.onclick = () => choosePlayer(p ? p.id : null, gameId);
  return b;
}
function addPlayerForm(gameId, placeholder) {
  const form = document.createElement('form');
  form.className = 'add-player player-gate-add';
  form.innerHTML =
    `<input type="text" maxlength="20" placeholder="${placeholder}" aria-label="New player name">` +
    `<button type="submit">＋ Add player</button>`;
  form.addEventListener('submit', e => {
    e.preventDefault();
    const name = form.querySelector('input').value.trim();
    if (!name) return;
    const profile = addPlayer(name);
    beep('win');
    // Batch entry (David Dec 21): adding a name selects them but
    // keeps the picker open with focus back in the cleared text box,
    // so a whole family can be typed in with Enter, Enter, Enter —
    // no clicking back in. Tap Play as / a name / Guest when done.
    setCurrentPlayer(profile.id);
    showPlayerGate(gameId, { focusAdd: true });
  });
  return form;
}
function renderPlayerGate(id) {
  const win = windows.get(id);
  const gate = win.querySelector('.player-gate');
  const current = currentProfile();
  gate.innerHTML = '';
  const card = document.createElement('div');
  card.className = 'player-gate-card';
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-label', "Who's playing?");
  const head = document.createElement('div');
  head.className = 'player-gate-head';
  head.innerHTML = `<b>Who's playing?</b>` +
    `<span>Pick your name so stars and bests save to the right person.</span>`;
  card.appendChild(head);
  if (current) {
    const play = document.createElement('button');
    play.type = 'button';
    play.className = 'play-as-current';
    play.textContent = `▶ Play as ${current.name}`;
    play.onclick = () => choosePlayer(current.id, id);
    card.appendChild(play);
  }
  const grid = document.createElement('div');
  grid.className = 'player-gate-grid';
  store.profiles.forEach(p => grid.appendChild(playerChipButton(p, id)));
  grid.appendChild(playerChipButton(null, id)); // Guest
  card.appendChild(grid);
  card.appendChild(addPlayerForm(id, 'New player name'));
  gate.appendChild(card);
}
function renderPlayerPrompt(id) {
  const win = windows.get(id);
  const prompt = win.querySelector('.player-prompt');
  prompt.innerHTML =
    `<span class="player-prompt-text">👤 Playing as <b>Guest</b> — add a name ` +
    `to save stars and bests, or just play.</span>`;
  prompt.appendChild(addPlayerForm(id, 'Your name'));
  const guest = document.createElement('button');
  guest.type = 'button';
  guest.className = 'player-prompt-guest';
  guest.textContent = 'Play as Guest';
  guest.onclick = () => choosePlayer(null, id);
  prompt.appendChild(guest);
}
function addPlayer(name) {
  const profile = {
    id: 'p' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36),
    name,
    color: COLORS[store.profiles.length % COLORS.length],
    stars: { rover: {}, lights: {}, runner: {}, dungeon: {}, kingdom: {}, breaker: {}, missile: {} },
    bests: { rover: {}, lights: {}, runner: {}, dungeon: {}, kingdom: {}, breaker: {}, missile: {} }
  };
  store.profiles.push(profile);
  return profile;
}
function setCurrentPlayer(playerId) {
  store.currentId = store.profiles.some(p => p.id === playerId) ? playerId : null;
  save();
  syncPlayerUI();
}
function syncPlayerUI() {
  updateTray();
  renderPlayerChrome();
  // Every game's stars/bests/HUD belong to whoever is playing now.
  if (roverApi) roverApi.refresh();
  if (lightsApi) lightsApi.refresh();
  if (runnerApi) runnerApi.refresh();
  if (dungeonApi) dungeonApi.refresh();
  if (kingdomApi) kingdomApi.refresh();
  if (breakerApi) breakerApi.refresh();
  if (missileApi) missileApi.refresh();
  const playersWin = windows.get('players');
  if (playersWin && !playersWin.hidden) renderPlayers();
  updateBackupSummary();
  const boardWin = windows.get('leaderboard');
  if (boardWin && !boardWin.hidden) renderLeaderboard();
}

// ---------- Profiles ----------
function updateTray() {
  const p = currentProfile();
  document.getElementById('tray-player').textContent = p ? `👤 ${p.name}` : '👤 Guest';
}

// ---------- Backup / restore progress ----------
// Progress lives in this browser on this device. Updates and reloads
// keep it; clearing site data erases it. A backup file/code is the
// safety net — and the way to move progress to another device.
function refreshAfterImport() {
  save();
  stopMusic();
  applyTheme(currentTheme(), false);
  renderThemes();
  renderMusic();
  updateMusicBtn();
  exitFreeform();
  applySavedIconPos();
  syncPlayerUI();
  renderPlayers();
  updateBackupSummary();
  const boardWin = windows.get('leaderboard');
  if (boardWin && !boardWin.hidden) renderLeaderboard();
}
function importBackupText(text, mode, statusEl) {
  let parsed;
  try {
    parsed = parseBackup(text);
  } catch (e) {
    statusEl.textContent = e.message;
    return;
  }
  const { players, stars } = parsed.summary;
  const when = parsed.backup && parsed.backup.exportedAt
    ? ` from ${String(parsed.backup.exportedAt).slice(0, 10)}` : '';
  const action = mode === 'replace'
    ? 'Replace everything on this device with this backup? What is here now will be overwritten.'
    : 'Merge this backup in? For each player, the higher stars and bests win — nobody loses progress.';
  if (!window.confirm(
      `Backup${when}: ${players} player${players === 1 ? '' : 's'}, ★ ${stars} total.\n\n${action}`)) {
    statusEl.textContent = 'Restore cancelled — nothing changed.';
    return;
  }
  store = mode === 'replace' ? parsed.store : mergeStores(store, parsed.store);
  refreshAfterImport();
  const el = document.querySelector('.backup-status');
  if (el) el.textContent =
    `Restored (${mode}): ${store.profiles.length} players on this device now.`;
  beep('win');
}
function markBackedUp() {
  store.lastBackupAt = new Date().toISOString();
  delete store.backupSnoozedUntil;
  save();
  hideBackupReminder();
  updateBackupSummary();
}
function lastBackupText() {
  const t = Date.parse(store.lastBackupAt || '');
  if (!Number.isFinite(t)) return 'No backup yet on this device.';
  const day = new Date(t).toLocaleDateString(undefined,
    { month: 'short', day: 'numeric', year: 'numeric' });
  return `Last backup: ${day}.`;
}
function downloadBackup(status, prefix = '') {
  const blob = new Blob([JSON.stringify(makeBackup(store), null, 2)],
    { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = backupFilename();
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  markBackedUp();
  status.textContent = prefix +
    'Backup file downloaded. Keep it somewhere safe.';
  beep('tap');
}
// Share is the route into a chosen folder (e.g. Drive Backups);
// download always lands where the browser decides. Android cascade
// (Hasmada, Dec 23): most share-friendly label first (.txt), next
// candidate on rejection, stop only on AbortError (user cancelled —
// not a backup), omit title, and fall back to download naming the
// actual error so a screenshot identifies the failing path.
async function shareBackup(status) {
  const text = JSON.stringify(makeBackup(store), null, 2);
  if (!navigator.share || typeof File === 'undefined') {
    downloadBackup(status, 'Sharing is not available here, so ');
    return;
  }
  let lastError = null;
  for (const candidate of backupShareCandidates()) {
    const file = new File([text], candidate.name, { type: candidate.type });
    if (navigator.canShare && !navigator.canShare({ files: [file] })) {
      lastError = lastError || { name: 'NotSupportedError' };
      continue;
    }
    try {
      await navigator.share({ files: [file] });
      markBackedUp();
      status.textContent =
        'Backup shared. Save it somewhere safe, like a Drive Backups folder.';
      beep('tap');
      return;
    } catch (e) {
      if (e && e.name === 'AbortError') {
        status.textContent =
          'Share cancelled — no backup was saved. Tap Share or Download when ready.';
        return;
      }
      lastError = e;
    }
  }
  downloadBackup(status,
    `Sharing failed (${(lastError && lastError.name) || 'unknown error'}), so `);
}
function wireBackupCard(root) {
  const status = root.querySelector('.backup-status');
  const restoreMode = () =>
    root.querySelector('input[name="backup-mode"]:checked')?.value || 'merge';
  root.querySelector('.backup-share').onclick = () => shareBackup(status);
  root.querySelector('.backup-download').onclick = () =>
    downloadBackup(status);
  root.querySelector('.backup-copy').onclick = async () => {
    const code = backupToCode(makeBackup(store));
    const box = root.querySelector('.backup-code');
    box.value = code;
    try {
      await navigator.clipboard.writeText(code);
      status.textContent = 'Backup code copied — paste it into a note or message to yourself.';
    } catch (e) {
      box.focus();
      box.select();
      status.textContent = 'Copy the backup code from the box below.';
    }
    beep('tap');
  };
  const fileInput = root.querySelector('.backup-file');
  root.querySelector('.backup-import-file').onclick = () => fileInput.click();
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files && fileInput.files[0];
    fileInput.value = '';
    if (!file) return;
    importBackupText(await file.text(), restoreMode(), status);
  });
  root.querySelector('.backup-import-code').onclick = () => {
    importBackupText(root.querySelector('.backup-code').value, restoreMode(), status);
  };
}

function backupSummaryText() {
  const stars = store.profiles.reduce((sum, p) => sum + totalStars(p), 0);
  return `${store.profiles.length} player${store.profiles.length === 1 ? '' : 's'} · ★ ${stars} total on this device`;
}
function updateBackupSummary() {
  const el = document.querySelector('#backup-root .backup-summary');
  if (el) el.textContent = backupSummaryText();
  const last = document.querySelector('#backup-root .backup-last');
  if (last) last.textContent = lastBackupText();
}
function renderBackup() {
  const root = document.getElementById('backup-root');
  if (!root) return;
  root.innerHTML = `
    <div class="backup-simple">
      <div class="backup-current">
        <p class="backup-summary">${backupSummaryText()}</p>
        <p class="backup-current-note">Saved in this browser on this device. Updates keep it; clearing site data can erase it.</p>
        <p class="backup-last">${lastBackupText()}</p>
        <p class="backup-build">Game Portal build ${BUILD_NUMBER}</p>
      </div>

      <section class="rule-card backup-section" aria-labelledby="backup-save-title">
        <h4 id="backup-save-title"><span class="rule-card-icon" aria-hidden="true">⬇</span>Save a copy</h4>
        <p class="backup-section-copy">Share it to a safe folder (like Drive Backups), or download it. If this device loses progress, Restore below brings it back. A weekly reminder nudges you; the backup itself is one tap.</p>
        <div class="backup-save-buttons">
          <button type="button" class="primary backup-share backup-big-button">📤 Share backup</button>
          <button type="button" class="backup-download backup-big-button">⬇ Download backup file</button>
        </div>
        <p class="backup-status" role="status"></p>
      </section>

      <section class="rule-card backup-section" aria-labelledby="backup-restore-title">
        <h4 id="backup-restore-title"><span class="rule-card-icon" aria-hidden="true">↩</span>Restore</h4>
        <ol class="backup-steps">
          <li><span>1</span><p>Tap <b>Choose backup file</b>.</p></li>
          <li><span>2</span><p>Pick the backup file you saved.</p></li>
          <li><span>3</span><p>Check the player and star counts, then confirm.</p></li>
        </ol>
        <fieldset class="backup-mode-choices">
          <legend>When restoring</legend>
          <label class="backup-mode-choice">
            <input type="radio" name="backup-mode" value="merge" checked>
            <span><b>Merge <span class="backup-recommended">Recommended</span></b>
            <small>Keep the higher stars and bests. Nobody loses progress.</small></span>
          </label>
          <label class="backup-mode-choice">
            <input type="radio" name="backup-mode" value="replace">
            <span><b>Replace everything</b>
            <small>Use only the backup. What is on this device now is overwritten.</small></span>
          </label>
        </fieldset>
        <button type="button" class="backup-import-file backup-big-button">Choose backup file…</button>
        <input type="file" class="backup-file" accept=".json,.txt,application/json,text/plain" hidden>
      </section>

      <details class="backup-other-ways">
        <summary>Other ways <span>backup code</span></summary>
        <div class="backup-other-body">
          <p>Use a code instead of a file — for example, paste it into a note to yourself.</p>
          <button type="button" class="backup-copy backup-secondary-button">Copy backup code</button>
          <label class="backup-code-label" for="backup-code-box">Backup code</label>
          <textarea id="backup-code-box" class="backup-code" rows="3" spellcheck="false"
            placeholder="A copied code appears here. To restore, paste a code here."
            aria-label="Backup code"></textarea>
          <button type="button" class="backup-import-code backup-secondary-button">Restore pasted code</button>
          <p class="backup-other-note">Restoring a code uses the Merge / Replace choice above.</p>
        </div>
      </details>
    </div>`;
  wireBackupCard(root);
}

function renderPlayers(opts = {}) {
  const root = document.getElementById('players-root');
  root.innerHTML = `
    <p>Tap your name. No password — this is a family computer.
    Stars are saved on this device under your name.</p>
    <div class="player-list"></div>
    <form class="add-player">
      <input type="text" maxlength="20" placeholder="New player name" aria-label="New player name">
      <button type="submit">Add player</button>
    </form>
    <p class="mini-note backup-pointer"><span aria-hidden="true">💾</span><span>Progress backup has its own <b>Backup</b> icon.</span><button type="button" class="backup-open">Open Backup</button></p>`;
  const list = root.querySelector('.player-list');
  if (!store.profiles.length)
    list.innerHTML = '<p class="muted">No players yet. Add the first player below.</p>';
  store.profiles.forEach(p => {
    const row = document.createElement('div');
    row.className = 'player-row';
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'player-btn' + (p.id === store.currentId ? ' current' : '');
    b.innerHTML = `<span class="avatar" style="background:${p.color}">${escapeHtml(p.name.slice(0, 1).toUpperCase())}</span>
      <span>${escapeHtml(p.name)}</span><span class="muted">★ ${totalStars(p)}</span>`;
    b.onclick = () => {
      setCurrentPlayer(p.id); renderPlayers(); beep('tap');
    };
    row.appendChild(b);
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'player-remove';
    remove.textContent = '✕';
    remove.title = `Remove ${p.name}`;
    remove.setAttribute('aria-label', `Remove ${p.name}`);
    remove.onclick = e => {
      e.stopPropagation(); // removing must never select the player
      e.preventDefault();
      if (!window.confirm(`Remove ${p.name}? Their stars will be deleted too.`)) return;
      store.profiles = store.profiles.filter(other => other.id !== p.id);
      if (store.currentId === p.id) store.currentId = null; // back to Guest
      save(); syncPlayerUI(); renderPlayers();
    };
    row.appendChild(remove);
    list.appendChild(row);
  });
  root.querySelector('.add-player').addEventListener('submit', e => {
    e.preventDefault();
    const input = root.querySelector('input');
    const name = input.value.trim();
    if (!name) return;
    const profile = addPlayer(name);
    setCurrentPlayer(profile.id);
    // Batch entry: re-render with focus back in the cleared box.
    renderPlayers({ focusAdd: true }); beep('win');
  });
  root.querySelector('.backup-open').onclick = () => openWindow('backup');
  growWindowForPlayers();
  if (opts.focusAdd) {
    const input = root.querySelector('.add-player input');
    if (input) { input.value = ''; input.focus({ preventScroll: true }); }
  }
}
function escapeHtml(s) {
  return s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// ---------- Leaderboard ----------
// Summary totals up top, then one retro file-folder per game
// (David Dec 21): tap a folder tab to open its chart, tap again to
// close it, so the board never becomes one long scroll as games are
// added. Open/closed state is remembered for the session.
const boardOpenFolders = new Set(['rover']);
function boardFolder(id, icon, title, subtitle, tableHtml) {
  const open = boardOpenFolders.has(id);
  return `<section class="board-folder${open ? ' open' : ''}">` +
    `<button type="button" class="board-folder-head" data-board-folder="${id}" ` +
    `aria-expanded="${open}" aria-controls="board-folder-${id}">` +
    `<span class="board-folder-tab">${icon} ${title}</span>` +
    `<span class="board-folder-sub">${subtitle}</span>` +
    `<span class="board-folder-chevron" aria-hidden="true">${open ? '▾' : '▸'}</span>` +
    `</button>` +
    `<div class="board-folder-body" id="board-folder-${id}"${open ? '' : ' hidden'}>` +
    `<div class="board-scroll">${tableHtml}</div></div></section>`;
}
function renderLeaderboard() {
  const root = document.getElementById('leaderboard-root');
  if (!store.profiles.length) {
    root.innerHTML = '<p>No players yet. Open <b>Who\'s Playing</b>, add a name, then earn stars in Rover Commands, Lights Out, Runner, Dungeon Crawler, Tiny Kingdom, Brick Breaker, and Missile Defense.</p>';
    return;
  }
  const ranked = [...store.profiles].sort((a, b) => totalStars(b) - totalStars(a));
  const leader = game => {
    const scores = ranked.map(p => ({ p, stars: gameStars(p, game) }));
    const topStars = Math.max(...scores.map(score => score.stars));
    if (topStars === 0) return 'No stars yet';
    const leaders = scores.filter(score => score.stars === topStars)
      .map(score => escapeHtml(score.p.name));
    if (leaders.length === 1) return `${leaders[0]} ★ ${topStars}`;
    const shown = leaders.slice(0, 2).join(' + ');
    const rest = leaders.length > 2 ? ` + ${leaders.length - 2} more` : '';
    return `Tied: ${shown}${rest} ★ ${topStars}`;
  };
  let html = '<h3>🏆 Family total stars</h3><div class="board-scroll">' +
    '<table class="board-table"><tr><th>Player</th><th>★ Total</th><th>Rover ★</th><th>Lights Out ★</th><th>Runner ★</th><th>Dungeon ★</th><th>Kingdom ★</th><th>Breaker ★</th><th>Missile ★</th></tr>';
  ranked.forEach(p => {
    html += `<tr><td>${escapeHtml(p.name)}</td><td>★ ${totalStars(p)}</td><td>★ ${gameStars(p, 'rover')}</td><td>★ ${gameStars(p, 'lights')}</td><td>★ ${gameStars(p, 'runner')}</td><td>★ ${gameStars(p, 'dungeon')}</td><td>★ ${gameStars(p, 'kingdom')}</td><td>★ ${gameStars(p, 'breaker')}</td><td>★ ${gameStars(p, 'missile')}</td></tr>`;
  });
  html += '</table></div><p class="muted board-hint">Open a game folder for its full chart.</p>';

  let roverTable = '<table class="board-table"><tr><th>Level</th>' +
    ranked.map(p => `<th>${escapeHtml(p.name)}</th>`).join('') + '</tr>';
  LEVELS.forEach(l => {
    roverTable += `<tr><td>${l.name}</td>` + ranked.map(p => {
      const st = ((p.stars || {}).rover || {})[l.id] || 0;
      const best = (((p.bests || {}).rover) || {})[l.id]?.best;
      return `<td>${st ? '★'.repeat(st) : '—'}${best ? ` <span class="muted">${best.chips} chips · ${best.bumps} bump${best.bumps === 1 ? '' : 's'}</span>` : ''}</td>`;
    }).join('') + '</tr>';
  });
  roverTable += '</table>';
  html += boardFolder('rover', '🤖', 'Rover Commands — stars per level',
    `${leader('rover')} · ${LEVELS.length} levels`, roverTable);

  let lightsTable = '<table class="board-table"><tr><th>Lane</th>' +
    ranked.map(p => `<th>${escapeHtml(p.name)}</th>`).join('') + '</tr>';
  LANES.forEach(l => {
    lightsTable += `<tr><td>${l.name} ${l.size}×${l.size}</td>` + ranked.map(p => {
      const st = ((p.stars || {}).lights || {})[l.id] || 0;
      const best = (((p.bests || {}).lights) || {})[l.id]?.best;
      return `<td>${st ? '★'.repeat(st) : '—'}${best ? ` <span class="muted">best ${best.moves} moves</span>` : ''}</td>`;
    }).join('') + '</tr>';
  });
  lightsTable += '</table>';
  html += boardFolder('lights', '◉', 'Lights Out — best stars per lane',
    `${leader('lights')} · ${LANES.length} lanes`, lightsTable);

  let runnerTable = '<table class="board-table"><tr><th>Board</th>' +
    ranked.map(p => `<th>${escapeHtml(p.name)}</th>`).join('') + '</tr>';
  MECHANICS.forEach(m => RUNNER_LANES.forEach(l => {
    const k = boardKey(m.id, l.id);
    runnerTable += `<tr><td>${m.name} · ${l.name}</td>` + ranked.map(p => {
      const st = ((p.stars || {}).runner || {})[k] || 0;
      const best = (((p.bests || {}).runner) || {})[k] || 0;
      return `<td>${st ? '★'.repeat(st) : '—'}${best ? ` ${best}m` : ''}</td>`;
    }).join('') + '</tr>';
  }));
  runnerTable += '</table>';
  html += boardFolder('runner', '🏃', 'Runner — best stars and distance per mechanic and lane',
    `${leader('runner')} · ${MECHANICS.length * RUNNER_LANES.length} boards`, runnerTable);

  let dungeonTable = '<table class="board-table"><tr><th>Floor</th>' +
    ranked.map(p => `<th>${escapeHtml(p.name)}</th>`).join('') + '</tr>';
  FLOORS.forEach(fl => {
    dungeonTable += `<tr><td>${fl.name}</td>` + ranked.map(p => {
      const st = ((p.stars || {}).dungeon || {})[fl.id] || 0;
      const best = (((p.bests || {}).dungeon) || {})[fl.id]?.best;
      return `<td>${st ? '★'.repeat(st) : '—'}${best ? ` <span class="muted">best ${best.moves} moves · ${best.gold || 0} gold</span>` : ''}</td>`;
    }).join('') + '</tr>';
  });
  dungeonTable += '</table>';
  html += boardFolder('dungeon', '⚔️', 'Dungeon Crawler — stars per floor',
    `${leader('dungeon')} · ${FLOORS.length} floors`, dungeonTable);

  let kingdomTable = '<table class="board-table"><tr><th>Scenario</th>' +
    ranked.map(p => `<th>${escapeHtml(p.name)}</th>`).join('') + '</tr>';
  SCENARIOS.forEach(sc => DIFFICULTIES.forEach(d => {
    const k = kingdomKey(sc.id, d.id);
    kingdomTable += `<tr><td>${sc.name} · ${d.name}</td>` + ranked.map(p => {
      const st = ((p.stars || {}).kingdom || {})[k] || 0;
      const best = (((p.bests || {}).kingdom) || {})[k]?.best;
      const last = (((p.bests || {}).kingdom) || {})[k]?.last;
      return `<td>${st ? '★'.repeat(st) : '—'}${best ? ` <span class="muted">won in ${best.turns} turns</span>` : last ? ` <span class="muted">fell turn ${last.turns}</span>` : ''}</td>`;
    }).join('') + '</tr>';
  }));
  kingdomTable += '</table>';
  html += boardFolder('kingdom', '👑', 'Tiny Kingdom — stars per scenario',
    `${leader('kingdom')} · ${SCENARIOS.length} scenarios × ${DIFFICULTIES.length} difficulties`, kingdomTable);

  let breakerTable = '<table class="board-table"><tr><th>Level</th>' +
    ranked.map(p => `<th>${escapeHtml(p.name)}</th>`).join('') + '</tr>';
  BREAKER_LEVELS.forEach(l => {
    breakerTable += `<tr><td>${l.name}</td>` + ranked.map(p => {
      const st = ((p.stars || {}).breaker || {})[l.id] || 0;
      const best = (((p.bests || {}).breaker) || {})[l.id]?.best;
      const last = (((p.bests || {}).breaker) || {})[l.id]?.last;
      return `<td>${st ? '★'.repeat(st) : '—'}${best ? ` <span class="muted">best ${best.score} points</span>` : last ? ` <span class="muted">last ${last.score} points</span>` : ''}</td>`;
    }).join('') + '</tr>';
  });
  breakerTable += '</table>';
  html += boardFolder('breaker', '🧱', 'Brick Breaker — stars per level',
    `${leader('breaker')} · ${BREAKER_LEVELS.length} levels`, breakerTable);

  let missileTable = '<table class="board-table"><tr><th>Lane</th>' +
    ranked.map(p => `<th>${escapeHtml(p.name)}</th>`).join('') + '</tr>';
  MISSILE_LANES.forEach(l => {
    missileTable += `<tr><td>${l.name}</td>` + ranked.map(p => {
      const st = ((p.stars || {}).missile || {})[l.id] || 0;
      const best = (((p.bests || {}).missile) || {})[l.id]?.best;
      const last = (((p.bests || {}).missile) || {})[l.id]?.last;
      return `<td>${st ? '★'.repeat(st) : '—'}${best ? ` <span class="muted">wave ${best.waveSurvived} survived · ${best.score} points</span>` : last ? ` <span class="muted">last wave ${last.waveSurvived} · ${last.score} points</span>` : ''}</td>`;
    }).join('') + '</tr>';
  });
  missileTable += '</table>';
  html += boardFolder('missile', '🚀', 'Missile Defense — stars per lane',
    `${leader('missile')} · ${MISSILE_LANES.length} lanes`, missileTable);

  html += `<h3 class="info-section-title">How stars work</h3>
    <div class="rule-cards">
      <section class="rule-card" aria-label="Rover Commands stars">
        <h4><span class="rule-card-icon" aria-hidden="true">🤖</span>Rover Commands</h4>
        <div class="star-row"><span class="star-mark">★</span><span>Finish the mission</span></div>
        <div class="star-row"><span class="star-mark">★★</span><span>Finish at or under par chips</span></div>
        <div class="star-row"><span class="star-mark">★★★</span><span>Par chips, no bumps</span></div>
      </section>
      <section class="rule-card" aria-label="Lights Out stars">
        <h4><span class="rule-card-icon" aria-hidden="true">◉</span>Lights Out</h4>
        <div class="star-row"><span class="star-mark">★</span><span>Solve the puzzle</span></div>
        <div class="star-row"><span class="star-mark">★★</span><span>Within par + 3 moves</span></div>
        <div class="star-row"><span class="star-mark">★★★</span><span>Par or better, no hints</span></div>
      </section>
      <section class="rule-card" aria-label="Runner stars">
        <h4><span class="rule-card-icon" aria-hidden="true">🏃</span>Runner</h4>
        <div class="star-row"><span class="star-mark">★</span><span>Chill 100m · Normal 150m · Turbo 200m</span></div>
        <div class="star-row"><span class="star-mark">★★</span><span>Chill 250m · Normal 350m · Turbo 450m</span></div>
        <div class="star-row"><span class="star-mark">★★★</span><span>Chill 500m · Normal 700m · Turbo 900m</span></div>
        <p class="rule-card-note">Same distances in Flip, Jump, and Hold.</p>
      </section>
      <section class="rule-card" aria-label="Dungeon Crawler stars">
        <h4><span class="rule-card-icon" aria-hidden="true">⚔️</span>Dungeon Crawler</h4>
        <div class="star-row"><span class="star-mark">★</span><span>Escape the floor</span></div>
        <div class="star-row"><span class="star-mark">★★</span><span>Escape within Escape par + 4 moves</span></div>
        <div class="star-row"><span class="star-mark">★★★</span><span>Perfect run: Perfect-run moves or fewer, every gold coin, no damage</span></div>
      </section>
      <section class="rule-card" aria-label="Tiny Kingdom stars">
        <h4><span class="rule-card-icon" aria-hidden="true">👑</span>Tiny Kingdom</h4>
        <div class="star-row"><span class="star-mark">★</span><span>Reach the scenario goal before the clock — starving loses</span></div>
        <div class="star-row"><span class="star-mark">★★</span><span>Reach it by the par turn</span></div>
        <div class="star-row"><span class="star-mark">★★★</span><span>Well before par, with a rich surplus</span></div>
      </section>
      <section class="rule-card" aria-label="Brick Breaker stars">
        <h4><span class="rule-card-icon" aria-hidden="true">🧱</span>Brick Breaker</h4>
        <div class="star-row"><span class="star-mark">★</span><span>Clear every breakable brick</span></div>
        <div class="star-row"><span class="star-mark">★★</span><span>Clear losing at most one ball</span></div>
        <div class="star-row"><span class="star-mark">★★★</span><span>Clear losing no balls</span></div>
      </section>
      <section class="rule-card" aria-label="Missile Defense stars">
        <h4><span class="rule-card-icon" aria-hidden="true">🚀</span>Missile Defense</h4>
        <div class="star-row"><span class="star-mark">★</span><span>Survive wave 3</span></div>
        <div class="star-row"><span class="star-mark">★★</span><span>Survive wave 5</span></div>
        <div class="star-row"><span class="star-mark">★★★</span><span>Survive wave 7 with 3+ cities standing</span></div>
      </section>
    </div>
    <div class="rule-notes">
      <p class="mini-note"><span aria-hidden="true">🎯</span><span><b>Beat your best.</b> Every game saves your best and last result.</span></p>
      <p class="mini-note"><span aria-hidden="true">🔓</span><span><b>Nothing is locked.</b> Stars are for chasing, not gating.</span></p>
    </div>`;
  root.innerHTML = html;
  root.querySelectorAll('[data-board-folder]').forEach(head => {
    head.addEventListener('click', () => {
      const id = head.dataset.boardFolder;
      const open = !boardOpenFolders.has(id);
      if (open) boardOpenFolders.add(id); else boardOpenFolders.delete(id);
      head.setAttribute('aria-expanded', String(open));
      head.closest('.board-folder').classList.toggle('open', open);
      head.querySelector('.board-folder-chevron').textContent = open ? '▾' : '▸';
      document.getElementById('board-folder-' + id).hidden = !open;
      beep('tap');
    });
  });
}

// ---------- Rover ----------
// Mounted at boot and re-checked on every open: if the root is ever
// empty (interrupted load, mixed cached assets), opening the window
// mounts the game instead of showing an empty body.
let roverMounted = false;
let roverApi = null;
function playerKey() {
  const p = currentProfile();
  return p ? p.id : 'guest';
}
function ensureRoverMounted() {
  const root = document.getElementById('rover-root');
  if (roverMounted && root.childElementCount) { roverApi.refresh(); return; }
  roverMounted = true;
  roverApi = mountRover(root, {
    playerKey,
    getStars(levelId) {
      const p = currentProfile();
      return p ? (((p.stars || {}).rover || {})[levelId] || 0) : 0;
    },
    // Beat-your-best record per level: { best, last }, each
    // { stars, chips, bumps }. Guest records live in the module.
    getBest(levelId) {
      const p = currentProfile();
      return p ? ((((p.bests || {}).rover) || {})[levelId] || null) : null;
    },
    saveResult(levelId, result, isBetter) {
      const p = currentProfile();
      if (!p) return; // guest play earns no saved stars or bests
      if (!p.stars) p.stars = {};
      if (!p.stars.rover) p.stars.rover = {};
      if (!p.bests) p.bests = {};
      if (!p.bests.rover) p.bests.rover = {};
      if (result.stars > (p.stars.rover[levelId] || 0))
        p.stars.rover[levelId] = result.stars;
      const record = p.bests.rover[levelId] || {};
      record.last = result;
      if (!record.best || isBetter(result, record.best)) record.best = result;
      p.bests.rover[levelId] = record;
      save();
    },
    beep
  });
}

// ---------- Lights Out ----------
let lightsMounted = false;
let lightsApi = null;
function ensureLightsMounted() {
  const root = document.getElementById('lights-root');
  if (lightsMounted && root.childElementCount) { lightsApi.refresh(); return; }
  lightsMounted = true;
  lightsApi = mountLightsOut(root, {
    playerKey,
    getStars(laneId) {
      const p = currentProfile();
      return p ? (((p.stars || {}).lights || {})[laneId] || 0) : 0;
    },
    // Beat-your-best record per lane: { best, last }, each
    // { moves, hints, stars }. Guest records live in the module.
    getBest(laneId) {
      const p = currentProfile();
      return p ? ((((p.bests || {}).lights) || {})[laneId] || null) : null;
    },
    saveResult(laneId, result, isBetter) {
      const p = currentProfile();
      if (!p) return; // guest play earns no saved stars or bests
      if (!p.stars) p.stars = {};
      if (!p.stars.lights) p.stars.lights = {};
      if (!p.bests) p.bests = {};
      if (!p.bests.lights) p.bests.lights = {};
      if (result.stars > (p.stars.lights[laneId] || 0))
        p.stars.lights[laneId] = result.stars;
      const record = p.bests.lights[laneId] || {};
      record.last = result;
      if (!record.best || isBetter(result, record.best)) record.best = result;
      p.bests.lights[laneId] = record;
      save();
    },
    beep
  });
}
// ---------- Runner ----------
let runnerMounted = false;
let runnerApi = null;
function ensureRunnerMounted() {
  const root = document.getElementById('runner-root');
  if (runnerMounted && root.childElementCount) { runnerApi.refresh(); return; }
  runnerMounted = true;
  runnerApi = mountRunner(root, {
    playerKey,
    getBest(k) {
      const p = currentProfile();
      return p ? ((((p.bests || {}).runner) || {})[k] || 0) : 0;
    },
    getStars(k) {
      const p = currentProfile();
      return p ? (((p.stars || {}).runner || {})[k] || 0) : 0;
    },
    saveRun(k, meters, stars) {
      const p = currentProfile();
      if (!p) return; // guest play earns no saved stars or bests
      if (!p.stars) p.stars = {};
      if (!p.stars.runner) p.stars.runner = {};
      if (!p.bests) p.bests = {};
      if (!p.bests.runner) p.bests.runner = {};
      if (meters > (p.bests.runner[k] || 0)) p.bests.runner[k] = meters;
      if (stars > (p.stars.runner[k] || 0)) p.stars.runner[k] = stars;
      save();
    },
    beep
  });
}
// ---------- Dungeon Crawler ----------
let dungeonMounted = false;
let dungeonApi = null;
function ensureDungeonMounted() {
  const root = document.getElementById('dungeon-root');
  if (dungeonMounted && root.childElementCount) { dungeonApi.refresh(); return; }
  dungeonMounted = true;
  dungeonApi = mountDungeon(root, {
    playerKey,
    getStars(floorId) {
      const p = currentProfile();
      return p ? (((p.stars || {}).dungeon || {})[floorId] || 0) : 0;
    },
    // Beat-your-best record per floor: { best, last }, each
    // { moves, gold, damage, stars }. Guest records live in the module.
    getBest(floorId) {
      const p = currentProfile();
      return p ? ((((p.bests || {}).dungeon) || {})[floorId] || null) : null;
    },
    saveResult(floorId, result, isBetter) {
      const p = currentProfile();
      if (!p) return; // guest play earns no saved stars or bests
      if (!p.stars) p.stars = {};
      if (!p.stars.dungeon) p.stars.dungeon = {};
      if (!p.bests) p.bests = {};
      if (!p.bests.dungeon) p.bests.dungeon = {};
      if (result.stars > (p.stars.dungeon[floorId] || 0))
        p.stars.dungeon[floorId] = result.stars;
      const record = p.bests.dungeon[floorId] || {};
      record.last = result;
      if (!record.best || isBetter(result, record.best)) record.best = result;
      p.bests.dungeon[floorId] = record;
      save();
    },
    beep
  });
}
// ---------- Tiny Kingdom ----------
let kingdomMounted = false;
let kingdomApi = null;
function ensureKingdomMounted() {
  const root = document.getElementById('kingdom-root');
  if (kingdomMounted && root.childElementCount) { kingdomApi.refresh(); return; }
  kingdomMounted = true;
  kingdomApi = mountKingdom(root, {
    playerKey,
    getStars(k) {
      const p = currentProfile();
      return p ? (((p.stars || {}).kingdom || {})[k] || 0) : 0;
    },
    // Beat-your-best record per scenario+difficulty: { best, last },
    // each { turns, surplus, population, buildings, stars, won }.
    // Best is only ever a win; last records falls too.
    getBest(k) {
      const p = currentProfile();
      return p ? ((((p.bests || {}).kingdom) || {})[k] || null) : null;
    },
    saveResult(k, result, isBetter) {
      const p = currentProfile();
      if (!p) return; // guest play earns no saved stars or bests
      if (!p.stars) p.stars = {};
      if (!p.stars.kingdom) p.stars.kingdom = {};
      if (!p.bests) p.bests = {};
      if (!p.bests.kingdom) p.bests.kingdom = {};
      if (result.stars > (p.stars.kingdom[k] || 0))
        p.stars.kingdom[k] = result.stars;
      const record = p.bests.kingdom[k] || {};
      record.last = result;
      if (result.won && (!record.best || isBetter(result, record.best)))
        record.best = result;
      p.bests.kingdom[k] = record;
      save();
    },
    beep
  });
}
// ---------- Brick Breaker ----------
let breakerMounted = false;
let breakerApi = null;
function ensureBreakerMounted() {
  const root = document.getElementById('breaker-root');
  if (breakerMounted && root.childElementCount) { breakerApi.refresh(); return; }
  breakerMounted = true;
  breakerApi = mountBreaker(root, {
    playerKey,
    getStars(levelId) {
      const p = currentProfile();
      return p ? (((p.stars || {}).breaker || {})[levelId] || 0) : 0;
    },
    // Beat-your-best record per level: { best, last }, each
    // { won, score, lives, livesLost, stars }. Best is only a clear.
    getBest(levelId) {
      const p = currentProfile();
      return p ? ((((p.bests || {}).breaker) || {})[levelId] || null) : null;
    },
    saveResult(levelId, result, isBetter) {
      const p = currentProfile();
      if (!p) return; // guest play earns no saved stars or bests
      if (!p.stars) p.stars = {};
      if (!p.stars.breaker) p.stars.breaker = {};
      if (!p.bests) p.bests = {};
      if (!p.bests.breaker) p.bests.breaker = {};
      if (result.stars > (p.stars.breaker[levelId] || 0))
        p.stars.breaker[levelId] = result.stars;
      const record = p.bests.breaker[levelId] || {};
      record.last = result;
      if (result.won && (!record.best || isBetter(result, record.best)))
        record.best = result;
      p.bests.breaker[levelId] = record;
      save();
    },
    beep
  });
}
// ---------- Missile Defense ----------
let missileMounted = false;
let missileApi = null;
function ensureMissileMounted() {
  const root = document.getElementById('missile-root');
  if (missileMounted && root.childElementCount) { missileApi.refresh(); return; }
  missileMounted = true;
  missileApi = mountMissile(root, {
    playerKey,
    getStars(laneId) {
      const p = currentProfile();
      return p ? (((p.stars || {}).missile || {})[laneId] || 0) : 0;
    },
    // Beat-your-best record per lane: { best, last }, each
    // { score, waveSurvived, cities, stars, won }.
    getBest(laneId) {
      const p = currentProfile();
      return p ? ((((p.bests || {}).missile) || {})[laneId] || null) : null;
    },
    saveResult(laneId, result, isBetter) {
      const p = currentProfile();
      if (!p) return; // guest play earns no saved stars or bests
      if (!p.stars) p.stars = {};
      if (!p.stars.missile) p.stars.missile = {};
      if (!p.bests) p.bests = {};
      if (!p.bests.missile) p.bests.missile = {};
      if (result.stars > (p.stars.missile[laneId] || 0))
        p.stars.missile[laneId] = result.stars;
      const record = p.bests.missile[laneId] || {};
      record.last = result;
      if (!record.best || isBetter(result, record.best))
        record.best = result;
      p.bests.missile[laneId] = record;
      save();
    },
    beep
  });
}
ensureRoverMounted();
ensureLightsMounted();
ensureRunnerMounted();
ensureDungeonMounted();
ensureKingdomMounted();
ensureBreakerMounted();
ensureMissileMounted();
applySavedSplits(); // restore each game's divider position

// Weekly backup reminder (Hasmada standard): the backup is manual,
// the reminder is the automatic part. Dismiss snoozes 3 days.
let backupReminderEl = null;
function hideBackupReminder() {
  if (backupReminderEl) { backupReminderEl.remove(); backupReminderEl = null; }
}
function maybeShowBackupReminder() {
  if (backupReminderEl || !backupReminderDue(store)) return;
  const banner = document.createElement('div');
  banner.className = 'backup-reminder';
  banner.setAttribute('role', 'status');
  banner.innerHTML = '<span><b>💾 Back up your progress?</b> ' +
    'It lives only on this device until you save a copy.</span>' +
    '<button type="button" class="primary backup-reminder-now">Back up now</button>' +
    '<button type="button" class="backup-reminder-later">Later</button>';
  banner.querySelector('.backup-reminder-now').onclick = () => {
    hideBackupReminder();
    openWindow('backup');
  };
  banner.querySelector('.backup-reminder-later').onclick = () => {
    store.backupSnoozedUntil = new Date(Date.now() +
      BACKUP_SNOOZE_DAYS * 24 * 60 * 60 * 1000).toISOString();
    save();
    hideBackupReminder();
  };
  backupReminderEl = banner;
  document.body.appendChild(banner);
}
// Storage protection against automatic eviction under pressure
// (never against manual clear-data — the backup file covers that).
if (navigator.storage && navigator.storage.persist)
  navigator.storage.persist().catch(() => {});

// ---------- Boot ----------
applyTheme(currentTheme(), false); // saved theme, or Vaporwave default
updateTray();
renderPlayerChrome();
updateMusicBtn();
updateInstallUI();
renderTaskButtons();
// Land on a clean desktop after every load/reload (including the
// update-toast Reload): no game or utility auto-opens, and who's
// playing is asked only when the user opens a game.
maybeShowBackupReminder();
