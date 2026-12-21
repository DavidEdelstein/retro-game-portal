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
let audioCtx = null, musicTimer = null, musicStep = 0;
const NOTES = [262, 330, 392, 523, 392, 330, 294, 392];
function ensureAudio() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audioCtx = new AC();
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}
function tone(freq, dur = 0.12, type = 'square', gain = 0.04) {
  if (store.muted) return;
  const ctx = ensureAudio();
  if (!ctx) return;
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = type; osc.frequency.value = freq;
  g.gain.setValueAtTime(gain, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(); osc.stop(ctx.currentTime + dur);
}
function beep(kind) {
  if (kind === 'win') { tone(523, .14); setTimeout(() => tone(659, .14), 120); setTimeout(() => tone(784, .22), 240); }
  else if (kind === 'bump') tone(140, .2, 'sawtooth', .05);
  else tone(660, .06, 'square', .025);
}
function setMusic(on) {
  store.muted = !on;
  save();
  updateMusicBtn();
  if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
  if (on) {
    ensureAudio();
    musicTimer = setInterval(() => {
      tone(NOTES[musicStep % NOTES.length], .22, 'triangle', .03);
      musicStep++;
    }, 340);
  }
}
function updateMusicBtn() {
  document.getElementById('music-btn').textContent = store.muted ? '🔇 Music' : '🔊 Music';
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

function placeWindow(win) {
  const state = winState.get(win.id);
  if (state.placed) { clampWindow(win); return; }
  state.placed = true;
  if (isPhone()) return; // CSS pins phone windows above the taskbar.
  const areaH = desktopHeight();
  const cascade = (state.cascade || 0) * 28;
  const desiredW = win.classList.contains('small') ? 460 : 880;
  const width = Math.min(desiredW, window.innerWidth - WIN_MARGIN * 2);
  win.style.width = width + 'px';
  win.hidden = false;
  const naturalH = win.getBoundingClientRect().height;
  const desiredH = win.id === 'win-rover' ? 780 : naturalH;
  const height = Math.min(desiredH, areaH - WIN_MARGIN * 2);
  win.style.height = height + 'px';
  win.style.left = Math.max(WIN_MARGIN,
    Math.min(window.innerWidth - width - WIN_MARGIN,
      Math.round((window.innerWidth - width) / 2) + cascade)) + 'px';
  win.style.top = Math.max(WIN_MARGIN,
    Math.min(areaH - height - WIN_MARGIN, 24 + cascade)) + 'px';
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
  placeWindow(win);
  focusWindow(id);
  if (id === 'leaderboard') renderLeaderboard();
  if (id === 'players') renderPlayers();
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
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'player-btn' + (p.id === store.currentId ? ' current' : '');
    b.innerHTML = `<span class="avatar" style="background:${p.color}">${escapeHtml(p.name.slice(0, 1).toUpperCase())}</span>
      <span>${escapeHtml(p.name)}</span><span class="muted">★ ${totalStars(p)}</span>`;
    b.onclick = () => {
      store.currentId = p.id; save(); updateTray(); renderPlayers(); beep('tap');
    };
    list.appendChild(b);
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
