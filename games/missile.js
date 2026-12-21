// Missile Defense — meteors rain, cities wait, you intercept.
//
// Tap/click (or steer the crosshair and press Space) where the
// explosion should bloom; the nearest surviving base launches an
// interceptor that bursts there, and the bloom catches incoming
// missiles — chain reactions included. Absolute win/lose spine:
// survive the wave with cities standing, or lose every city and the
// game ends. Waves grow faster and split; lanes keep the youngest
// players in the fight with slower meteors and bigger blooms.

export const WORLD = { w: 720, h: 540, ground: 492 };
export const CITY_XS = [92, 202, 360, 518, 628];
export const BASE_XS = [36, 360, 684];

export const LANES = [
  { id: 'cozy', name: 'Cozy', sublabel: 'gentle skies · ages 6+',
    missiles: 8, speed: 52, spawnEvery: 1.55, cooldown: 0.2,
    radius: 68, ammo: 16, splitFrom: 99 },
  { id: 'normal', name: 'Normal', sublabel: 'the real defense',
    missiles: 11, speed: 66, spawnEvery: 1.25, cooldown: 0.28,
    radius: 58, ammo: 14, splitFrom: 4 },
  { id: 'hard', name: 'Hard', sublabel: 'meteor storm',
    missiles: 14, speed: 82, spawnEvery: 1.0, cooldown: 0.34,
    radius: 50, ammo: 12, splitFrom: 3 },
];

// Wave shape: more missiles, faster, closer together — but spawn
// spacing and speed caps keep every wave interceptable with the
// lane's cooldown and bloom radius.
export function waveConfig(lane, wave) {
  const w = Math.max(1, wave);
  return {
    wave: w,
    missiles: lane.missiles + (w - 1) * 3,
    speed: Math.min(lane.speed + (w - 1) * 9, lane.speed * 2.1),
    spawnEvery: Math.max(0.55, lane.spawnEvery - (w - 1) * 0.09),
    splitChance: w >= lane.splitFrom
      ? Math.min(0.3, 0.08 + (w - lane.splitFrom) * 0.04) : 0,
    ammoPerBase: lane.ammo + Math.floor((w - 1) / 2),
  };
}

// Stars by highest wave survived: wave 3 ★, wave 5 ★★, wave 7 with
// at least three cities still standing ★★★.
export function starCount(result) {
  if (!result) return 0;
  const wave = result.waveSurvived || 0;
  if (wave >= 7 && (result.cities || 0) >= 3) return 3;
  if (wave >= 5) return 2;
  if (wave >= 3) return 1;
  return 0;
}
export function isBetter(a, b) {
  if (!b) return true;
  if (a.stars !== b.stars) return a.stars > b.stars;
  if (a.waveSurvived !== b.waveSurvived)
    return a.waveSurvived > b.waveSurvived;
  if (a.score !== b.score) return a.score > b.score;
  return (a.cities || 0) > (b.cities || 0);
}

// Explosion bloom: grows fast, holds, shrinks. Age in seconds.
export function explosionRadiusAt(age, maxRadius) {
  const grow = 0.28, hold = 0.55, shrink = 0.4;
  if (age < 0) return 0;
  if (age < grow) return maxRadius * (age / grow);
  if (age < grow + hold) return maxRadius;
  if (age < grow + hold + shrink)
    return maxRadius * (1 - (age - grow - hold) / shrink);
  return 0;
}
export const EXPLOSION_LIFE = 0.28 + 0.55 + 0.4;

export function createTargets() {
  return {
    cities: CITY_XS.map(x => ({ x, alive: true })),
    bases: BASE_XS.map(x => ({ x, alive: true, ammo: 0 })),
  };
}
// Nearest surviving base with ammo launches the interceptor.
export function chooseBase(bases, targetX) {
  let best = null, bestDist = Infinity;
  for (const base of bases) {
    if (!base.alive || base.ammo <= 0) continue;
    const dist = Math.abs(base.x - targetX);
    if (dist < bestDist) { best = base; bestDist = dist; }
  }
  return best;
}
export function canvasBackingSize(displayW, displayH, dpr = 1) {
  const scale = Math.min(3, Math.max(1, dpr || 1));
  return {
    width: Math.max(1, Math.round(displayW * scale)),
    height: Math.max(1, Math.round(displayH * scale)),
    scale,
  };
}

