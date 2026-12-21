// Game Portal shell: windows, profiles, leaderboard, sound.
import { mountRover, LEVELS } from './games/rover.js?v=20261221-pixel-theme';
import { mountLightsOut, LANES } from './games/lightsout.js?v=20261221-pixel-theme';

const STORE_KEY = 'retro-game-portal.v1';
const COLORS = ['#c0392b', '#2471a3', '#1e8449', '#7d3c98', '#b7950b', '#ca6f1e', '#117a65', '#922b21'];

let store = load();
function load() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.profiles)) return parsed;
    }
  } catch (e) { /* fall through to fresh store */ }
  return { profiles: [], currentId: null, muted: true };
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
  return gameStars(profile, 'rover') + gameStars(profile, 'lights');
}

// ---------- Themes (live lab: switch instantly, choice persisted) ----------
const THEMES = [
  { id: 'vaporwave', name: 'Vaporwave Sunset',
    vibe: 'Sunset gradient, chrome title, candy neon. The current look.',
    music: 'Dreamy pads + arpeggio · 96 BPM' },
  { id: 'sleek', name: 'Sleek Neon',
    vibe: 'Deep slate city grid, glass panels, diagonal light streaks. Grown-up.',
    music: 'Chill synthwave glide · 92 BPM' },
  { id: 'terminal', name: 'Exapunks Terminal',
    vibe: 'Charcoal code panels: phosphor green, amber, glyph columns, sharp corners.',
    music: 'Ambient industrial pad · 84 BPM' },
  { id: 'arcade', name: 'Arcade Cabinet',
    vibe: 'Black cabinet starfield, marquee stripes, confetti pixels, primary neon.',
    music: 'Warm synth-funk groove · 98 BPM' },
  { id: 'cyberdeck', name: 'Cyberdeck',
    vibe: 'Modern hacker deck: black glass, portal ring, HUD brackets, clipped corners.',
    music: 'Deep ambient pulse · 88 BPM' },
  { id: 'retro', name: 'Retro Desktop',
    vibe: 'Fun retro OS: gray beveled windows, navy title bars, teal wallpaper, retrowave accents.',
    music: 'Soft retro synth keys · 90 BPM' },
  { id: 'space', name: 'Space Station',
    vibe: 'Dark hull panels, rivets and seams, orange accents, starfield viewport.',
    music: 'Deep synth pads · 86 BPM' },
  { id: 'dungeon', name: 'Dungeon',
    vibe: 'Dark stone, torchlight amber glow, parchment panels, a touch of fantasy serif.',
    music: 'Warm plucked ambient · 88 BPM' },
  { id: 'ocean', name: 'Deep Ocean',
    vibe: 'Blue glass, bubbles and light rays, teal and coral accents.',
    music: 'Slow watery pads + arp · 84 BPM' },
  { id: 'ink', name: 'Monochrome Ink',
    vibe: 'Black, white, and gray. Minimal, strong contrast, one red accent.',
    music: 'Sparse minimal notes · 84 BPM' },
  { id: 'pixel', name: 'Pixel',
    vibe: 'Classy pixel geometry: navy grid, sharp corners, hard shadows, limited palette.',
    music: 'Soft pixel-arp synth · 92 BPM' },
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
  save();
  // Music matches the theme: if it is playing, switch tracks live.
  // stopMusic ramps the old graph down and clears its scheduler first,
  // so tracks never stack. Muted stays muted.
  if (changed && !store.muted && music) { stopMusic(); startMusic(theme); }
  if (announce) beep('tap');
  return theme;
}
function renderThemes() {
  const root = document.getElementById('themes-root');
  const active = currentTheme();
  root.innerHTML = `
    <p>Tap a theme and the whole portal changes instantly — desktop, windows,
    taskbar, and Rover. Your choice is remembered on this device. Compare
    them live, then keep the one that feels right. Music matches the theme —
    turn it on in the taskbar and it switches with the look.</p>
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

// Per-theme synthesized tracks: one engine, eleven track definitions.
// Each track sets tempo, chords (bass root, pad notes, arp/lead line),
// voice character, delay space, and a step-pattern style. No audio
// files; everything is oscillators plus one generated noise buffer.
// 16 steps per bar, 4 bars per loop.
const TRACKS = {
  vaporwave: { // dreamy pads + plucky arp, the original loop
    bpm: 96, style: 'dreamy',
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
  sleek: { // chill synthwave glide: warm pads, soft arp, gentle pulse
    bpm: 92, style: 'glide',
    delay: { wet: 0.22, feedback: 0.42, filter: 2100 },
    pad: { type: 'triangle', filter: 1050, gain: 0.05, attack: 1.1, detune: 7, send: 0.4 },
    arp: { type: 'triangle', filter: 1900, gain: 0.026, attack: 0.025, send: 0.8, shimmer: true },
    bass: { type: 'sine', filter: 460, gain: 0.13 },
    chords: [
      { name: 'Cmaj7', bass: 36, pad: [52, 59, 64, 67], arp: [72, 76, 79, 83, 79, 76, 72, 67] },
      { name: 'Am9',   bass: 45, pad: [57, 60, 64, 67], arp: [69, 72, 76, 79, 76, 72, 69, 64] },
      { name: 'Fmaj7', bass: 41, pad: [53, 57, 60, 64], arp: [65, 69, 72, 76, 72, 69, 65, 60] },
      { name: 'G6',    bass: 43, pad: [55, 59, 62, 64], arp: [67, 71, 74, 76, 74, 71, 67, 62] },
    ],
  },
  terminal: { // ambient industrial: slow pad wash, soft pulse, sparse notes
    bpm: 84, style: 'ambient',
    delay: { wet: 0.26, feedback: 0.48, filter: 1600 },
    pad: { type: 'triangle', filter: 720, gain: 0.052, attack: 1.7, detune: 9, send: 0.5 },
    arp: { type: 'sine', filter: 1400, gain: 0.022, attack: 0.04, send: 0.95, shimmer: false },
    bass: { type: 'sine', filter: 340, gain: 0.13 },
    chords: [
      { name: 'Am9',   bass: 33, pad: [57, 60, 64, 67], arp: [76, 72, 69, 79, 76, 72, 69, 64] },
      { name: 'Fmaj7', bass: 29, pad: [53, 57, 60, 64], arp: [72, 69, 65, 76, 72, 69, 65, 60] },
      { name: 'Cmaj7', bass: 36, pad: [52, 59, 64, 67], arp: [79, 76, 72, 83, 79, 76, 72, 67] },
      { name: 'Em7',   bass: 40, pad: [52, 55, 59, 62], arp: [71, 67, 64, 74, 71, 67, 64, 59] },
    ],
  },
  arcade: { // synth-funk groove: warm keys, round syncopated bass
    bpm: 98, style: 'funk',
    delay: { wet: 0.16, feedback: 0.34, filter: 2400 },
    pad: { type: 'triangle', filter: 1500, gain: 0.034, attack: 0.14, detune: 5, send: 0.3 },
    arp: { type: 'triangle', filter: 2200, gain: 0.024, attack: 0.012, send: 0.55, shimmer: false },
    bass: { type: 'triangle', filter: 640, gain: 0.14 },
    chords: [
      { name: 'Dm9',  bass: 38, pad: [57, 60, 64, 67], arp: [69, 72, 76, 79, 76, 72, 69, 65] },
      { name: 'G9',   bass: 43, pad: [55, 59, 62, 65], arp: [71, 74, 77, 79, 77, 74, 71, 67] },
      { name: 'Cmaj9', bass: 36, pad: [52, 59, 62, 64], arp: [72, 76, 79, 83, 79, 76, 72, 69] },
      { name: 'Am9',  bass: 45, pad: [57, 60, 64, 67], arp: [69, 72, 76, 79, 76, 72, 69, 64] },
    ],
  },
  cyberdeck: { // deep ambient pulse: sub throb, sparse notes, long space
    bpm: 88, style: 'pulse',
    delay: { wet: 0.28, feedback: 0.5, filter: 1700 },
    pad: { type: 'triangle', filter: 560, gain: 0.048, attack: 1.4, detune: 8, send: 0.55 },
    arp: { type: 'sine', filter: 1500, gain: 0.028, attack: 0.035, send: 0.95, shimmer: true },
    bass: { type: 'sine', filter: 280, gain: 0.18 },
    chords: [
      { name: 'Am9',   bass: 33, pad: [57, 60, 64, 67], arp: [69, 76, 72, 79, 76, 72, 69, 64] },
      { name: 'Fmaj7', bass: 29, pad: [53, 57, 60, 64], arp: [65, 72, 69, 76, 72, 69, 65, 60] },
      { name: 'Dm9',   bass: 38, pad: [57, 60, 64, 69], arp: [69, 76, 72, 81, 76, 72, 69, 65] },
      { name: 'Em7',   bass: 40, pad: [52, 55, 59, 62], arp: [64, 71, 67, 74, 71, 67, 64, 59] },
    ],
  },
  retro: { // soft retro synth keys: warm electric-piano-ish chords, gentle groove
    bpm: 90, style: 'retrokeys',
    delay: { wet: 0.18, feedback: 0.36, filter: 2200 },
    pad: { type: 'triangle', filter: 1300, gain: 0.04, attack: 0.35, detune: 5, send: 0.35 },
    arp: { type: 'triangle', filter: 2100, gain: 0.026, attack: 0.015, send: 0.6, shimmer: true },
    bass: { type: 'triangle', filter: 560, gain: 0.13 },
    chords: [
      { name: 'Cmaj7', bass: 36, pad: [52, 59, 64, 67], arp: [72, 76, 79, 83, 79, 76, 72, 67] },
      { name: 'Am7',   bass: 45, pad: [57, 60, 64, 67], arp: [69, 72, 76, 79, 76, 72, 69, 64] },
      { name: 'Fmaj7', bass: 41, pad: [53, 57, 60, 64], arp: [65, 69, 72, 76, 72, 69, 65, 60] },
      { name: 'G6',    bass: 43, pad: [55, 59, 62, 64], arp: [67, 71, 74, 76, 74, 71, 67, 62] },
    ],
  },
  space: { // deep synth pads: slow orbit, sub root, sparse high notes
    bpm: 86, style: 'orbit',
    delay: { wet: 0.3, feedback: 0.52, filter: 1500 },
    pad: { type: 'triangle', filter: 620, gain: 0.052, attack: 1.8, detune: 8, send: 0.55 },
    arp: { type: 'sine', filter: 1600, gain: 0.022, attack: 0.04, send: 0.95, shimmer: true },
    bass: { type: 'sine', filter: 300, gain: 0.16 },
    chords: [
      { name: 'Am9',   bass: 33, pad: [57, 60, 64, 67], arp: [76, 79, 83, 79, 76, 72, 69, 64] },
      { name: 'Fmaj7', bass: 29, pad: [53, 57, 60, 64], arp: [72, 76, 79, 76, 72, 69, 65, 60] },
      { name: 'Cmaj7', bass: 36, pad: [52, 59, 64, 67], arp: [79, 83, 84, 83, 79, 76, 72, 67] },
      { name: 'Em7',   bass: 40, pad: [52, 55, 59, 62], arp: [74, 71, 67, 71, 74, 79, 74, 71] },
    ],
  },
  dungeon: { // warm plucked ambient: medieval-ish, torchlit, gentle
    bpm: 88, style: 'quest',
    delay: { wet: 0.2, feedback: 0.38, filter: 1900 },
    pad: { type: 'triangle', filter: 900, gain: 0.042, attack: 1.1, detune: 6, send: 0.4 },
    arp: { type: 'triangle', filter: 2000, gain: 0.03, attack: 0.006, send: 0.65, shimmer: false },
    bass: { type: 'triangle', filter: 520, gain: 0.13 },
    chords: [
      { name: 'Dm9',   bass: 38, pad: [57, 60, 64, 67], arp: [69, 72, 76, 72, 69, 65, 62, 65] },
      { name: 'Am7',   bass: 45, pad: [57, 60, 64, 67], arp: [69, 76, 72, 76, 79, 76, 72, 69] },
      { name: 'Fmaj7', bass: 41, pad: [53, 57, 60, 64], arp: [65, 69, 72, 69, 65, 60, 65, 69] },
      { name: 'Cadd9', bass: 36, pad: [52, 55, 62, 64], arp: [72, 67, 64, 67, 72, 76, 72, 67] },
    ],
  },
  ocean: { // slow watery pads + arp: bubbles rising, long space
    bpm: 84, style: 'tide',
    delay: { wet: 0.32, feedback: 0.55, filter: 1700 },
    pad: { type: 'triangle', filter: 780, gain: 0.05, attack: 2.0, detune: 9, send: 0.6 },
    arp: { type: 'sine', filter: 1800, gain: 0.024, attack: 0.03, send: 0.95, shimmer: true },
    bass: { type: 'sine', filter: 360, gain: 0.14 },
    chords: [
      { name: 'Cmaj9', bass: 36, pad: [52, 59, 62, 64], arp: [72, 76, 79, 83, 79, 76, 74, 72] },
      { name: 'Em9',   bass: 40, pad: [52, 55, 59, 66], arp: [71, 74, 79, 83, 79, 74, 71, 67] },
      { name: 'Fmaj9', bass: 41, pad: [53, 57, 60, 67], arp: [72, 76, 79, 84, 79, 76, 72, 69] },
      { name: 'G6',    bass: 43, pad: [55, 59, 62, 64], arp: [74, 79, 83, 79, 74, 71, 67, 62] },
    ],
  },
  pixel: { // modern ambient synth, soft triangle pixel-arp touches
    bpm: 92, style: 'pixelarp',
    delay: { wet: 0.2, feedback: 0.38, filter: 2200 },
    pad: { type: 'triangle', filter: 1050, gain: 0.046, attack: 0.9, detune: 6, send: 0.4 },
    arp: { type: 'triangle', filter: 2100, gain: 0.026, attack: 0.01, send: 0.65, shimmer: true },
    bass: { type: 'triangle', filter: 560, gain: 0.125 },
    chords: [
      { name: 'Cmaj7', bass: 36, pad: [52, 59, 64, 67], arp: [72, 76, 79, 83, 79, 76, 72, 67] },
      { name: 'Am9',   bass: 45, pad: [57, 60, 64, 67], arp: [69, 72, 76, 79, 76, 72, 69, 64] },
      { name: 'Fmaj7', bass: 41, pad: [53, 57, 60, 64], arp: [65, 69, 72, 76, 72, 69, 65, 60] },
      { name: 'G6',    bass: 43, pad: [55, 59, 62, 64], arp: [67, 71, 74, 76, 74, 71, 67, 62] },
    ],
  },
  ink: { // sparse minimal: piano-like sine notes, lots of silence
    bpm: 84, style: 'ink',
    delay: { wet: 0.24, feedback: 0.44, filter: 2000 },
    pad: { type: 'sine', filter: 900, gain: 0.026, attack: 1.6, detune: 4, send: 0.45 },
    arp: { type: 'sine', filter: 2400, gain: 0.034, attack: 0.004, send: 0.7, shimmer: true },
    bass: { type: 'sine', filter: 420, gain: 0.1 },
    chords: [
      { name: 'Cmaj7', bass: 36, pad: [52, 59, 64, 67], arp: [72, 79, 76, 83, 79, 76, 72, 67] },
      { name: 'Am7',   bass: 45, pad: [57, 60, 64, 67], arp: [69, 76, 72, 79, 76, 72, 69, 64] },
      { name: 'Fmaj7', bass: 41, pad: [53, 57, 60, 64], arp: [65, 72, 69, 76, 72, 69, 65, 60] },
      { name: 'G6',    bass: 43, pad: [55, 59, 62, 64], arp: [67, 74, 71, 79, 74, 71, 67, 62] },
    ],
  },
};
const midiHz = m => 440 * Math.pow(2, (m - 69) / 12);
let music = null; // live graph + scheduler state, or null when stopped

function startMusic(themeId = currentTheme()) {
  if (music) return; // never stack a second loop
  const def = TRACKS[themeId] || TRACKS[DEFAULT_THEME];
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
    master, delay, noiseBuf, timer: null, step: 0, themeId,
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
    const barDur = stepDur * 16;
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
    const chord = def.chords[Math.floor(step / 16) % def.chords.length];
    const s = step % 16;
    if (def.style === 'dreamy') { // Vaporwave: original pattern
      if (s === 0) padChord(chord, t);
      if (s % 2 === 0) arpNote(chord.arp[s / 2], t);
      const bassHits = { 0: [0, 0.55], 6: [7, 0.28], 8: [0, 0.5], 11: [12, 0.25], 14: [7, 0.3] };
      if (bassHits[s]) bassNote(chord.bass + bassHits[s][0], t, bassHits[s][1]);
      if (s === 0 || s === 8) kick(t, 0.24);
      if (s === 10) kick(t, 0.1); // soft ghost kick
      if (s === 4 || s === 12) snare(t);
      if (s % 2 === 0) hat(t, s % 4 === 2 ? 0.04 : 0.02, s === 14 ? 0.18 : 0.045);
    } else if (def.style === 'glide') { // Sleek: chill glide, sparse arp
      if (s === 0) padChord(chord, t);
      if ([0, 4, 6, 10, 12, 14].includes(s)) arpNote(chord.arp[(s / 2) % 8], t, 0.7);
      if (s === 0) bassNote(chord.bass, t, 0.9);
      if (s === 8) bassNote(chord.bass, t, 0.7);
      if (s === 11) bassNote(chord.bass + 7, t, 0.4);
      if (s === 0 || s === 8) kick(t, 0.16);
      if (s === 4 || s === 12) snare(t, 0.035);
      if (s % 4 === 2) hat(t, 0.018, 0.07);
    } else if (def.style === 'ambient') { // Terminal: pad wash, soft pulse
      if (s === 0) padChord(chord, t);
      if ([0, 7, 10].includes(s)) arpNote(chord.arp[(s + step) % 8], t, 1.3);
      if (s === 0) bassNote(chord.bass, t, 1.6);
      if (s === 10) bassNote(chord.bass + 7, t, 0.8);
      if (s === 0) kick(t, 0.12); // one soft pulse per bar
      if (s === 8) hat(t, 0.012, 0.12);
    } else if (def.style === 'funk') { // Arcade: warm keys + syncopated bass
      if (s === 0) padChord(chord, t);
      if ([0, 3, 6, 10].includes(s)) // warm key stabs, chord tones
        [chord.pad[1], chord.pad[3]].forEach(m => arpNote(m + 12, t, 0.5));
      if ([4, 12, 14].includes(s)) arpNote(chord.arp[(s / 2) % 8], t, 0.55);
      const funkBass = { 0: 0, 3: 0, 6: 7, 8: 0, 11: 12, 14: 7 };
      if (s in funkBass) bassNote(chord.bass + funkBass[s], t, 0.32);
      if (s === 0 || s === 8 || s === 10) kick(t, 0.17);
      if (s === 4 || s === 12) snare(t, 0.045);
      if (s % 2 === 0) hat(t, s % 4 === 2 ? 0.022 : 0.012, 0.05);
    } else if (def.style === 'retrokeys') { // Retro Desktop: soft synth keys
      if (s === 0) padChord(chord, t);
      if ([0, 7, 10].includes(s)) // gentle electric-piano chord touches
        [chord.pad[1], chord.pad[2], chord.pad[3]].forEach(m => arpNote(m + 12, t, 0.65));
      if ([4, 12, 14].includes(s)) arpNote(chord.arp[(s / 2) % 8], t, 0.55);
      if (s === 0) bassNote(chord.bass, t, 0.8);
      if (s === 8) bassNote(chord.bass, t, 0.6);
      if (s === 11) bassNote(chord.bass + 7, t, 0.35);
      if (s === 0 || s === 8) kick(t, 0.15);
      if (s === 4 || s === 12) snare(t, 0.035);
      if (s % 4 === 2) hat(t, 0.016, 0.06);
    } else if (def.style === 'orbit') { // Space Station: deep pads, sparse orbit notes
      if (s === 0) { padChord(chord, t); noiseSweep(t, stepDur * 16, 0.01); }
      if ([0, 6, 11].includes(s)) arpNote(chord.arp[(s + step) % 8], t, 1.2);
      if (s === 0) bassNote(chord.bass, t, 1.8);
      if (s === 10) bassNote(chord.bass + 7, t, 0.8);
      if (s === 0) kick(t, 0.12);
      if (s === 12) hat(t, 0.01, 0.12);
    } else if (def.style === 'quest') { // Dungeon: warm plucked line over pads
      if (s === 0) padChord(chord, t);
      if ([0, 3, 6, 8, 11, 14].includes(s)) arpNote(chord.arp[(s + step) % 8], t, 0.7);
      if (s === 0) bassNote(chord.bass, t, 0.9);
      if (s === 8) bassNote(chord.bass, t, 0.7);
      if (s === 11) bassNote(chord.bass + 7, t, 0.4);
      if (s === 0 || s === 8) kick(t, 0.13);
      if (s === 4 || s === 12) snare(t, 0.028);
      if (s % 4 === 2) hat(t, 0.012, 0.06);
    } else if (def.style === 'tide') { // Deep Ocean: slow watery arp, bubble notes
      if (s === 0) padChord(chord, t);
      if ([0, 5, 8, 13].includes(s)) arpNote(chord.arp[(s + step) % 8], t, 1.4);
      if ([3, 11].includes(s)) arpNote(chord.arp[(s + step) % 8] + 12, t, 0.8);
      if (s === 0) bassNote(chord.bass, t, 1.9);
      if (s === 0) kick(t, 0.11);
      if (s === 8) hat(t, 0.01, 0.14);
    } else if (def.style === 'pixelarp') { // Pixel: soft eighth-note arp, low drums
      if (s === 0) padChord(chord, t);
      if (s % 2 === 0) arpNote(chord.arp[s / 2], t, 0.34);
      if (s === 0) bassNote(chord.bass, t, 0.75);
      if (s === 8) bassNote(chord.bass, t, 0.55);
      if (s === 11) bassNote(chord.bass + 7, t, 0.32);
      if (s === 0 || s === 8) kick(t, 0.14);
      if (s === 4 || s === 12) snare(t, 0.03);
      if (s % 4 === 2) hat(t, 0.014, 0.05);
    } else if (def.style === 'ink') { // Monochrome Ink: sparse notes, silence between
      if (s === 0) padChord(chord, t);
      if ([0, 7].includes(s)) arpNote(chord.arp[(s + step) % 8], t, 1.6);
      if (s === 0) bassNote(chord.bass, t, 1.4);
    } else { // Cyberdeck: deep ambient pulse, long space
      if (s === 0) { padChord(chord, t); noiseSweep(t, stepDur * 16, 0.016); }
      if ([0, 6, 11].includes(s)) arpNote(chord.arp[(s + step) % 8], t, 1.0);
      if (s === 0) bassNote(chord.bass, t, 1.4); // deep sub throb
      if (s === 8) bassNote(chord.bass, t, 0.9);
      if (s === 0) kick(t, 0.14);
      if (s === 12) hat(t, 0.014, 0.12);
    }
  }
  function scheduler() {
    if (music !== state) return; // stopped or replaced: do not reschedule
    // If the tab was throttled, skip the backlog instead of bursting.
    if (state.nextTime < ctx.currentTime - 0.05)
      state.nextTime = ctx.currentTime + 0.06;
    while (state.nextTime < ctx.currentTime + 0.12) {
      scheduleStep(state.step, state.nextTime);
      state.step = (state.step + 1) % 64; // 4 bars, seamless loop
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
  updateMusicBtn();
  stopMusic();
  if (on) startMusic();
}
function updateMusicBtn() {
  const btn = document.getElementById('music-btn');
  btn.textContent = store.muted ? '♪ Off' : '♪ On';
  btn.title = store.muted ? 'Turn music on' : 'Turn music off';
  btn.setAttribute('aria-pressed', String(!store.muted));
}
document.getElementById('music-btn').addEventListener('click', () => setMusic(store.muted));

// ---------- Window manager ----------
const windows = new Map();
const winState = new Map();
let zTop = 10;
const TASKBAR_H = 44;
const WIN_MARGIN = 8;
const isPhone = () => window.innerWidth < 760;
const desktopHeight = () => Math.max(240, window.innerHeight - TASKBAR_H);

function clampWindow(win) {
  if (win.classList.contains('maximized') || win.hidden) return;
  if (isPhone()) {
    // Phone windowed mode: CSS vars own width/height; clamp only the
    // dragged position so the title bar stays reachable above taskbar.
    const rect = win.getBoundingClientRect();
    const left = Math.max(-(rect.width - 120),
      Math.min(window.innerWidth - 120, rect.left));
    const top = Math.max(0, Math.min(desktopHeight() - 40, rect.top));
    win.style.left = left + 'px';
    win.style.top = top + 'px';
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

// Fit-on-open: every desktop open (first open and every reopen) sizes the
// window to its full natural content height at its current width, so no
// window ever opens as a sliver that needs a manual resize. The user's
// dragged position and width are preserved; only the height is refit, and
// the position is clamped so the window stays above the taskbar and its
// title bar stays reachable. Phone and maximized windows are CSS-sized
// and left untouched. Callers must render dynamic content and unhide the
// window before this measures it (openWindow does both).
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
  const desiredH = (win.id === 'win-rover' || win.id === 'win-lights') ? 700 : naturalH;
  const minH = Math.min(260, areaH - WIN_MARGIN * 2);
  const maxH = Math.max(minH, areaH - WIN_MARGIN * 2);
  const height = Math.max(minH, Math.min(desiredH, maxH));
  win.style.height = height + 'px';
  // Preserve the dragged position, clamped: at least 140px of title bar
  // reachable horizontally, and the whole window above the taskbar when
  // it fits (otherwise pinned to the top margin).
  const rect = win.getBoundingClientRect();
  const left = Math.max(-(rect.width - 140),
    Math.min(window.innerWidth - 140, rect.left));
  const top = Math.max(0,
    Math.min(Math.max(WIN_MARGIN, areaH - height - WIN_MARGIN), rect.top));
  win.style.left = left + 'px';
  win.style.top = top + 'px';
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
    // Phone windows open windowed (94% x ~80%, CSS-sized). First phone
    // open drops stale desktop geometry; reopen preserves the user's
    // dragged position and resized vars, clamped above the taskbar.
    if (!state.phonePlaced) {
      state.phonePlaced = true;
      clearInlineGeometry(win);
      state.prevRect = null;
    } else clampWindow(win);
    return;
  }
  if (!state.placed) {
    state.placed = true;
    if (!isPhone()) {
      const cascade = (state.cascade || 0) * 24;
      const desiredW = win.classList.contains('small') ? 420 : 820;
      const width = Math.min(desiredW, window.innerWidth - WIN_MARGIN * 2);
      win.style.width = width + 'px';
      win.style.left = Math.max(WIN_MARGIN,
        Math.min(window.innerWidth - width - WIN_MARGIN,
          Math.round((window.innerWidth - width) / 2) + cascade)) + 'px';
      win.style.top = (18 + cascade) + 'px';
    }
  }
  // First open and reopen alike: refit height to content. On a phone
  // this returns immediately and CSS pins the window above the taskbar.
  fitWindowToContent(win);
}

function toggleMaximize(id) {
  const win = windows.get(id);
  const state = winState.get(win.id);
  if (win.classList.contains('maximized')) {
    win.classList.remove('maximized');
    if (isPhone()) {
      clampWindow(win); // phone restore = back to windowed size/spot
    } else if (state.prevRect) {
      Object.assign(win.style, state.prevRect);
    }
    clampWindow(win);
  } else {
    state.prevRect = {
      left: win.style.left, top: win.style.top,
      width: win.style.width, height: win.style.height
    };
    win.classList.add('maximized');
  }
  const btn = win.querySelector('.win-max');
  if (btn) {
    const maxed = win.classList.contains('maximized');
    btn.textContent = maxed ? '❐' : '▢';
    btn.setAttribute('aria-label', (maxed ? 'Restore ' : 'Maximize ') + win.dataset.title);
    btn.title = maxed ? 'Restore' : 'Maximize';
  }
  focusWindow(id);
}

document.querySelectorAll('.window').forEach((win, index) => {
  const id = win.id.replace('win-', '');
  windows.set(id, win);
  winState.set(win.id, { placed: false, prevRect: null, cascade: index % 4 });
  const btns = win.querySelector('.win-btns');
  const maxBtn = document.createElement('button');
  maxBtn.type = 'button';
  maxBtn.className = 'win-max';
  maxBtn.textContent = '▢';
  maxBtn.title = 'Maximize';
  maxBtn.setAttribute('aria-label', 'Maximize ' + win.dataset.title);
  maxBtn.addEventListener('click', () => toggleMaximize(id));
  btns.insertBefore(maxBtn, btns.firstChild);
  const handle = document.createElement('div');
  handle.className = 'resize-handle';
  handle.title = 'Drag to resize';
  handle.setAttribute('aria-hidden', 'true');
  win.appendChild(handle);
  win.querySelector('.win-close').addEventListener('click', () => closeWindow(id));
  win.addEventListener('pointerdown', () => focusWindow(id));
  makeDraggable(win);
  makeResizable(win, handle);
});
function focusWindow(id) {
  windows.forEach((win, wid) => win.classList.toggle('focused', wid === id));
  const win = windows.get(id);
  if (win) win.style.zIndex = ++zTop;
  renderTaskButtons();
}
function openWindow(id) {
  const win = windows.get(id);
  if (!win) return;
  win.hidden = false;
  // Render dynamic content before measuring, or an empty window body
  // gets measured as a title-bar-height sliver and stays that way.
  if (id === 'leaderboard') renderLeaderboard();
  if (id === 'players') renderPlayers();
  if (id === 'themes') renderThemes();
  if (id === 'rover') ensureRoverMounted();
  if (id === 'lights') ensureLightsMounted();
  placeWindow(win);
  focusWindow(id);
  document.getElementById('start-menu').hidden = true;
}
function closeWindow(id) {
  const win = windows.get(id);
  if (win) win.hidden = true;
  renderTaskButtons();
}
function renderTaskButtons() {
  const bar = document.getElementById('task-buttons');
  bar.innerHTML = '';
  windows.forEach((win, id) => {
    if (win.hidden) return;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'task-btn' + (win.classList.contains('focused') ? ' active' : '');
    const SHORT = { rover: '🤖 Rover', lights: '◉ Lights', runner: '🏃 Runner',
      leaderboard: '🏆 Board', players: '👥 Players', themes: '🎨 Themes', about: '📄 README' };
    b.textContent = SHORT[id] || win.dataset.title;
    b.title = win.dataset.title;
    b.onclick = () => openWindow(id); // restore/focus, never hides under taskbar
    bar.appendChild(b);
  });
}
function makeDraggable(win) {
  const bar = win.querySelector('.titlebar');
  bar.addEventListener('dblclick', e => {
    if (!e.target.closest('button')) toggleMaximize(win.id.replace('win-', ''));
  });
  bar.addEventListener('pointerdown', e => {
    if (win.classList.contains('maximized')) return;
    if (e.button !== undefined && e.button !== 0) return;
    if (e.target.closest('button, input, select, textarea, a')) return;
    const rect = win.getBoundingClientRect();
    const offX = e.clientX - rect.left, offY = e.clientY - rect.top;
    if (!isPhone()) {
      win.style.width = rect.width + 'px';
      win.style.height = rect.height + 'px';
    }
    win.style.left = rect.left + 'px';
    win.style.top = rect.top + 'px';
    bar.setPointerCapture(e.pointerId);
    bar.style.cursor = 'grabbing';
    const move = ev => {
      const width = win.getBoundingClientRect().width;
      const reach = isPhone() ? 120 : 140;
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
    if (win.classList.contains('maximized')) return;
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
      if (isPhone()) {
        win.style.setProperty('--phone-win-w', w + 'px');
        win.style.setProperty('--phone-win-h', h + 'px');
      } else {
        win.style.width = w + 'px';
        win.style.height = h + 'px';
      }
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
window.addEventListener('resize', () => {
  windows.forEach(win => {
    if (win.hidden) return;
    clampWindow(win);
  });
});
document.querySelectorAll('[data-open]').forEach(el => {
  el.addEventListener('click', () => openWindow(el.dataset.open));
});
const startMenu = document.getElementById('start-menu');
document.getElementById('start-btn').addEventListener('click', e => {
  e.stopPropagation();
  startMenu.hidden = !startMenu.hidden;
});
document.addEventListener('click', e => {
  if (!startMenu.hidden && !e.target.closest('#start-menu')) startMenu.hidden = true;
});

// ---------- Movable desktop icons ----------
// Desktop only: drag an icon like a real desktop; a plain click still
// opens it (drag starts past a small movement threshold, and the click
// after a drag is swallowed). Positions persist in the store, clamp
// inside the desktop above the taskbar, and snap lightly on drop.
// Phones keep the tap-to-open grid; saved spots return on desktop.
const desktopEl = document.getElementById('desktop');
const iconsEl = document.getElementById('icons');
const iconEls = [...iconsEl.querySelectorAll('.icon')];
const ICON_SNAP = 8;
let suppressIconClickUntil = 0;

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
  const saved = store.iconPos;
  if (isPhone() || !saved || !Object.keys(saved).length) return;
  enterFreeform();
  iconEls.forEach(el => {
    const pos = saved[el.dataset.open];
    if (pos && Number.isFinite(pos.x) && Number.isFinite(pos.y))
      placeIcon(el, pos.x, pos.y);
  });
}
function persistIconPos() {
  store.iconPos = {};
  iconEls.forEach(el => {
    store.iconPos[el.dataset.open] = {
      x: Math.round(parseFloat(el.style.left) || 0),
      y: Math.round(parseFloat(el.style.top) || 0),
    };
  });
  save();
}
iconEls.forEach(el => {
  el.title = 'Click to open · drag to move';
  // Swallow the click that follows a drag so dropping never opens.
  el.addEventListener('click', e => {
    if (Date.now() < suppressIconClickUntil) {
      e.preventDefault();
      e.stopPropagation();
    }
  }, true);
  el.addEventListener('pointerdown', e => {
    if (isPhone() || e.button !== 0) return;
    const startX = e.clientX, startY = e.clientY;
    let dragging = false, origin = null;
    const move = ev => {
      const dx = ev.clientX - startX, dy = ev.clientY - startY;
      if (!dragging) {
        if (Math.hypot(dx, dy) < 6) return; // still a click
        dragging = true;
        enterFreeform();
        origin = {
          x: parseFloat(el.style.left) || 0,
          y: parseFloat(el.style.top) || 0,
        };
        el.classList.add('dragging');
        el.setPointerCapture(ev.pointerId);
      }
      placeIcon(el, origin.x + dx, origin.y + dy);
    };
    const up = () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      if (!dragging) return;
      el.classList.remove('dragging');
      // Light snap-to-grid, then clamp so it can never hide under
      // the taskbar or off the desktop edge.
      placeIcon(el,
        Math.round((parseFloat(el.style.left) || 0) / ICON_SNAP) * ICON_SNAP,
        Math.round((parseFloat(el.style.top) || 0) / ICON_SNAP) * ICON_SNAP);
      persistIconPos();
      suppressIconClickUntil = Date.now() + 350;
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  });
});
document.getElementById('reset-icons').addEventListener('click', () => {
  delete store.iconPos;
  save();
  exitFreeform(); // back to the tidy wrapping grid
  startMenu.hidden = true;
  beep('tap');
});
window.addEventListener('resize', () => {
  if (isPhone()) { if (iconsEl.classList.contains('freeform')) exitFreeform(); }
  else applySavedIconPos(); // re-clamp saved spots to the new size
});
applySavedIconPos();
function tickClock() {
  const now = new Date();
  document.getElementById('clock').textContent =
    now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}
tickClock();
setInterval(tickClock, 20000);

// ---------- Profiles ----------
function updateTray() {
  const p = currentProfile();
  document.getElementById('tray-player').textContent = p ? `👤 ${p.name}` : '👤 Guest';
}
function renderPlayers() {
  const root = document.getElementById('players-root');
  root.innerHTML = `
    <p>Tap your name. No password — this is a family computer.
    Stars are saved on this device under your name.</p>
    <div class="player-list"></div>
    <form class="add-player">
      <input type="text" maxlength="20" placeholder="New player name" aria-label="New player name">
      <button type="submit">Add player</button>
    </form>`;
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
      store.currentId = p.id; save(); updateTray(); renderPlayers(); beep('tap');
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
      save(); updateTray(); renderPlayers();
      if (windows.get('leaderboard')) renderLeaderboard();
    };
    row.appendChild(remove);
    list.appendChild(row);
  });
  root.querySelector('.add-player').addEventListener('submit', e => {
    e.preventDefault();
    const input = root.querySelector('input');
    const name = input.value.trim();
    if (!name) return;
    const profile = {
      id: 'p' + Date.now().toString(36),
      name,
      color: COLORS[store.profiles.length % COLORS.length],
      stars: { rover: {}, lights: {} }
    };
    store.profiles.push(profile);
    store.currentId = profile.id;
    save(); updateTray(); renderPlayers(); beep('win');
  });
}
function escapeHtml(s) {
  return s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// ---------- Leaderboard ----------
function renderLeaderboard() {
  const root = document.getElementById('leaderboard-root');
  if (!store.profiles.length) {
    root.innerHTML = '<p>No players yet. Open <b>Who\'s Playing</b>, add a name, then earn stars in Rover Commands and Lights Out.</p>';
    return;
  }
  const ranked = [...store.profiles].sort((a, b) => totalStars(b) - totalStars(a));
  let html = '<h3>Family total stars</h3><table class="board-table"><tr><th>Player</th><th>★ Total</th><th>Rover ★</th><th>Lights Out ★</th><th>Rover levels</th><th>Lights lanes</th></tr>';
  ranked.forEach(p => {
    html += `<tr><td>${escapeHtml(p.name)}</td><td>★ ${totalStars(p)}</td><td>★ ${gameStars(p, 'rover')}</td><td>★ ${gameStars(p, 'lights')}</td><td>${Object.keys((p.stars || {}).rover || {}).length} / ${LEVELS.length}</td><td>${Object.keys((p.stars || {}).lights || {}).length} / ${LANES.length}</td></tr>`;
  });
  html += '</table><h3>Rover Commands — stars per level</h3><table class="board-table"><tr><th>Level</th>' +
    ranked.map(p => `<th>${escapeHtml(p.name)}</th>`).join('') + '</tr>';
  LEVELS.forEach(l => {
    html += `<tr><td>${l.name}</td>` + ranked.map(p => {
      const st = ((p.stars || {}).rover || {})[l.id] || 0;
      return `<td>${st ? '★'.repeat(st) : '—'}</td>`;
    }).join('') + '</tr>';
  });
  html += '</table><h3>Lights Out — best stars per lane</h3><table class="board-table"><tr><th>Lane</th>' +
    ranked.map(p => `<th>${escapeHtml(p.name)}</th>`).join('') + '</tr>';
  LANES.forEach(l => {
    html += `<tr><td>${l.name} ${l.size}×${l.size}</td>` + ranked.map(p => {
      const st = ((p.stars || {}).lights || {})[l.id] || 0;
      return `<td>${st ? '★'.repeat(st) : '—'}</td>`;
    }).join('') + '</tr>';
  });
  html += '</table><p class="muted">Rover stars: finish = 1, finish at or under par chips = 2, par with no bumps = 3. Lights Out stars: solve = 1, within par + 3 moves = 2, par or better with no hints = 3. Everything is always open — stars are for chasing, not gating.</p>';
  root.innerHTML = html;
}

// ---------- Rover ----------
// Mounted at boot and re-checked on every open: if the root is ever
// empty (interrupted load, mixed cached assets), opening the window
// mounts the game instead of showing an empty body.
let roverMounted = false;
function ensureRoverMounted() {
  const root = document.getElementById('rover-root');
  if (roverMounted && root.childElementCount) return;
  roverMounted = true;
  mountRover(root, {
  getStars(levelId) {
    const p = currentProfile();
    return p ? ((p.stars.rover || {})[levelId] || 0) : 0;
  },
  saveStars(levelId, stars) {
    const p = currentProfile();
    if (!p) return;
    if (!p.stars.rover) p.stars.rover = {};
    if (stars > (p.stars.rover[levelId] || 0)) {
      p.stars.rover[levelId] = stars;
      save();
    }
  },
    beep
  });
}

// ---------- Lights Out ----------
let lightsMounted = false;
function ensureLightsMounted() {
  const root = document.getElementById('lights-root');
  if (lightsMounted && root.childElementCount) return;
  lightsMounted = true;
  mountLightsOut(root, {
  getStars(laneId) {
    const p = currentProfile();
    return p ? (((p.stars || {}).lights || {})[laneId] || 0) : 0;
  },
  saveStars(laneId, stars) {
    const p = currentProfile();
    if (!p) return; // guest play earns no saved stars
    if (!p.stars) p.stars = {};
    if (!p.stars.lights) p.stars.lights = {};
    if (stars > (p.stars.lights[laneId] || 0)) {
      p.stars.lights[laneId] = stars;
      save();
    }
  },
    beep
  });
}
ensureRoverMounted();
ensureLightsMounted();

// ---------- Boot ----------
applyTheme(currentTheme(), false); // saved theme, or Vaporwave default
updateTray();
updateMusicBtn();
renderTaskButtons();
if (!store.profiles.length) openWindow('players');
else openWindow('rover');
