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
let zTop = 10;
document.querySelectorAll('.window').forEach(win => {
  const id = win.id.replace('win-', '');
  windows.set(id, win);
  win.querySelector('.win-close').addEventListener('click', () => closeWindow(id));
  win.addEventListener('pointerdown', () => focusWindow(id));
  makeDraggable(win);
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
    b.onclick = () => {
      if (win.classList.contains('focused')) closeWindow(id);
      else openWindow(id);
    };
    bar.appendChild(b);
  });
}
function makeDraggable(win) {
  const bar = win.querySelector('.titlebar');
  bar.addEventListener('pointerdown', e => {
    if (window.innerWidth < 760 || e.target.closest('.win-close')) return;
    const rect = win.getBoundingClientRect();
    const offX = e.clientX - rect.left, offY = e.clientY - rect.top;
    win.classList.add('dragged');
    win.style.left = rect.left + 'px';
    win.style.top = rect.top + 'px';
    const move = ev => {
      win.style.left = Math.max(0, Math.min(window.innerWidth - 120, ev.clientX - offX)) + 'px';
      win.style.top = Math.max(0, Math.min(window.innerHeight - 100, ev.clientY - offY)) + 'px';
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  });
}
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
