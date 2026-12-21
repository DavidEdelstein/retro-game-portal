// Retro Game Portal shell: windows, profiles, leaderboard, sound.
import { mountRover, LEVELS } from './games/rover.js';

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
function totalStars(profile) {
  return Object.values(profile.stars.rover || {}).reduce((a, b) => a + b, 0);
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
  if (kind === 'win') { tone(523, .14); setTimeout(() => tone(659, .14), 120); setTimeout(() => tone(784, .22), 240); }
  else if (kind === 'bump') tone(140, .2, 'sawtooth', .05);
  else tone(660, .06, 'square', .025);
}

// Synthesized vaporwave loop: 96 BPM, Am9 - Fmaj7 - Cmaj7 - G6, one bar
// per chord, 16 steps per bar. Warm detuned pads, plucky arpeggio, round
// bass, soft kick/hat/snare, and a feedback delay for space. No audio
// files; everything is oscillators plus one generated noise buffer.
const MUSIC_BPM = 96;
const MUSIC_STEP_DUR = 60 / MUSIC_BPM / 4; // one 16th note
const MUSIC_CHORDS = [
  { name: 'Am9',   bass: 45, pad: [57, 60, 64, 67], arp: [69, 72, 76, 79, 83, 79, 76, 72] },
  { name: 'Fmaj7', bass: 41, pad: [53, 57, 60, 64], arp: [65, 69, 72, 76, 79, 76, 72, 69] },
  { name: 'Cmaj7', bass: 36, pad: [52, 59, 64, 67], arp: [72, 76, 79, 83, 84, 83, 79, 76] },
  { name: 'G6',    bass: 43, pad: [55, 59, 62, 64], arp: [67, 71, 74, 76, 79, 76, 74, 71] },
];
const midiHz = m => 440 * Math.pow(2, (m - 69) / 12);
let music = null; // live graph + scheduler state, or null when stopped

