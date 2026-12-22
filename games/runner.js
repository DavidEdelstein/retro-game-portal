// Runner — one-button arcade, three mechanics, three lanes.
//
// Flip: tap reverses gravity; run on the floor, then the ceiling.
// Jump: tap to jump; gravity always brings you back to the floor.
// Hold: hold to rise, release to sink; touching floor or ceiling crashes.
//
// Fairness is structural, from the Dec 16 POC lessons: spawning is
// distance-based (never time-based), and the gap between obstacles is
// a TIME window — react time plus the mechanic's crossing/landing
// time — converted to pixels at current speed. The window starts
// roomy and condenses every 150m down to that fairness floor, never
// below it, so an endless run gets denser but never impossible.
// Jump pillars stay well under the jump apex, and the player's
// hitbox is shrunk inside the sprite. Difficulty comes from speed,
// density, and timing, never impossible spawns.

export const WORLD = { w: 720, h: 360, floor: 324, ceil: 36, playerX: 118 };
export const PLAYER_R = 16;
export const HITBOX_R = 10; // forgiving: ~62% of the visible sprite

export const MECHANICS = [
  { id: 'flip', name: 'Flip', icon: '⇅',
    blurb: 'Tap to flip gravity. Run on the floor, then the ceiling.',
    action: 'Flip gravity' },
  { id: 'jump', name: 'Jump', icon: '⬆',
    blurb: 'Tap to jump the pillars. Gravity always brings you back.',
    action: 'Jump' },
  { id: 'hold', name: 'Hold', icon: '✦',
    blurb: 'Hold to rise, release to sink. Thread the gaps — floor and ceiling crash.',
    action: 'Hold to rise' },
];

// Speeds in px/s (logical world units). Chill is genuinely gentle for a
// 6-year-old: slow start, low cap, wide gaps, short pillars, wide hold
// gaps. Turbo earns its name but the spawn math below still guarantees
// a react/land window at the capped top speed.
export const LANES = [
  { id: 'chill', name: 'Chill', sublabel: 'gentle · ages 6+',
    startSpeed: 205, maxSpeed: 295, ramp: 3.5,
    react: 0.95, gapExtra: 0.75, gapStep: 0.13, gapJitter: 140,
    pillar: [46, 88], holdGap: 224,
    stars: [100, 250, 500] },
  { id: 'normal', name: 'Normal', sublabel: 'the real run',
    startSpeed: 275, maxSpeed: 425, ramp: 6.5,
    react: 0.8, gapExtra: 0.32, gapStep: 0.10, gapJitter: 80,
    pillar: [58, 118], holdGap: 196,
    stars: [150, 350, 700] },
  { id: 'turbo', name: 'Turbo', sublabel: 'teen speed',
    startSpeed: 355, maxSpeed: 545, ramp: 10,
    react: 0.68, gapExtra: 0.22, gapStep: 0.09, gapJitter: 70,
    pillar: [70, 142], holdGap: 172,
    stars: [200, 450, 900] },
];

export const PHYS = {
  // Flip: strong gravity + a small kick toward the new surface, so the
  // response is near-immediate (transit ~0.31s, no slow ascent).
  flipGravity: 4800, flipMaxVy: 1600, flipKick: 90,
  jumpGravity: 2450, jumpVel: 990,
  // Hold: damped and asymmetric — gentle rise, slower sink — so it
  // plays as steering, not frantic tapping. Braking (reversing
  // vertical direction) is firmer so controls still answer.
  holdRiseMax: 300, holdSinkMax: 240,
  holdRiseAccel: 1500, holdSinkAccel: 850, holdBrakeAccel: 1900,
  holdSpeedFactor: 0.84, // Hold lanes run a little slower overall
};