// ---------- UI ----------
const reducedMotion = () =>
  typeof matchMedia === 'function' &&
  matchMedia('(prefers-reduced-motion: reduce)').matches;

export function mountMissile(root, hooks) {
  // hooks: { getBest(laneId), getStars(laneId),
  //          saveResult(laneId, result, isBetter), beep(kind),
  //          playerKey() } — guest records stay in this module.
  let laneIndex = 1; // Normal first impression
  const lane = () => LANES[laneIndex];

  root.innerHTML = `
    <div class="missile arcade-game board-game">
      <div class="game-toolbar">
        <div class="missile-lanes level-tabs" role="tablist" aria-label="Difficulty"></div>
        <div class="coach" aria-live="polite"></div>
        <button type="button" class="info-btn" aria-haspopup="dialog" aria-label="How to play, stars and tips" title="How to play, stars and tips">ⓘ</button>
        <button type="button" class="side-toggle" aria-expanded="true">Hide side panel</button>
      </div>
      <div class="missile-main board-main">
        <div class="board-wrap arcade-stage-wrap">
          <canvas class="arcade-canvas missile-canvas" width="${WORLD.w}" height="${WORLD.h}" tabindex="0"
            aria-label="Missile Defense canvas. Tap or click the sky to intercept. Arrow keys steer the crosshair, Space fires."></canvas>
          <div class="hud arcade-hud missile-hud"></div>
          <div class="arcade-overlay missile-overlay" hidden></div>
        </div>
        <div class="split-divider" role="separator" tabindex="0" aria-orientation="vertical" aria-label="Resize game view and side panel" aria-valuemin="32" aria-valuemax="78" aria-valuenow="64" title="Drag to resize panels · double-click to reset"><span class="split-grip" aria-hidden="true"></span></div>
        <div class="missile-side board-side arcade-side">
          <div class="debug-row arcade-actions missile-actions">
            <button type="button" data-act="go"></button>
            <button type="button" data-act="pause">❚❚ Pause</button>
            <button type="button" data-act="restart">↺ Restart</button>
          </div>
        </div>
      </div>
      <div class="info-modal" hidden role="dialog" aria-modal="true" aria-label="Missile Defense help">
        <div class="info-backdrop" data-info-close></div>
        <div class="info-card">
          <div class="info-head"><strong>Missile Defense</strong><button type="button" class="info-close" data-info-close aria-label="Close help">✕</button></div>
          <p class="info-stats" aria-live="polite"></p>
          <div class="rule-card" aria-label="Missile Defense stars">
            <h4><span class="rule-card-icon" aria-hidden="true">★</span>Stars</h4>
            <div class="star-row"><span class="star-mark">★</span><span>Survive wave 3</span></div>
            <div class="star-row"><span class="star-mark">★★</span><span>Survive wave 5</span></div>
            <div class="star-row"><span class="star-mark">★★★</span><span>Survive wave 7 with 3+ cities standing</span></div>
          </div>
          <div class="rule-card game-note-card" aria-label="Missile Defense reminders">
            <div class="info-row"><span class="info-key">Intercept</span><span>Tap/click the sky — aim where the meteor will be, the bloom needs a moment to grow.</span></div>
            <div class="info-row"><span class="info-key">Chain</span><span>Missiles caught in a bloom burst too. One good shot can clear three.</span></div>
            <div class="info-row"><span class="info-key">Bases</span><span>Three bases launch interceptors and reload each wave. Cities never rebuild — lose them all and the game ends.</span></div>
            <div class="info-row"><span class="info-key">Keys</span><span>Arrows steer the crosshair, Space fires, P pauses.</span></div>
          </div>
          <p class="info-autosave">Progress saves automatically for named players. Guests chase a session best.</p>
        </div>
      </div>
    </div>`;

  const $ = sel => root.querySelector(sel);
  const canvas = $('.missile-canvas');
  const ctx = canvas.getContext('2d');

  function syncCanvasResolution() {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const target = canvasBackingSize(rect.width, rect.height,
      window.devicePixelRatio || 1);
    if (canvas.width === target.width && canvas.height === target.height) return;
    canvas.width = target.width;
    canvas.height = target.height;
    draw();
  }
  if (typeof ResizeObserver === 'function')
    new ResizeObserver(syncCanvasResolution).observe(canvas);
  window.addEventListener('resize', syncCanvasResolution);

  // phase: ready | playing | paused | wave-won | lost
  let phase = 'ready';
  let raf = 0, lastT = 0;
  let wave = 1, score = 0, intercepted = 0;
  let cities = [], bases = [];
  let missiles = [], interceptors = [], explosions = [], sparks = [];
  let toSpawn = 0, spawnT = 0, cooldownT = 0;
  let crosshair = { x: WORLD.w / 2, y: 220 };
  let endResult = null, newBest = false, targetBest = null;
  let bonusCityAt = 10000;
  const keys = new Set();
  const sessionRecords = {};
  const sessionKey = () =>
    `${(hooks.playerKey && hooks.playerKey()) || 'guest'}|${lane().id}`;
  const isGuest = () => !hooks.playerKey || hooks.playerKey() === 'guest';
  function displayRecord() {
    const session = sessionRecords[sessionKey()] || null;
    if (isGuest()) return session;
    const saved = hooks.getBest(lane().id);
    if (!saved) return session;
    if (!session || !session.best) return saved;
    return {
      best: isBetter(session.best, saved.best) ? session.best : saved.best,
      last: session.last || saved.last,
    };
  }
  const citiesAlive = () => cities.filter(c => c.alive).length;

  function palette() {
    const cs = getComputedStyle(root);
    const v = (name, fallback) => (cs.getPropertyValue(name) || '').trim() || fallback;
    return {
      bg: v('--arcade-bg', '#160a33'), bg2: v('--arcade-bg2', '#3d0a72'),
      grid: v('--arcade-grid', 'rgba(0,213,255,.18)'),
      missile: v('--missile-trail', '#ff3860'),
      interceptor: v('--missile-shot', '#00e5ff'),
      bloom: v('--missile-bloom', '#ffd83d'),
      city: v('--missile-city', '#00e5b0'),
      base: v('--missile-base', '#ff9a3d'),
      ground: v('--missile-ground', '#00d5ff'),
      text: v('--arcade-text', '#ffffff'),
    };
  }

  function reset() {
    cancelAnimationFrame(raf); raf = 0;
    phase = 'ready';
    wave = 1; score = 0; intercepted = 0;
    const targets = createTargets();
    cities = targets.cities; bases = targets.bases;
    missiles = []; interceptors = []; explosions = []; sparks = [];
    toSpawn = 0; spawnT = 0; cooldownT = 0;
    bonusCityAt = 10000;
    endResult = null; newBest = false;
    targetBest = displayRecord()?.best || null;
    draw(); renderChrome();
  }

  function startWave() {
    const config = waveConfig(lane(), wave);
    for (const base of bases) {
      base.alive = true; // bases rebuild each wave; cities do not
      base.ammo = config.ammoPerBase;
    }
    missiles = []; interceptors = []; explosions = [];
    toSpawn = config.missiles;
    spawnT = 0.4;
    cooldownT = 0;
    phase = 'playing';
    hooks.beep('hint');
    renderChrome();
    runLoop();
  }
  function primaryAction() {
    if (phase === 'ready') startWave();
    else if (phase === 'wave-won') { wave += 1; startWave(); }
    else if (phase === 'paused') resume();
    else if (phase === 'lost') { reset(); startWave(); }
  }
  function pause() {
    if (phase !== 'playing') return;
    phase = 'paused';
    cancelAnimationFrame(raf); raf = 0;
    renderChrome(); draw();
  }
  function resume() {
    if (phase !== 'paused') return;
    phase = 'playing';
    renderChrome();
    runLoop();
  }

  function recordResult(waveSurvived) {
    endResult = {
      score, waveSurvived, cities: citiesAlive(),
      stars: starCount({ waveSurvived, cities: citiesAlive() }),
      won: waveSurvived > 0,
    };
    newBest = !targetBest || isBetter(endResult, targetBest);
    const record = sessionRecords[sessionKey()] || {};
    record.last = endResult;
    if (!record.best || isBetter(endResult, record.best))
      record.best = endResult;
    sessionRecords[sessionKey()] = record;
    hooks.saveResult(lane().id, endResult, isBetter);
  }

  function waveWon() {
    const cityBonus = citiesAlive() * 250;
    const ammoBonus = bases.reduce((sum, b) => sum + (b.alive ? b.ammo : 0), 0) * 10;
    score += cityBonus + ammoBonus;
    // Bonus city every 10,000 points, classic rules.
    if (score >= bonusCityAt) {
      bonusCityAt += 10000;
      const dead = cities.find(c => !c.alive);
      if (dead) { dead.alive = true; hooks.beep('win'); }
    }
    phase = 'wave-won';
    cancelAnimationFrame(raf); raf = 0;
    recordResult(wave);
    hooks.beep('win');
    renderChrome(); draw();
  }
  function gameLost() {
    phase = 'lost';
    cancelAnimationFrame(raf); raf = 0;
    recordResult(wave - 1);
    hooks.beep('bump');
    renderChrome(); draw();
  }

  function spawnMissile(fromX, fromY) {
    const config = waveConfig(lane(), wave);
    const targets = [
      ...cities.filter(c => c.alive).map(c => c.x),
      ...bases.filter(b => b.alive).map(b => b.x),
    ];
    const targetX = targets.length && Math.random() < 0.88
      ? targets[Math.floor(Math.random() * targets.length)] +
        (Math.random() * 36 - 18)
      : 30 + Math.random() * (WORLD.w - 60);
    const startX = fromX ?? (20 + Math.random() * (WORLD.w - 40));
    const startY = fromY ?? -10;
    const dx = targetX - startX, dy = WORLD.ground - startY;
    const dist = Math.hypot(dx, dy);
    const speed = config.speed * (0.85 + Math.random() * 0.3);
    missiles.push({
      x: startX, y: startY, startX, startY,
      vx: dx / dist * speed, vy: dy / dist * speed,
      targetX, canSplit: fromX == null &&
        Math.random() < config.splitChance,
      splitAt: 120 + Math.random() * 160,
    });
  }

  function fire(targetX, targetY) {
    if (phase !== 'playing' || cooldownT > 0) return false;
    const y = Math.min(targetY, WORLD.ground - 24);
    const base = chooseBase(bases, targetX);
    if (!base) { hooks.beep('bump'); return false; }
    base.ammo -= 1;
    cooldownT = lane().cooldown;
    const dx = targetX - base.x, dy = y - (WORLD.ground - 14);
    const dist = Math.hypot(dx, dy) || 1;
    const speed = 560;
    interceptors.push({
      x: base.x, y: WORLD.ground - 14, startX: base.x,
      startY: WORLD.ground - 14,
      vx: dx / dist * speed, vy: dy / dist * speed,
      targetX, targetY: y, travel: dist / speed, age: 0,
    });
    hooks.beep('pop-on');
    return true;
  }

  function burst(x, y, friendly) {
    explosions.push({ x, y, age: 0, friendly });
  }

  function step(dt) {
    if (phase !== 'playing') return;
    if (cooldownT > 0) cooldownT -= dt;

    // Keyboard crosshair.
    const speed = 460;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) crosshair.x -= speed * dt;
    if (keys.has('ArrowRight') || keys.has('KeyD')) crosshair.x += speed * dt;
    if (keys.has('ArrowUp') || keys.has('KeyW')) crosshair.y -= speed * dt;
    if (keys.has('ArrowDown') || keys.has('KeyS')) crosshair.y += speed * dt;
    crosshair.x = Math.max(8, Math.min(WORLD.w - 8, crosshair.x));
    crosshair.y = Math.max(8, Math.min(WORLD.ground - 24, crosshair.y));

    if (toSpawn > 0) {
      spawnT -= dt;
      if (spawnT <= 0) {
        spawnMissile();
        toSpawn -= 1;
        spawnT = waveConfig(lane(), wave).spawnEvery *
          (0.7 + Math.random() * 0.6);
      }
    }

    for (const shot of interceptors) {
      shot.age += dt;
      shot.x += shot.vx * dt;
      shot.y += shot.vy * dt;
      if (shot.age >= shot.travel) {
        shot.done = true;
        burst(shot.targetX, shot.targetY, true);
      }
    }
    interceptors = interceptors.filter(s => !s.done);

    for (const boom of explosions) boom.age += dt;
    explosions = explosions.filter(b => b.age < EXPLOSION_LIFE);

    const blooms = explosions.map(b => ({
      x: b.x, y: b.y,
      r: explosionRadiusAt(b.age, lane().radius),
    })).filter(b => b.r > 2);

    for (const missile of missiles) {
      missile.x += missile.vx * dt;
      missile.y += missile.vy * dt;
      if (missile.canSplit && missile.y >= missile.splitAt) {
        missile.canSplit = false;
        spawnMissile(missile.x, missile.y);
        if (Math.random() < 0.5) spawnMissile(missile.x, missile.y);
      }
      // Caught in a bloom? It bursts too — chain reactions.
      if (blooms.some(b => Math.hypot(missile.x - b.x, missile.y - b.y) <= b.r)) {
        missile.dead = true;
        intercepted += 1;
        score += 100;
        burst(missile.x, missile.y, true);
        hooks.beep('pop-on');
        continue;
      }
      if (missile.y >= WORLD.ground) {
        missile.dead = true;
        burst(missile.x, WORLD.ground - 6, false);
        for (const city of cities)
          if (city.alive && Math.abs(city.x - missile.x) < 34) {
            city.alive = false;
            hooks.beep('bump');
          }
        for (const base of bases)
          if (base.alive && Math.abs(base.x - missile.x) < 30) {
            base.alive = false;
            base.ammo = 0;
            hooks.beep('bump');
          }
      }
    }
    missiles = missiles.filter(m => !m.dead);

    for (const spark of sparks) {
      spark.t -= dt;
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
    }
    sparks = sparks.filter(s => s.t > 0);

    if (citiesAlive() === 0) { gameLost(); return; }
    if (toSpawn === 0 && missiles.length === 0 &&
        interceptors.length === 0) {
      // Let the last bloom finish before declaring the wave won.
      if (!explosions.length) waveWon();
    }
  }

  function drawCity(x, alive, p) {
    ctx.save();
    ctx.translate(x, WORLD.ground);
    if (!alive) {
      ctx.fillStyle = 'rgba(120,120,130,.8)';
      ctx.beginPath();
      ctx.moveTo(-22, 0); ctx.lineTo(-10, -10); ctx.lineTo(0, -4);
      ctx.lineTo(12, -12); ctx.lineTo(22, 0); ctx.closePath(); ctx.fill();
      ctx.restore();
      return;
    }
    ctx.shadowColor = p.city; ctx.shadowBlur = 12;
    ctx.fillStyle = p.city;
    // Little skyline: three towers with lit windows.
    const towers = [[-20, 18, 14], [-7, 30, 15], [9, 22, 13]];
    for (const [tx, th, tw] of towers) ctx.fillRect(tx, -th, tw, th);
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,240,180,.95)';
    for (const [tx, th] of towers)
      for (let wy = -th + 5; wy < -5; wy += 8)
        ctx.fillRect(tx + 3, wy, 3, 3);
    ctx.restore();
  }
  function drawBase(base, p) {
    ctx.save();
    ctx.translate(base.x, WORLD.ground);
    ctx.fillStyle = base.alive ? p.base : 'rgba(120,120,130,.8)';
    ctx.beginPath();
    ctx.moveTo(-24, 0); ctx.lineTo(-10, -16); ctx.lineTo(10, -16);
    ctx.lineTo(24, 0); ctx.closePath(); ctx.fill();
    if (base.alive) {
      ctx.strokeStyle = p.base; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(0, -26); ctx.stroke();
      ctx.fillStyle = p.text;
      ctx.font = '900 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(base.ammo), 0, 16);
    }
    ctx.restore();
  }

  function draw() {
    ctx.setTransform(canvas.width / WORLD.w, 0, 0,
      canvas.height / WORLD.h, 0, 0);
    const p = palette();
    const grad = ctx.createLinearGradient(0, 0, 0, WORLD.h);
    grad.addColorStop(0, p.bg2); grad.addColorStop(1, p.bg);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, WORLD.w, WORLD.h);

    // Stars / grid sky.
    ctx.fillStyle = p.grid;
    for (let i = 0; i < 70; i++) {
      const x = (i * 97) % WORLD.w, y = (i * 61) % 380;
      ctx.fillRect(x, y, 2, 2);
    }

    // Missile trails + heads.
    for (const missile of missiles) {
      ctx.strokeStyle = p.missile; ctx.lineWidth = 2.5;
      ctx.globalAlpha = 0.75;
      ctx.beginPath();
      ctx.moveTo(missile.startX, missile.startY);
      ctx.lineTo(missile.x, missile.y);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.save();
      ctx.shadowColor = p.missile; ctx.shadowBlur = 12;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(missile.x, missile.y, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    // Interceptor trails.
    for (const shot of interceptors) {
      ctx.strokeStyle = p.interceptor; ctx.lineWidth = 2.5;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.moveTo(shot.startX, shot.startY);
      ctx.lineTo(shot.x, shot.y);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(shot.x, shot.y, 3.5, 0, Math.PI * 2); ctx.fill();
    }
    // Blooms.
    for (const boom of explosions) {
      const r = explosionRadiusAt(boom.age, lane().radius);
      if (r <= 1) continue;
      ctx.save();
      const bloomGrad = ctx.createRadialGradient(boom.x, boom.y, 0, boom.x, boom.y, r);
      bloomGrad.addColorStop(0, 'rgba(255,255,255,.95)');
      bloomGrad.addColorStop(0.45, boom.friendly ? p.bloom : p.missile);
      bloomGrad.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.globalAlpha = boom.age > EXPLOSION_LIFE - 0.4
        ? Math.max(0, (EXPLOSION_LIFE - boom.age) / 0.4) : 1;
      ctx.fillStyle = bloomGrad;
      ctx.beginPath(); ctx.arc(boom.x, boom.y, r, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // Ground, cities, bases.
    ctx.fillStyle = p.ground;
    ctx.fillRect(0, WORLD.ground, WORLD.w, 4);
    ctx.globalAlpha = 0.3;
    ctx.fillRect(0, WORLD.ground + 4, WORLD.w, WORLD.h - WORLD.ground - 4);
    ctx.globalAlpha = 1;
    for (const city of cities) drawCity(city.x, city.alive, p);
    for (const base of bases) drawBase(base, p);

    // Crosshair while playing.
    if (phase === 'playing') {
      ctx.strokeStyle = p.interceptor; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(crosshair.x, crosshair.y, 13, 0, Math.PI * 2);
      ctx.moveTo(crosshair.x - 20, crosshair.y); ctx.lineTo(crosshair.x - 6, crosshair.y);
      ctx.moveTo(crosshair.x + 6, crosshair.y); ctx.lineTo(crosshair.x + 20, crosshair.y);
      ctx.moveTo(crosshair.x, crosshair.y - 20); ctx.lineTo(crosshair.x, crosshair.y - 6);
      ctx.moveTo(crosshair.x, crosshair.y + 6); ctx.lineTo(crosshair.x, crosshair.y + 20);
      ctx.stroke();
    }

    ctx.fillStyle = p.text;
    ctx.textAlign = 'center';
    if (phase === 'ready') {
      ctx.font = '800 32px system-ui, sans-serif';
      ctx.fillText('Missile Defense', WORLD.w / 2, 210);
      ctx.font = '700 18px system-ui, sans-serif';
      ctx.fillText('Tap the sky to intercept the meteors', WORLD.w / 2, 244);
      ctx.font = '600 15px system-ui, sans-serif';
      ctx.globalAlpha = 0.88;
      ctx.fillText('Protect all five cities. Survive the wave.', WORLD.w / 2, 272);
      ctx.globalAlpha = 1;
    } else if (phase === 'paused') {
      ctx.font = '800 32px system-ui, sans-serif';
      ctx.fillText('Paused', WORLD.w / 2, WORLD.h / 2 - 40);
    }
  }

  function renderChrome() {
    const tabs = $('.missile-lanes');
    tabs.innerHTML = '';
    LANES.forEach((l, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'level-tab' + (i === laneIndex ? ' active' : '');
      const st = hooks.getStars(l.id);
      b.innerHTML = `<span class="lane-main">${l.name}${st ? ' ' + '★'.repeat(st) : ''}</span>` +
        `<span class="lane-sub">${l.sublabel}</span>`;
      b.onclick = () => { laneIndex = i; hooks.beep('tap'); reset(); };
      tabs.appendChild(b);
    });

    const record = displayRecord();
    const best = record?.best || null;
    const last = record?.last || null;
    const remaining = toSpawn + missiles.length;
    $('.coach').innerHTML =
      phase === 'wave-won'
        ? `<b>Wave ${wave} survived!</b> ${citiesAlive()} cit${citiesAlive() === 1 ? 'y' : 'ies'} standing · ` +
          `${score} points${newBest ? ' — new best!' : ''}. Wave ${wave + 1} will be faster.`
        : phase === 'lost'
          ? `<b>The cities have fallen.</b> You survived ${wave - 1} wave${wave - 1 === 1 ? '' : 's'} · ` +
            `${score} points · ${intercepted} intercepted. Aim where meteors will be, not where they are.`
          : phase === 'playing'
            ? `<b>Wave ${wave}:</b> ${remaining} meteor${remaining === 1 ? '' : 's'} to go. ` +
              `Tap the sky to intercept — blooms chain.`
            : `<b>${lane().name}:</b> meteors rain on five cities. Tap the sky to burst them mid-flight.` +
              (best ? ` Best: wave ${best.waveSurvived} survived, ${best.score} points.` : '');
    $('.missile-hud').innerHTML =
      `<span class="hud-chip">Wave ${wave}</span>` +
      `<span class="hud-chip">Score ${score}</span>` +
      `<span class="hud-chip">🏙 ${citiesAlive()}/5 cities</span>` +
      `<span class="hud-chip">🎯 ${intercepted} intercepted</span>` +
      (targetBest && phase === 'playing'
        ? `<span class="hud-chip${score > targetBest.score ? ' best-flash' : ''}">` +
          `${score > targetBest.score ? '★ New best!' : `${targetBest.score - score} to best`}</span>`
        : '');
    $('.info-stats').innerHTML =
      `<b>${lane().name}</b> · ${isGuest() ? 'Session best' : 'Your best'} ` +
      `${best ? `wave ${best.waveSurvived} survived · ${best.score} points ${'★'.repeat(best.stars)}` : '—'} · ` +
      `Last ${last ? `wave ${last.waveSurvived} survived · ${last.score} points` : '—'}`;

    const go = root.querySelector('[data-act="go"]');
    go.textContent = phase === 'ready' ? '▶ Start wave 1'
      : phase === 'playing' ? '🎯 Tap sky to fire'
      : phase === 'paused' ? '▶ Keep defending'
      : phase === 'wave-won' ? `▶ Start wave ${wave + 1}`
      : '▶ Defend again';
    go.disabled = phase === 'playing';
    const pauseBtn = root.querySelector('[data-act="pause"]');
    pauseBtn.hidden = phase !== 'playing' && phase !== 'paused';
    pauseBtn.textContent = phase === 'paused' ? '▶ Resume' : '❚❚ Pause';

    const overlay = $('.missile-overlay');
    if (phase === 'wave-won' || phase === 'lost') {
      overlay.hidden = false;
      overlay.innerHTML =
        `<div class="arcade-end-stars">${[0, 1, 2].map(i =>
          `<span class="${i < (endResult?.stars || 0) ? 'earned' : ''}">${i < (endResult?.stars || 0) ? '★' : '☆'}</span>`).join('')}</div>` +
        `<div class="arcade-end-title">${phase === 'wave-won'
          ? `Wave ${wave} survived!` : 'The cities have fallen'}</div>` +
        `<div class="arcade-end-sub">${score} points · ${citiesAlive()}/5 cities · ` +
        `${intercepted} intercepted${newBest ? ' · new best!' : ''}</div>` +
        `<div class="arcade-end-actions">` +
        `<button type="button" class="arcade-again">▶ ${phase === 'wave-won'
          ? `Start wave ${wave + 1}` : 'Defend again'}</button></div>`;
      overlay.querySelector('.arcade-again').onclick = () => primaryAction();
    } else overlay.hidden = true;
  }

  function runLoop() {
    cancelAnimationFrame(raf);
    lastT = performance.now();
    const frame = now => {
      const win = root.closest('.window');
      if ((win && win.hidden) || document.hidden) { pause(); return; }
      const dt = Math.min(0.033, (now - lastT) / 1000);
      lastT = now;
      step(dt);
      draw();
      if (phase === 'playing') {
        const chips = root.querySelectorAll('.missile-hud .hud-chip');
        if (chips[1]) chips[1].textContent = `Score ${score}`;
        if (chips[2]) chips[2].textContent = `🏙 ${citiesAlive()}/5 cities`;
        if (chips[3]) chips[3].textContent = `🎯 ${intercepted} intercepted`;
        raf = requestAnimationFrame(frame);
      }
    };
    raf = requestAnimationFrame(frame);
  }

  function focusStage() {
    try { canvas.focus({ preventScroll: true }); } catch { canvas.focus(); }
  }
  function pointerToWorld(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) / rect.width * WORLD.w,
      y: (e.clientY - rect.top) / rect.height * WORLD.h,
    };
  }
  canvas.addEventListener('pointermove', e => {
    crosshair = pointerToWorld(e);
    if (phase === 'playing') draw();
  });
  canvas.addEventListener('pointerdown', e => {
    e.preventDefault();
    focusStage();
    crosshair = pointerToWorld(e);
    if (phase === 'playing') fire(crosshair.x, crosshair.y);
    else primaryAction();
    draw();
  });
  root.querySelector('[data-act="go"]').onclick = () => { focusStage(); primaryAction(); };
  root.querySelector('[data-act="pause"]').onclick = () => {
    if (phase === 'paused') resume(); else pause();
  };
  root.querySelector('[data-act="restart"]').onclick = () => {
    hooks.beep('tap'); reset(); focusStage();
  };

  function isTopmost() {
    const win = root.closest('.window');
    if (!win || win.hidden) return false;
    const gate = win.querySelector('.player-gate');
    if (gate && !gate.hidden) return false;
    const info = win.querySelector('.info-modal');
    if (info && !info.hidden) return false;
    const z = el => parseInt(el.style.zIndex, 10) || 0;
    return [...document.querySelectorAll('.window')].every(other =>
      other === win || other.hidden || z(other) < z(win) ||
      (z(other) === z(win) && !other.classList.contains('focused')));
  }
  function isTypingTarget(e) {
    const el = e.target instanceof Element ? e.target : document.activeElement;
    return !!el && (el.matches('input, textarea, select') ||
      el.isContentEditable || el.closest('.split-divider'));
  }
  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (!isTopmost() || isTypingTarget(e)) return;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown',
         'KeyA', 'KeyD', 'KeyW', 'KeyS'].includes(e.code)) {
      e.preventDefault();
      keys.add(e.code);
      if (phase !== 'playing') {
        // Move the crosshair visibly even before the wave starts.
        const nudge = 24;
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') crosshair.x -= nudge;
        if (e.code === 'ArrowRight' || e.code === 'KeyD') crosshair.x += nudge;
        if (e.code === 'ArrowUp' || e.code === 'KeyW') crosshair.y -= nudge;
        if (e.code === 'ArrowDown' || e.code === 'KeyS') crosshair.y += nudge;
        draw();
      }
    } else if (e.code === 'Space') {
      e.preventDefault();
      if (!e.repeat) {
        if (phase === 'playing') fire(crosshair.x, crosshair.y);
        else primaryAction();
      }
    } else if (e.code === 'KeyP') {
      if (!e.repeat) { if (phase === 'paused') resume(); else pause(); }
    }
  });
  document.addEventListener('keyup', e => keys.delete(e.code));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
  });

  reset();
  return {
    refresh: () => {
      if (phase !== 'playing') targetBest = displayRecord()?.best || null;
      draw(); renderChrome();
    },
    focusStage,
    pause,
    repaint: () => { if (phase !== 'playing') draw(); },
  };
}