function startMusic() {
  if (music) return; // never stack a second loop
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
  delay.delayTime.value = MUSIC_STEP_DUR * 3;
  const delayFilter = ctx.createBiquadFilter();
  delayFilter.type = 'lowpass'; delayFilter.frequency.value = 2400;
  const feedback = ctx.createGain(); feedback.gain.value = 0.35;
  const wet = ctx.createGain(); wet.gain.value = 0.18;
  delay.connect(delayFilter); delayFilter.connect(feedback); feedback.connect(delay);
  delay.connect(wet); wet.connect(master);
  const noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const noiseData = noiseBuf.getChannelData(0);
  for (let i = 0; i < noiseData.length; i++) noiseData[i] = Math.random() * 2 - 1;

  const state = {
    master, delay, noiseBuf, timer: null, step: 0,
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
    const barDur = MUSIC_STEP_DUR * 16;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 950;
    const g = env(0.055, t, 0.9, t + barDur + 0.7);
    filter.connect(g);
    g.connect(master);
    const send = ctx.createGain(); send.gain.value = 0.35;
    g.connect(send); send.connect(delay);
    chord.pad.forEach(m => {
      [-6, 6].forEach(cents => { // detuned pair per note = warm chorus
        const o = osc('triangle', midiHz(m), t, t + barDur + 0.8);
        o.detune.value = cents;
        o.connect(filter);
      });
    });
  }
  function arpNote(m, t) {
    const g = env(0.05, t, 0.005, t + 0.38);
    g.connect(master);
    const send = ctx.createGain(); send.gain.value = 0.7;
    g.connect(send); send.connect(delay);
    osc('triangle', midiHz(m), t, t + 0.42).connect(g);
    const shimmer = env(0.012, t, 0.005, t + 0.22);
    shimmer.connect(g);
    osc('sine', midiHz(m + 12), t, t + 0.25).connect(shimmer);
  }
  function bassNote(m, t, dur) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 520;
    const g = env(0.14, t, 0.01, t + dur);
    filter.connect(g); g.connect(master);
    osc('sine', midiHz(m), t, t + dur + 0.05).connect(filter);
    const body = env(0.05, t, 0.01, t + dur * 0.8);
    body.connect(filter);
    osc('triangle', midiHz(m), t, t + dur + 0.05).connect(body);
  }
  function kick(t, peak) {
    const o = osc('sine', 120, t, t + 0.22);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    const g = env(peak, t, 0.002, t + 0.2); o.connect(g); g.connect(master);
  }
  function snare(t) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = 1800; filter.Q.value = 0.8;
    noise(t, 0.16).connect(filter);
    const g = env(0.07, t, 0.002, t + 0.15); filter.connect(g); g.connect(master);
    const body = env(0.025, t, 0.002, t + 0.08);
    osc('triangle', 190, t, t + 0.09).connect(body); body.connect(master);
  }
  function hat(t, peak, dur) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass'; filter.frequency.value = 7000;
    noise(t, dur).connect(filter);
    const g = env(peak, t, 0.001, t + dur); filter.connect(g); g.connect(master);
  }
  function scheduleStep(step, t) {
    const chord = MUSIC_CHORDS[Math.floor(step / 16) % MUSIC_CHORDS.length];
    const s = step % 16;
    if (s === 0) padChord(chord, t);
    if (s % 2 === 0) arpNote(chord.arp[s / 2], t); // 8th-note arpeggio
    const bassHits = { 0: [0, 0.55], 6: [7, 0.28], 8: [0, 0.5], 11: [12, 0.25], 14: [7, 0.3] };
    if (bassHits[s]) bassNote(chord.bass + bassHits[s][0], t, bassHits[s][1]);
    if (s === 0 || s === 8) kick(t, 0.24);
    if (s === 10) kick(t, 0.1); // soft ghost kick
    if (s === 4 || s === 12) snare(t);
    if (s % 2 === 0) hat(t, s % 4 === 2 ? 0.04 : 0.02, s === 14 ? 0.18 : 0.045);
  }
  function scheduler() {
    if (music !== state) return; // stopped or replaced: do not reschedule
    // If the tab was throttled, skip the backlog instead of bursting.
    if (state.nextTime < ctx.currentTime - 0.05)
      state.nextTime = ctx.currentTime + 0.06;
    while (state.nextTime < ctx.currentTime + 0.12) {
      scheduleStep(state.step, state.nextTime);
      state.step = (state.step + 1) % 64; // 4 bars, seamless loop
      state.nextTime += MUSIC_STEP_DUR;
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
  btn.textContent = store.muted ? '🔇 Music off' : '🔊 Music on';
  btn.title = store.muted ? 'Turn music on' : 'Turn music off';
  btn.setAttribute('aria-pressed', String(!store.muted));
}
document.getElementById('music-btn').addEventListener('click', () => setMusic(store.muted));

// ---------- Window manager ----------
const windows = new Map();
const winState = new Map();
let zTop = 10;
const TASKBAR_H = 52;
const WIN_MARGIN = 8;
const isPhone = () => window.innerWidth < 760;
const desktopHeight = () => Math.max(240, window.innerHeight - TASKBAR_H);

function clampWindow(win) {
  if (isPhone() || win.classList.contains('maximized') || win.hidden) return;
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
  const desiredH = win.id === 'win-rover' ? 780 : naturalH;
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

function placeWindow(win) {
  const state = winState.get(win.id);
  if (!state.placed) {
    state.placed = true;
    if (!isPhone()) {
      const cascade = (state.cascade || 0) * 28;
      const desiredW = win.classList.contains('small') ? 460 : 880;
      const width = Math.min(desiredW, window.innerWidth - WIN_MARGIN * 2);
      win.style.width = width + 'px';
      win.style.left = Math.max(WIN_MARGIN,
        Math.min(window.innerWidth - width - WIN_MARGIN,
          Math.round((window.innerWidth - width) / 2) + cascade)) + 'px';
      win.style.top = (24 + cascade) + 'px';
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
    if (state.prevRect) {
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
    b.textContent = win.dataset.title;
    b.onclick = () => openWindow(id); // restore/focus, never hides under taskbar
    bar.appendChild(b);
  });
}
function makeDraggable(win) {
  const bar = win.querySelector('.titlebar');
  bar.addEventListener('dblclick', e => {
    if (!e.target.closest('button') && !isPhone()) toggleMaximize(win.id.replace('win-', ''));
  });
  bar.addEventListener('pointerdown', e => {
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
      const left = Math.max(-(width - 140),
        Math.min(window.innerWidth - 140, ev.clientX - offX));
      const top = Math.max(0,
        Math.min(desktopHeight() - 48, ev.clientY - offY));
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
      win.style.width = Math.max(Math.min(320, maxW),
        Math.min(maxW, startW + ev.clientX - startX)) + 'px';
      win.style.height = Math.max(Math.min(260, maxH),
        Math.min(maxH, startH + ev.clientY - startY)) + 'px';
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
  windows.forEach(win => { if (!win.hidden) clampWindow(win); });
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
      stars: { rover: {} }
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
    root.innerHTML = '<p>No players yet. Open <b>Who\'s Playing</b>, add a name, then earn stars in Rover Commands.</p>';
    return;
  }
  const ranked = [...store.profiles].sort((a, b) => totalStars(b) - totalStars(a));
  let html = '<h3>Family total stars</h3><table class="board-table"><tr><th>Player</th><th>★ Total</th><th>Rover levels done</th></tr>';
  ranked.forEach(p => {
    html += `<tr><td>${escapeHtml(p.name)}</td><td>★ ${totalStars(p)}</td><td>${Object.keys(p.stars.rover || {}).length} / ${LEVELS.length}</td></tr>`;
  });
  html += '</table><h3>Rover Commands — stars per level</h3><table class="board-table"><tr><th>Level</th>' +
    ranked.map(p => `<th>${escapeHtml(p.name)}</th>`).join('') + '</tr>';
  LEVELS.forEach(l => {
    html += `<tr><td>${l.name}</td>` + ranked.map(p => {
      const st = (p.stars.rover || {})[l.id] || 0;
      return `<td>${st ? '★'.repeat(st) : '—'}</td>`;
    }).join('') + '</tr>';
  });
  html += '</table><p class="muted">Stars: finish = 1, finish at or under par chips = 2, par with no bumps = 3. Next level is always open — stars are for chasing, not gating.</p>';
  root.innerHTML = html;
}

// ---------- Rover ----------
mountRover(document.getElementById('rover-root'), {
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

// ---------- Boot ----------
updateTray();
updateMusicBtn();
renderTaskButtons();
if (!store.profiles.length) openWindow('players');
else openWindow('rover');