export function jumpApex() {
  return (PHYS.jumpVel * PHYS.jumpVel) / (2 * PHYS.jumpGravity);
}
export function jumpAirtime() {
  return (2 * PHYS.jumpVel) / PHYS.jumpGravity;
}
// Time for a flip to carry the player from one surface to the other,
// including the kick toward the new surface.
export function flipTransit() {
  const d = (WORLD.floor - PLAYER_R) - (WORLD.ceil + PLAYER_R);
  const g = PHYS.flipGravity, k = PHYS.flipKick;
  return (-k + Math.sqrt(k * k + 2 * g * d)) / g;
}
// Worst-case vertical adjustment in Hold: gate centers can shift by at
// most the course minus the gap and spawn margins; add slack for being
// off-center in the previous gate, at the (slow) sink speed, plus a
// response allowance for the damped controls.
export function holdCrossTime(lane) {
  const maxShift = Math.max(0, (WORLD.floor - WORLD.ceil) - lane.holdGap - 52);
  return (maxShift + 48) / PHYS.holdSinkMax + 0.22;
}
export function crossTime(lane, mechanicId) {
  return mechanicId === 'flip' ? flipTransit()
    : mechanicId === 'jump' ? jumpAirtime() * 0.72
    : holdCrossTime(lane);
}
// The fairness floor as a time window: react + cross. Gaps condense
// toward this with distance and never go below it.
export function fairnessWindow(lane, mechanicId) {
  return lane.react + crossTime(lane, mechanicId);
}
export function speedFactor(mechanicId) {
  return mechanicId === 'hold' ? PHYS.holdSpeedFactor : 1;
}
export function laneStartSpeed(lane, mechanicId) {
  return lane.startSpeed * speedFactor(mechanicId);
}
export function laneMaxSpeed(lane, mechanicId) {
  return lane.maxSpeed * speedFactor(mechanicId);
}
// Density ramp: extra window above the floor, shrinking one step
// every 150m until only the fairness floor remains.
export const DENSITY_STEP_METERS = 150;
export function densityExtra(lane, meters) {
  const steps = Math.floor(Math.max(0, meters) / DENSITY_STEP_METERS);
  return Math.max(0, lane.gapExtra - steps * lane.gapStep);
}
export function spawnWindow(lane, mechanicId, meters) {
  return fairnessWindow(lane, mechanicId) + densityExtra(lane, meters);
}
export function densityFloorMeters(lane) {
  return Math.ceil(lane.gapExtra / lane.gapStep) * DENSITY_STEP_METERS;
}
// Minimum obstacle spacing (px) at capped top speed and full density:
// the fairness floor in pixels. Early-run gaps are smaller in pixels
// (speed is lower) but larger in seconds — see nextSpawnGap.
export function minSpawnGap(lane, mechanicId) {
  return Math.round(laneMaxSpeed(lane, mechanicId) *
    fairnessWindow(lane, mechanicId)) + 46;
}
// Next gap in px: current speed (plus the speed gained while crossing
// the gap, so the window still holds on arrival) times the spawn
// window at this distance, plus jitter that also shrinks as density
// ramps. At top speed past the density floor this is minSpawnGap +
// a small jitter — denser than the old fixed gaps, never unfair.
export function nextSpawnGap(lane, mechanicId, opts = {}) {
  const meters = opts.meters ?? 0;
  const rng = opts.rng ?? Math.random;
  const factor = speedFactor(mechanicId);
  const maxSpeed = laneMaxSpeed(lane, mechanicId);
  const speed = Math.min(maxSpeed, opts.speed ?? maxSpeed);
  const window = spawnWindow(lane, mechanicId, meters);
  const arrivalSpeed = Math.min(maxSpeed,
    speed + lane.ramp * factor * window);
  const extraFrac = lane.gapExtra > 0
    ? densityExtra(lane, meters) / lane.gapExtra : 0;
  const jitter = 18 + (lane.gapJitter - 18) * extraFrac;
  return Math.round(arrivalSpeed * window) + 46 +
    Math.floor(rng() * jitter);
}
// Beat-your-best progress for the HUD.
export function bestProgress(meters, best) {
  if (!best) return { remaining: 0, passed: false, hasBest: false };
  return {
    remaining: Math.max(0, best - meters),
    passed: meters > best,
    hasBest: true,
  };
}
export function maxPillarHeight(lane) { return lane.pillar[1]; }
export function starCount(meters, lane) {
  if (meters >= lane.stars[2]) return 3;
  if (meters >= lane.stars[1]) return 2;
  if (meters >= lane.stars[0]) return 1;
  return 0;
}
export function boardKey(mechanicId, laneId) { return `${mechanicId}:${laneId}`; }
// Crisp canvas (David Dec 21): the backing store matches the canvas's
// displayed size times devicePixelRatio (capped at 3), so enlarging
// the window re-renders sharp instead of stretching 720x360 pixels.
// Logical world coordinates never change; draw() scales to fit.
export function canvasBackingSize(displayW, displayH, dpr = 1) {
  const scale = Math.min(3, Math.max(1, dpr || 1));
  return {
    width: Math.max(1, Math.round(displayW * scale)),
    height: Math.max(1, Math.round(displayH * scale)),
    scale,
  };
}
// Forgiving collision: circle (shrunk hitbox) vs rect.
export function circleHitsRect(cx, cy, r, rect) {
  const nx = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
  const ny = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
  const dx = cx - nx, dy = cy - ny;
  return dx * dx + dy * dy < r * r;
}

// ---------- Background parallax ----------
// Smooth by construction: the skyline is a FIXED tile of building shapes
// that only translates; shapes never depend on their screen x. (The old
// code derived each bar's height from its moving x, so heights reshaped
// every frame and the bars strobed.) Offsets wrap by exactly one tile
// period, so the pattern at wrap is identical — no pop, no toggling.
export const BG = {
  skylineTile: 360, skylineFactor: 0.16, skylineAlpha: 0.7,
  gridSpacing: 72, gridFactor: 0.32, gridAlpha: 0.22,
};
// Fixed silhouette inside one tile: floor buildings + smaller ceiling
// blocks. Heights are constants, never a function of position.
export const SKYLINE_BUILDINGS = [
  { x: 0, w: 62, h: 86, ceil: false },
  { x: 70, w: 42, h: 58, ceil: false },
  { x: 120, w: 74, h: 104, ceil: false },
  { x: 202, w: 48, h: 66, ceil: false },
  { x: 258, w: 66, h: 92, ceil: false },
  { x: 330, w: 30, h: 52, ceil: false },
  { x: 34, w: 54, h: 40, ceil: true },
  { x: 150, w: 66, h: 52, ceil: true },
  { x: 272, w: 48, h: 36, ceil: true },
];
export function parallaxOffset(scroll, factor, period, reduced = false) {
  if (reduced || factor === 0) return 0;
  const m = ((scroll * factor) % period + period) % period;
  return -m;
}
export function skylineRects(scroll, reduced = false) {
  const off = parallaxOffset(scroll, BG.skylineFactor, BG.skylineTile, reduced);
  const rects = [];
  // Fixed tile count so the rect list itself never pops in/out.
  for (let k = -1; k <= 2; k++) {
    const tileX = off + k * BG.skylineTile;
    for (const b of SKYLINE_BUILDINGS) {
      rects.push({
        x: tileX + b.x, w: b.w, h: b.h,
        y: b.ceil ? WORLD.ceil : WORLD.floor - b.h,
      });
    }
  }
  return rects;
}
export function gridLineXs(scroll, reduced = false) {
  const off = parallaxOffset(scroll, BG.gridFactor, BG.gridSpacing, reduced);
  const xs = [];
  for (let k = -1; k <= Math.ceil(WORLD.w / BG.gridSpacing) + 1; k++)
    xs.push(off + k * BG.gridSpacing);
  return xs;
}

// ---------- UI ----------
const reducedMotion = () =>
  typeof matchMedia === 'function' &&
  matchMedia('(prefers-reduced-motion: reduce)').matches;

export function mountRunner(root, hooks) {
  // hooks: { getBest(key), getStars(key), saveRun(key, meters, stars),
  //          beep(kind), playerKey() } — playerKey identifies the current
  // profile ('guest' when none) so session bests never leak across players.
  let mechIndex = 0, laneIndex = 1; // Flip + Normal first impression
  const mech = () => MECHANICS[mechIndex];
  const lane = () => LANES[laneIndex];
  const key = () => boardKey(mech().id, lane().id);

  root.innerHTML = `
    <div class="runner board-game">
      <div class="game-toolbar">
        <div class="runner-tabs">
          <div class="runner-mechs" role="tablist" aria-label="Mechanic"></div>
          <div class="runner-lanes" role="tablist" aria-label="Speed lane"></div>
        </div>
        <div class="coach" aria-live="polite"></div>
        <button type="button" class="info-btn" aria-haspopup="dialog" aria-label="How to play, stars and tips" title="How to play, stars and tips">ⓘ</button>
        <button type="button" class="side-toggle" aria-expanded="true">Hide side panel</button>
      </div>
      <div class="runner-main board-main">
        <div class="board-wrap runner-stage-wrap">
          <canvas class="runner-canvas" width="${WORLD.w}" height="${WORLD.h}" tabindex="0"
            aria-label="Runner game canvas. Tap, click, or press Space to play."></canvas>
          <div class="hud runner-hud"></div>
          <div class="runner-overlay" hidden></div>
        </div>
        <div class="split-divider" role="separator" tabindex="0" aria-orientation="vertical" aria-label="Resize game view and side panel" aria-valuemin="32" aria-valuemax="82" aria-valuenow="76" title="Drag to resize panels · double-click to reset"><span class="split-grip" aria-hidden="true"></span></div>
        <div class="runner-side board-side">
          <div class="debug-row runner-actions">
            <button type="button" data-act="go"></button>
            <button type="button" data-act="pause">❚❚ Pause</button>
            <button type="button" data-act="restart">↺ Restart</button>
          </div>
        </div>
      </div>
      <div class="info-modal" hidden role="dialog" aria-modal="true" aria-label="Runner help">
        <div class="info-backdrop" data-info-close></div>
        <div class="info-card">
          <div class="info-head"><strong>Runner</strong><button type="button" class="info-close" data-info-close aria-label="Close help">✕</button></div>
          <p class="info-stats" aria-live="polite"></p>
              <div class="runner-rules rule-card" aria-label="Runner stars"></div>
              <div class="rule-card game-note-card" aria-label="Runner reminders">
                <div class="info-row"><span class="info-key">Play</span><span>Tap the course or big button, or press Space / ↑.</span></div>
                <div class="info-row"><span class="info-key">Pause</span><span>Press P.</span></div>
                <div class="info-row"><span class="info-key">🎯 Best</span><span>HUD counts down to your best and flashes when you pass it. Guests chase a session best.</span></div>
              </div>
          <p class="info-autosave">Progress saves automatically for named players. Guests chase a session best.</p>
        </div>
      </div>
    </div>`;

  const $ = sel => root.querySelector(sel);
  const canvas = $('.runner-canvas');
  const ctx = canvas.getContext('2d');

  // Keep the backing store matched to display size x DPR. Changing
  // canvas.width clears it, so repaint right after a real change.
  // ResizeObserver catches window drags/maximize/side-panel toggles;
  // the window resize listener catches DPR changes (monitor moves).
  function syncCanvasResolution() {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const target = canvasBackingSize(rect.width, rect.height,
      window.devicePixelRatio || 1);
    if (canvas.width === target.width && canvas.height === target.height)
      return;
    canvas.width = target.width;
    canvas.height = target.height;
    draw();
  }
  if (typeof ResizeObserver === 'function')
    new ResizeObserver(syncCanvasResolution).observe(canvas);
  window.addEventListener('resize', syncCanvasResolution);

  // Game state. phase: ready | countdown | running | paused | crashed
  let phase = 'ready';
  let raf = 0, lastT = 0;
  let speed = 0, distance = 0, scroll = 0, countT = 0;
  let py = WORLD.floor - PLAYER_R, vy = 0, gravDir = 1, grounded = true;
  let holding = false, obstacles = [], spawnIn = 0, trail = [];
  let crashMeters = 0, crashStars = 0, newBest = false, crashPrevBest = 0;
  // Beat-your-best: session bests/last runs per player+board (guest
  // included), the target captured at run start, mid-run pass flash.
  const sessionBests = {}, lastRuns = {};
  let targetBest = 0, passedBest = false, bestFlashT = 0;
  const sessionKey = () =>
    `${(hooks.playerKey && hooks.playerKey()) || 'guest'}|${key()}`;
  const isGuest = () => !hooks.playerKey || hooks.playerKey() === 'guest';
  function displayBest() {
    const session = sessionBests[sessionKey()] || 0;
    return isGuest() ? session : Math.max(hooks.getBest(key()), session);
  }
  function lastRun() { return lastRuns[sessionKey()]; }

  function palette() {
    const cs = getComputedStyle(root);
    const v = (name, fallback) => (cs.getPropertyValue(name) || '').trim() || fallback;
    return {
      bg: v('--run-bg', '#1b0640'), bg2: v('--run-bg2', '#3d0a72'),
      far: v('--run-far', 'rgba(255,46,154,.35)'),
      near: v('--run-near', 'rgba(0,229,255,.5)'),
      ground: v('--run-ground', '#00d5ff'),
      block: v('--run-block', '#ff2e9a'), blockTop: v('--run-block-top', '#ffd83d'),
      bot: v('--run-bot', '#00e5b0'), botCore: v('--run-bot-core', '#ffffff'),
      trail: v('--run-trail', 'rgba(0,229,176,.55)'),
      text: v('--run-text', '#ffffff'),
    };
  }

  function reset(toReady = true) {
    cancelAnimationFrame(raf); raf = 0;
    phase = toReady ? 'ready' : phase;
    speed = laneStartSpeed(lane(), mech().id);
    distance = 0; scroll = 0; countT = 0;
    gravDir = 1; vy = 0; grounded = true; holding = false;
    py = mech().id === 'hold' ? WORLD.h / 2 : WORLD.floor - PLAYER_R;
    obstacles = []; trail = [];
    targetBest = displayBest(); passedBest = false; bestFlashT = 0;
    // First obstacle arrives after a fair runway, never instantly.
    spawnIn = 620;
    draw();
    renderChrome();
  }

  function startCountdown() {
    if (phase === 'countdown' || phase === 'running') return;
    if (phase === 'crashed' || phase === 'paused') reset(false);
    phase = 'countdown';
    countT = 0.9;
    hooks.beep('hint');
    renderChrome();
    runLoop();
  }
  function pause() {
    if (phase !== 'running' && phase !== 'countdown') return;
    phase = 'paused';
    cancelAnimationFrame(raf); raf = 0;
    renderChrome(); draw();
  }
  function resume() {
    if (phase !== 'paused') return;
    phase = 'running';
    renderChrome();
    runLoop();
  }

  function press(down) {
    if (phase === 'ready' || phase === 'crashed') {
      if (down) startCountdown();
      return;
    }
    if (phase === 'paused') { if (down) resume(); return; }
    if (phase !== 'running') return;
    if (mech().id === 'hold') { holding = down; return; }
    if (!down) return;
    if (mech().id === 'flip') {
      gravDir *= -1; grounded = false;
      vy = gravDir * PHYS.flipKick; // immediate response, no slow ascent
      hooks.beep('pop-on');
    } else if (mech().id === 'jump' && grounded) {
      vy = -PHYS.jumpVel; grounded = false;
      hooks.beep('pop-on');
    }
  }

  function spawnObstacle() {
    const w = 34 + Math.random() * 22;
    if (mech().id === 'hold') {
      const gapH = lane().holdGap;
      const margin = 26;
      const center = WORLD.ceil + margin + gapH / 2 +
        Math.random() * Math.max(1, (WORLD.floor - WORLD.ceil) - gapH - margin * 2);
      obstacles.push({ x: WORLD.w + 30, w, kind: 'gate',
        gapTop: center - gapH / 2, gapBottom: center + gapH / 2 });
    } else if (mech().id === 'flip') {
      const fromFloor = Math.random() < 0.5;
      const h = lane().pillar[0] + Math.random() * (lane().pillar[1] - lane().pillar[0]);
      obstacles.push({ x: WORLD.w + 30, w, kind: fromFloor ? 'floor' : 'ceil', h });
    } else {
      // Jump: mostly floor pillars to clear; sometimes a ceiling block
      // that punishes jumping — stay grounded and run under it. Ceiling
      // blocks never reach into jump-apex head space unfairly: their
      // bottom stays above the grounded player's head clearance line
      // only when you jump, which is the readable lesson.
      if (Math.random() < 0.3) {
        obstacles.push({ x: WORLD.w + 30, w, kind: 'ceil', h: 74 + Math.random() * 40 });
      } else {
        const h = lane().pillar[0] + Math.random() * (lane().pillar[1] - lane().pillar[0]);
        obstacles.push({ x: WORLD.w + 30, w, kind: 'floor', h });
      }
    }
    spawnIn = nextSpawnGap(lane(), mech().id,
      { meters: meters(), speed });
  }

  function obstacleRects(o) {
    if (o.kind === 'gate') return [
      { x: o.x, y: WORLD.ceil - 60, w: o.w, h: o.gapTop - WORLD.ceil + 60 },
      { x: o.x, y: o.gapBottom, w: o.w, h: WORLD.floor - o.gapBottom + 60 },
    ];
    if (o.kind === 'floor') return [{ x: o.x, y: WORLD.floor - o.h, w: o.w, h: o.h }];
    return [{ x: o.x, y: WORLD.ceil, w: o.w, h: o.h }];
  }

  function crash() {
    phase = 'crashed';
    cancelAnimationFrame(raf); raf = 0;
    crashMeters = Math.floor(distance / 25);
    crashStars = starCount(crashMeters, lane());
    crashPrevBest = targetBest;
    newBest = crashMeters > crashPrevBest;
    lastRuns[sessionKey()] = crashMeters;
    if (crashMeters > (sessionBests[sessionKey()] || 0))
      sessionBests[sessionKey()] = crashMeters;
    hooks.saveRun(key(), crashMeters, crashStars);
    hooks.beep('bump');
    if (crashStars > 0) setTimeout(() => hooks.beep('win'), 220);
    renderChrome(); draw();
  }

  function step(dt) {
    if (phase === 'countdown') {
      countT -= dt;
      if (countT <= 0) { phase = 'running'; renderChrome(); }
      return;
    }
    if (phase !== 'running') return;
    speed = Math.min(laneMaxSpeed(lane(), mech().id),
      speed + lane().ramp * speedFactor(mech().id) * dt);
    if (bestFlashT > 0) bestFlashT -= dt;
    if (!passedBest && targetBest > 0 && meters() > targetBest) {
      passedBest = true; bestFlashT = 1.6;
      hooks.beep('win');
    }
    const dx = speed * dt;
    distance += dx; scroll += dx;

    if (mech().id === 'flip') {
      vy = Math.max(-PHYS.flipMaxVy, Math.min(PHYS.flipMaxVy,
        vy + gravDir * PHYS.flipGravity * dt));
      py += vy * dt;
      grounded = false;
      if (py >= WORLD.floor - PLAYER_R) { py = WORLD.floor - PLAYER_R; vy = 0; grounded = gravDir > 0; }
      if (py <= WORLD.ceil + PLAYER_R) { py = WORLD.ceil + PLAYER_R; vy = 0; grounded = gravDir < 0; }
    } else if (mech().id === 'jump') {
      vy += PHYS.jumpGravity * dt;
      py += vy * dt;
      if (py >= WORLD.floor - PLAYER_R) {
        if (!grounded) hooks.beep('pop-off');
        py = WORLD.floor - PLAYER_R; vy = 0; grounded = true;
      }
    } else {
      const target = holding ? -PHYS.holdRiseMax : PHYS.holdSinkMax;
      // Damped approach; firmer braking when reversing direction.
      const reversing = (holding && vy > 0) || (!holding && vy < 0);
      const accel = reversing ? PHYS.holdBrakeAccel
        : holding ? PHYS.holdRiseAccel : PHYS.holdSinkAccel;
      const dv = accel * dt;
      vy += Math.max(-dv, Math.min(dv, target - vy));
      py += vy * dt;
      if (py - HITBOX_R <= WORLD.ceil || py + HITBOX_R >= WORLD.floor) {
        py = Math.max(WORLD.ceil + PLAYER_R, Math.min(WORLD.floor - PLAYER_R, py));
        crash(); return;
      }
    }

    spawnIn -= dx;
    if (spawnIn <= 0) spawnObstacle();
    for (const o of obstacles) o.x -= dx;
    obstacles = obstacles.filter(o => o.x + o.w > -40);

    trail.push({ x: WORLD.playerX, y: py });
    if (trail.length > 14) trail.shift();

    for (const o of obstacles)
      for (const r of obstacleRects(o))
        if (circleHitsRect(WORLD.playerX, py, HITBOX_R, r)) { crash(); return; }
  }

  function draw() {
    // Logical world -> backing-store pixels (see canvasBackingSize).
    ctx.setTransform(canvas.width / WORLD.w, 0, 0,
      canvas.height / WORLD.h, 0, 0);
    const p = palette();
    const grad = ctx.createLinearGradient(0, 0, 0, WORLD.h);
    grad.addColorStop(0, p.bg2); grad.addColorStop(1, p.bg);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, WORLD.w, WORLD.h);

    // Parallax: fixed skyline silhouette drifting slowly + a soft grid.
    // Shapes only translate (see BG helpers); alpha is capped low so the
    // background never competes with obstacles. Reduced motion = static.
    const still = reducedMotion();
    ctx.globalAlpha = BG.skylineAlpha;
    ctx.fillStyle = p.far;
    for (const r of skylineRects(scroll, still)) ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.globalAlpha = BG.gridAlpha;
    ctx.strokeStyle = p.near; ctx.lineWidth = 1;
    ctx.beginPath();
    for (const x of gridLineXs(scroll, still)) {
      ctx.moveTo(x, WORLD.ceil); ctx.lineTo(x, WORLD.floor);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Surfaces.
    ctx.fillStyle = p.ground;
    ctx.fillRect(0, WORLD.floor, WORLD.w, 4);
    ctx.fillRect(0, WORLD.ceil - 4, WORLD.w, 4);
    ctx.globalAlpha = 0.35;
    ctx.fillRect(0, WORLD.floor + 4, WORLD.w, WORLD.h - WORLD.floor - 4);
    ctx.fillRect(0, 0, WORLD.w, WORLD.ceil - 4);
    ctx.globalAlpha = 1;

    // Obstacles: sleek pillars with a bright cap edge.
    for (const o of obstacles) {
      for (const r of obstacleRects(o)) {
        ctx.fillStyle = p.block;
        ctx.fillRect(r.x, r.y, r.w, r.h);
        ctx.fillStyle = p.blockTop;
        const capY = o.kind === 'floor' || (o.kind === 'gate' && r.y > WORLD.h / 2)
          ? r.y : r.y + r.h - 6;
        ctx.fillRect(r.x, capY, r.w, 6);
        ctx.globalAlpha = 0.25; ctx.fillStyle = '#ffffff';
        ctx.fillRect(r.x + 4, r.y, 5, r.h);
        ctx.globalAlpha = 1;
      }
    }

    // Trail.
    if (!reducedMotion()) {
      trail.forEach((t, i) => {
        ctx.globalAlpha = (i / trail.length) * 0.5;
        ctx.fillStyle = p.trail;
        ctx.beginPath();
        ctx.arc(t.x - (trail.length - i) * 7, t.y, 4 + i * 0.55, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;
    }

    // Orb-bot: glowing core, ring, eye that looks where gravity points.
    const bob = phase === 'running' && grounded && !reducedMotion()
      ? Math.sin(scroll / 26) * 1.6 : 0;
    const y = py + bob;
    ctx.save();
    ctx.shadowColor = p.bot; ctx.shadowBlur = 18;
    ctx.fillStyle = p.bot;
    ctx.beginPath(); ctx.arc(WORLD.playerX, y, PLAYER_R, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = p.botCore; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(WORLD.playerX, y, PLAYER_R - 4, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = p.botCore;
    ctx.beginPath(); ctx.arc(WORLD.playerX - 4, y - 5, 5.5, 0, Math.PI * 2); ctx.fill();
    const look = mech().id === 'hold' ? (holding ? -3 : 3) : gravDir * 3;
    ctx.fillStyle = '#101828';
    ctx.beginPath(); ctx.arc(WORLD.playerX + 6, y + look, 4.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(WORLD.playerX + 7.5, y + look - 1.5, 1.7, 0, Math.PI * 2); ctx.fill();
    // Little tread ticks under/over the bot, flipped with gravity.
    ctx.strokeStyle = p.botCore; ctx.lineWidth = 3; ctx.lineCap = 'round';
    const treadY = y + (mech().id === 'flip' ? gravDir : 1) * (PLAYER_R + 3);
    ctx.beginPath();
    ctx.moveTo(WORLD.playerX - 11, treadY); ctx.lineTo(WORLD.playerX + 11, treadY);
    ctx.stroke();
    ctx.restore();

    // Beat-your-best flash, mid-run.
    if (bestFlashT > 0 && phase === 'running') {
      ctx.save();
      ctx.globalAlpha = Math.min(1, bestFlashT / 0.5);
      ctx.fillStyle = p.blockTop;
      ctx.textAlign = 'center';
      ctx.font = '900 40px system-ui, sans-serif';
      ctx.shadowColor = p.blockTop; ctx.shadowBlur = 22;
      ctx.fillText('★ NEW BEST! ★', WORLD.w / 2, 96);
      ctx.restore();
    }

    // In-canvas state text (ready / countdown / paused).
    ctx.fillStyle = p.text;
    ctx.textAlign = 'center';
    if (phase === 'ready') {
      ctx.font = '800 30px system-ui, sans-serif';
      ctx.fillText(`${mech().name} · ${lane().name}`, WORLD.w / 2, 128);
      ctx.font = '700 19px system-ui, sans-serif';
      ctx.fillText(mech().id === 'hold' ? 'Hold to rise — release to sink'
        : mech().id === 'flip' ? 'Tap to flip gravity' : 'Tap to jump',
        WORLD.w / 2, 160);
      ctx.font = '600 15px system-ui, sans-serif';
      ctx.globalAlpha = 0.85;
      ctx.fillText('Tap the course or press Space to start', WORLD.w / 2, 188);
      ctx.globalAlpha = 1;
    } else if (phase === 'countdown') {
      ctx.font = '900 64px system-ui, sans-serif';
      ctx.fillText(String(Math.max(1, Math.ceil(countT / 0.3))), WORLD.w / 2, WORLD.h / 2 + 22);
    } else if (phase === 'paused') {
      ctx.font = '800 30px system-ui, sans-serif';
      ctx.fillText('Paused', WORLD.w / 2, WORLD.h / 2);
      ctx.font = '600 16px system-ui, sans-serif';
      ctx.fillText('Tap or press Space to keep running', WORLD.w / 2, WORLD.h / 2 + 30);
    }
  }

  function meters() { return Math.floor(distance / 25); }

  function renderChrome() {
    const mt = $('.runner-mechs'); mt.innerHTML = '';
    MECHANICS.forEach((m, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'level-tab' + (i === mechIndex ? ' active' : '');
      const st = hooks.getStars(boardKey(m.id, lane().id));
      b.innerHTML = `<span class="lane-main">${m.icon} ${m.name}${st ? ' ' + '★'.repeat(st) : ''}</span>` +
        `<span class="lane-sub">${m.action}</span>`;
      b.title = m.blurb;
      b.onclick = () => { mechIndex = i; hooks.beep('tap'); reset(); };
      mt.appendChild(b);
    });
    const lt = $('.runner-lanes'); lt.innerHTML = '';
    LANES.forEach((l, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'level-tab' + (i === laneIndex ? ' active' : '');
      const st = hooks.getStars(boardKey(mech().id, l.id));
      b.innerHTML = `<span class="lane-main">${l.name}${st ? ' ' + '★'.repeat(st) : ''}</span>` +
        `<span class="lane-sub">${l.sublabel}</span>`;
      b.onclick = () => { laneIndex = i; hooks.beep('tap'); reset(); };
      lt.appendChild(b);
    });

    const best = displayBest();
    const stars = hooks.getStars(key());
    const last = lastRun();
    const prog = bestProgress(meters(), targetBest || best);
    const bestLabel = isGuest() ? 'Session best' : 'Your best';
    const progressText = passedBest || prog.passed ? '★ New best!'
      : !prog.hasBest ? 'Set a best!'
      : prog.remaining === 0 ? 'At your best — push!'
      : `${prog.remaining}m to best`;
    $('.coach').innerHTML = phase === 'crashed'
      ? `<b>Crash at ${crashMeters}m.</b> ` +
        (newBest
          ? crashPrevBest
            ? `New best — beat ${crashPrevBest}m by ${crashMeters - crashPrevBest}m! `
            : `First best on the board! `
          : `${crashPrevBest - crashMeters}m short of your ${crashPrevBest}m best. `) +
        (crashStars ? `${'★'.repeat(crashStars)} earned — ` : '') +
        `Tap to run again.`
      : `<b>${mech().name} · ${lane().name}:</b> ${mech().blurb}` +
        (best ? ` Best ${best}m.` : '');
    $('.runner-hud').innerHTML =
      `<span class="hud-chip">${meters()}m</span>` +
      `<span class="hud-chip${passedBest || prog.passed ? ' best-flash' : ''}">${progressText}</span>` +
      `<span class="hud-chip">${stars ? '★'.repeat(stars) : '☆'} Next ★ ${lane().stars.find(s => meters() < s) ?? '—'}m</span>`;
    $('.info-stats').innerHTML =
      `<b>${mech().name} · ${lane().name}</b> · ${bestLabel} ${best}m · ` +
      `Last ${last != null ? last + 'm' : '—'} · ` +
      `Stars at ${lane().stars[0]}m ★ · ${lane().stars[1]}m ★★ · ${lane().stars[2]}m ★★★`;
    $('.runner-rules').innerHTML =
      `<h4><span class="rule-card-icon" aria-hidden="true">★</span>Stars · ${lane().name}</h4>` +
      `<div class="star-row"><span class="star-mark">★</span><span>Reach ${lane().stars[0]}m</span></div>` +
      `<div class="star-row"><span class="star-mark">★★</span><span>Reach ${lane().stars[1]}m</span></div>` +
      `<div class="star-row"><span class="star-mark">★★★</span><span>Reach ${lane().stars[2]}m</span></div>` +
      `<div class="info-row"><span class="info-key">Fair course</span>` +
      `<span>Gaps condense every ${DENSITY_STEP_METERS}m to a fairness floor. ` +
      `Every gap can still be crossed — deaths are timing, not luck.</span></div>`;

    const go = root.querySelector('[data-act="go"]');
    go.textContent = phase === 'running' ? `▶ ${mech().action}`
      : phase === 'paused' ? '▶ Keep running'
      : phase === 'crashed' ? '▶ Run again' : '▶ Start run';
    const pauseBtn = root.querySelector('[data-act="pause"]');
    pauseBtn.hidden = phase !== 'running' && phase !== 'countdown' &&
      phase !== 'paused';
    pauseBtn.textContent = phase === 'paused' ? '▶ Resume' : '❚❚ Pause';

    const overlay = $('.runner-overlay');
    if (phase === 'crashed') {
      overlay.hidden = false;
      overlay.innerHTML =
        `<div class="runner-crash-stars">${[0, 1, 2].map(i =>
          `<span class="${i < crashStars ? 'earned' : ''}">${i < crashStars ? '★' : '☆'}</span>`).join('')}</div>` +
        `<div class="runner-crash-title">${crashMeters}m${newBest ? ' — new best!' : ''}</div>` +
        `<div class="runner-crash-sub">${mech().name} · ${lane().name} · ` +
        (newBest
          ? crashPrevBest ? `beat your ${crashPrevBest}m best by ${crashMeters - crashPrevBest}m`
            : 'first best on the board'
          : `${crashPrevBest - crashMeters}m short of your ${crashPrevBest}m best`) +
        `</div>` +
        `<button type="button" class="runner-again">▶ Run again</button>`;
      overlay.querySelector('.runner-again').onclick = () => startCountdown();
    } else overlay.hidden = true;
  }

  function runLoop() {
    cancelAnimationFrame(raf);
    lastT = performance.now();
    const frame = now => {
      // Pause if the window was closed or the tab hidden mid-run.
      const win = root.closest('.window');
      if ((win && win.hidden) || document.hidden) { pause(); return; }
      const dt = Math.min(0.033, (now - lastT) / 1000);
      lastT = now;
      step(dt);
      draw();
      if (phase === 'running' || phase === 'countdown') {
        // HUD meters tick without rebuilding the whole chrome.
        const chips = root.querySelectorAll('.runner-hud .hud-chip');
        if (chips[0]) chips[0].textContent = `${meters()}m`;
        if (chips[1]) {
          const prog = bestProgress(meters(), targetBest);
          chips[1].textContent = passedBest || prog.passed ? '★ New best!'
            : !prog.hasBest ? 'Set a best!'
            : prog.remaining === 0 ? 'At your best — push!'
            : `${prog.remaining}m to best`;
          chips[1].classList.toggle('best-flash', passedBest || prog.passed);
        }
        if (chips[2]) chips[2].textContent =
          `${(hooks.getStars(key()) ? '★'.repeat(hooks.getStars(key())) : '☆')} ` +
          `Next ★ ${lane().stars.find(s => meters() < s) ?? '—'}m`;
        raf = requestAnimationFrame(frame);
      }
    };
    raf = requestAnimationFrame(frame);
  }

  function focusStage() {
    // Autofocus the stage on open so Space works immediately.
    try { canvas.focus({ preventScroll: true }); } catch { canvas.focus(); }
  }

  // Controls: canvas + big button share press(); Space/arrows/P on desktop.
  const pressTarget = el => {
    el.addEventListener('pointerdown', e => { e.preventDefault(); focusStage(); press(true); });
    el.addEventListener('pointerup', () => press(false));
    el.addEventListener('pointercancel', () => press(false));
    el.addEventListener('pointerleave', () => { if (holding) press(false); });
  };
  pressTarget(canvas);
  pressTarget(root.querySelector('[data-act="go"]'));
  root.querySelector('[data-act="pause"]').onclick = () => {
    if (phase === 'paused') resume(); else pause();
  };
  root.querySelector('[data-act="restart"]').onclick = () => {
    hooks.beep('tap'); reset(); startCountdown();
  };
  root.tabIndex = 0;
  // Keyboard works whenever Runner is open and the topmost visible
  // window — no click into the window first. Guards: never hijack
  // typing (inputs/selects/textareas/contentEditable), never steal
  // keys when another window is on top, never touch modified combos.
  function runnerIsTopmost() {
    const win = root.closest('.window');
    if (!win || win.hidden) return false;
    // The who's-playing picker owns the keyboard while it is open:
    // Space picks a player, it never starts a run behind the picker.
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
  const ACTION_KEYS = ['Space', 'ArrowUp', 'KeyW'];
  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (!runnerIsTopmost() || isTypingTarget(e)) return;
    if (ACTION_KEYS.includes(e.code)) {
      e.preventDefault(); // Space/arrows must not scroll the page
      if (!e.repeat) press(true);
      else if (mech().id === 'hold') press(true);
    } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
      e.preventDefault();
      if (mech().id === 'hold') holding = false; // sink
      else if (!e.repeat) press(true);
    } else if (e.code === 'KeyP' || e.code === 'Escape') {
      if (!e.repeat) { if (phase === 'paused') resume(); else pause(); }
    }
  });
  document.addEventListener('keyup', e => {
    if (ACTION_KEYS.includes(e.code)) {
      if (runnerIsTopmost() && !isTypingTarget(e)) e.preventDefault();
      press(false);
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
  });

  reset();
  return {
    refresh: () => {
      // Player switch: the beat-your-best target becomes the new
      // player's best (a live run keeps its captured target).
      if (phase !== 'running' && phase !== 'countdown') {
        targetBest = displayBest(); passedBest = false;
      }
      draw(); renderChrome();
    },
    focusStage,
    pause,
    // Theme switches recolor the canvas on the next frame; when idle,
    // repaint immediately so the stage matches the new look.
    repaint: () => { if (phase !== 'running') draw(); },
  };
}
