// Brick Breaker — paddle, ball, brick walls, falling power-ups.
//
// The classic arcade loop, tuned forgiving: the paddle bounce angle is
// readable (edge hits angle out, center hits go straight), ball speed
// ramps gently within a level, physics substeps so a fast ball can
// never tunnel through a brick or the paddle, and power-ups fall
// slowly enough to catch on purpose. Mouse, touch drag, and arrow
// keys all steer the same paddle; tap/click/Space launches the ball
// (and fires the laser while it is active).

export const WORLD = { w: 720, h: 540, paddleY: 492, paddleH: 16 };
export const BALL_R = 9;
export const BRICK = { cols: 10, w: 64, h: 24, gap: 4, x: 22, y: 64, rowGap: 5 };
export const POWERUPS = [
  { id: 'wide', icon: '↔', name: 'Wide paddle', seconds: 16 },
  { id: 'multi', icon: '✦', name: 'Multi-ball', seconds: 0 },
  { id: 'laser', icon: '⚡', name: 'Laser paddle', seconds: 14 },
];

// Brick patterns: '.' empty, '1'/'2'/'3' = hits to break, 'X' = steel
// (unbreakable, not required to clear). Six levels, gentle first.
export const LEVELS = [
  { id: 'first-wall', name: 'First Wall', speed: 330, blurb: 'One friendly wall. Learn the bounce.',
    rows: [
      '1111111111',
      '1111111111',
      '1111111111',
      '1111111111',
    ] },
  { id: 'checker', name: 'Checkerboard', speed: 350, blurb: 'Gaps to thread the ball through.',
    rows: [
      '1.1.1.1.1.',
      '.1.1.1.1.1',
      '1.1.1.1.1.',
      '.1.1.1.1.1',
      '1111111111',
    ] },
  { id: 'pyramid', name: 'Pyramid', speed: 370, blurb: 'Tougher bricks guard the peak.',
    rows: [
      '....22....',
      '...2112...',
      '..211112..',
      '.11111111.',
      '1111111111',
    ] },
  { id: 'fortress', name: 'Fortress', speed: 390, blurb: 'Steel blocks the direct route.',
    rows: [
      '2222222222',
      '2X111111X2',
      '2112222112',
      '2111111112',
      '.11111111.',
    ] },
  { id: 'rainbow', name: 'Rainbow Rows', speed: 415, blurb: 'Every row tougher than the last.',
    rows: [
      '3333333333',
      '2222222222',
      '2222222222',
      '1111111111',
      '1111111111',
      '1111111111',
    ] },
  { id: 'the-vault', name: 'The Vault', speed: 440, blurb: 'Steel, triple bricks, no mercy.',
    rows: [
      '3X333333X3',
      '3222222223',
      '3211111123',
      '321X11X123',
      '3211111123',
      '3333333333',
    ] },
];

export function brickRect(col, row) {
  return {
    x: BRICK.x + col * (BRICK.w + BRICK.gap),
    y: BRICK.y + row * (BRICK.h + BRICK.rowGap),
    w: BRICK.w, h: BRICK.h,
  };
}

// Deterministic power-up drops: roughly every seventh breakable brick
// carries one, cycling wide → multi → laser, offset per level so the
// same brick does not always drop the same gift. Deterministic means
// a lost level teaches the same lesson on replay.
export function powerupForBrick(levelIndex, brickIndex) {
  if (brickIndex % 7 !== 3) return null;
  return POWERUPS[(levelIndex + Math.floor(brickIndex / 7)) % POWERUPS.length].id;
}

export function createBricks(levelIndex) {
  const level = LEVELS[levelIndex];
  const bricks = [];
  let breakableIndex = 0;
  level.rows.forEach((rowText, row) => {
    [...rowText].forEach((ch, col) => {
      if (ch === '.') return;
      const steel = ch === 'X';
      bricks.push({
        ...brickRect(col, row), col, row,
        hp: steel ? Infinity : Number(ch),
        maxHp: steel ? Infinity : Number(ch),
        steel,
        powerup: steel ? null : powerupForBrick(levelIndex, breakableIndex++),
        alive: true,
      });
    });
  });
  return bricks;
}

export function breakableLeft(bricks) {
  return bricks.filter(b => b.alive && !b.steel).length;
}
export function brickPoints(maxHp) { return maxHp * 50; }

// Paddle bounce: where the ball lands on the paddle sets the angle,
// from straight up (center) to 62° (edge). Speed is preserved.
export function paddleBounce(offset, speed) {
  const clamped = Math.max(-1, Math.min(1, offset));
  const angle = clamped * (62 * Math.PI / 180);
  return { vx: Math.sin(angle) * speed, vy: -Math.cos(angle) * speed };
}

// Stars: clear ★, clear losing at most one ball ★★, clear losing
// none ★★★. Score is the beat-your-best chase inside the level.
export function starCount(result) {
  if (!result || !result.won) return 0;
  if (result.livesLost === 0) return 3;
  if (result.livesLost === 1) return 2;
  return 1;
}
export function isBetter(a, b) {
  if (!b) return true;
  if (a.stars !== b.stars) return a.stars > b.stars;
  if (a.score !== b.score) return a.score > b.score;
  return (a.lives || 0) > (b.lives || 0);
}
export function canvasBackingSize(displayW, displayH, dpr = 1) {
  const scale = Math.min(3, Math.max(1, dpr || 1));
  return {
    width: Math.max(1, Math.round(displayW * scale)),
    height: Math.max(1, Math.round(displayH * scale)),
    scale,
  };
}
export function circleHitsRect(cx, cy, r, rect) {
  const nx = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
  const ny = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
  const dx = cx - nx, dy = cy - ny;
  return dx * dx + dy * dy < r * r;
}

// ---------- UI ----------
const reducedMotion = () =>
  typeof matchMedia === 'function' &&
  matchMedia('(prefers-reduced-motion: reduce)').matches;

export function mountBreaker(root, hooks) {
  // hooks: { getBest(levelId), getStars(levelId),
  //          saveResult(levelId, result, isBetter), beep(kind),
  //          playerKey() } — guest records stay in this module.
  let levelIndex = 0;
  const level = () => LEVELS[levelIndex];

  root.innerHTML = `
    <div class="breaker arcade-game board-game">
      <div class="game-toolbar">
        <div class="breaker-levels level-tabs" role="tablist" aria-label="Level"></div>
        <div class="coach" aria-live="polite"></div>
        <button type="button" class="info-btn" aria-haspopup="dialog" aria-label="How to play, stars and tips" title="How to play, stars and tips">ⓘ</button>
        <button type="button" class="side-toggle" aria-expanded="true">Hide side panel</button>
      </div>
      <div class="breaker-main board-main">
        <div class="board-wrap arcade-stage-wrap">
          <canvas class="arcade-canvas breaker-canvas" width="${WORLD.w}" height="${WORLD.h}" tabindex="0"
            aria-label="Brick Breaker canvas. Move with mouse, finger, or arrow keys. Tap or press Space to launch."></canvas>
          <div class="hud arcade-hud breaker-hud"></div>
          <div class="arcade-overlay breaker-overlay" hidden></div>
        </div>
        <div class="split-divider" role="separator" tabindex="0" aria-orientation="vertical" aria-label="Resize game view and side panel" aria-valuemin="32" aria-valuemax="82" aria-valuenow="74" title="Drag to resize panels · double-click to reset"><span class="split-grip" aria-hidden="true"></span></div>
        <div class="breaker-side board-side arcade-side">
          <div class="debug-row arcade-actions breaker-actions">
            <button type="button" data-act="go"></button>
            <button type="button" data-act="pause">❚❚ Pause</button>
            <button type="button" data-act="restart">↺ Restart</button>
            <button type="button" data-act="next" hidden>▶ Next level</button>
          </div>
        </div>
      </div>
      <div class="info-modal" hidden role="dialog" aria-modal="true" aria-label="Brick Breaker help">
        <div class="info-backdrop" data-info-close></div>
        <div class="info-card">
          <div class="info-head"><strong>Brick Breaker</strong><button type="button" class="info-close" data-info-close aria-label="Close help">✕</button></div>
          <p class="info-stats" aria-live="polite"></p>
          <div class="rule-card" aria-label="Brick Breaker stars">
            <h4><span class="rule-card-icon" aria-hidden="true">★</span>Stars</h4>
            <div class="star-row"><span class="star-mark">★</span><span>Clear every breakable brick</span></div>
            <div class="star-row"><span class="star-mark">★★</span><span>Clear losing at most one ball</span></div>
            <div class="star-row"><span class="star-mark">★★★</span><span>Clear losing no balls</span></div>
          </div>
          <div class="rule-card game-note-card" aria-label="Brick Breaker reminders">
            <div class="info-row"><span class="info-key">Steer</span><span>Mouse, finger drag, or ← → / A D. Edge hits angle the ball out.</span></div>
            <div class="info-row"><span class="info-key">Launch</span><span>Tap, click, or Space. With the laser, that fires instead.</span></div>
            <div class="info-row"><span class="info-key">Power-ups</span><span>↔ wide paddle · ✦ multi-ball · ⚡ laser. Catch them with the paddle.</span></div>
            <div class="info-row"><span class="info-key">Steel</span><span>Gray X bricks never break — route around them.</span></div>
            <div class="info-row"><span class="info-key">Pause</span><span>Press P.</span></div>
          </div>
          <p class="info-autosave">Progress saves automatically for named players. Guests chase a session best.</p>
        </div>
      </div>
    </div>`;

  const $ = sel => root.querySelector(sel);
  const canvas = $('.breaker-canvas');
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

  // phase: ready (ball on paddle) | playing | paused | won | lost
  let phase = 'ready';
  let raf = 0, lastT = 0;
  let bricks = [], balls = [], drops = [], lasers = [], sparks = [];
  let paddleX = WORLD.w / 2, paddleW = 104, paddleTargetX = null;
  let lives = 3, livesLost = 0, score = 0, broken = 0;
  let wideT = 0, laserT = 0, laserCooldown = 0, speedBoost = 0;
  let endResult = null, newBest = false, targetBest = null;
  const keys = new Set();
  const sessionRecords = {};
  const sessionKey = () =>
    `${(hooks.playerKey && hooks.playerKey()) || 'guest'}|${level().id}`;
  const isGuest = () => !hooks.playerKey || hooks.playerKey() === 'guest';
  function displayRecord() {
    const session = sessionRecords[sessionKey()] || null;
    if (isGuest()) return session;
    const saved = hooks.getBest(level().id);
    if (!saved) return session;
    if (!session || !session.best) return saved;
    return {
      best: isBetter(session.best, saved.best) ? session.best : saved.best,
      last: session.last || saved.last,
    };
  }

  function palette() {
    const cs = getComputedStyle(root);
    const v = (name, fallback) => (cs.getPropertyValue(name) || '').trim() || fallback;
    return {
      bg: v('--arcade-bg', '#160a33'), bg2: v('--arcade-bg2', '#3d0a72'),
      grid: v('--arcade-grid', 'rgba(0,213,255,.18)'),
      brick1: v('--arcade-brick1', '#00d5ff'),
      brick2: v('--arcade-brick2', '#ff2e9a'),
      brick3: v('--arcade-brick3', '#ffd83d'),
      steel: v('--arcade-steel', '#8b93a7'),
      paddle: v('--arcade-paddle', '#00e5b0'),
      ball: v('--arcade-ball', '#ffffff'),
      accent: v('--arcade-accent', '#ffd83d'),
      text: v('--arcade-text', '#ffffff'),
    };
  }

  function ballSpeed() { return level().speed + speedBoost; }
  function stuckBall() {
    return { x: paddleX, y: WORLD.paddleY - BALL_R - 2, vx: 0, vy: 0, stuck: true };
  }
  function reset() {
    cancelAnimationFrame(raf); raf = 0;
    phase = 'ready';
    bricks = createBricks(levelIndex);
    paddleX = WORLD.w / 2; paddleW = 104; paddleTargetX = null;
    balls = [stuckBall()];
    drops = []; lasers = []; sparks = [];
    lives = 3; livesLost = 0; score = 0; broken = 0;
    wideT = 0; laserT = 0; laserCooldown = 0; speedBoost = 0;
    endResult = null; newBest = false;
    targetBest = displayRecord()?.best || null;
    draw(); renderChrome();
  }

  function launch() {
    const stuck = balls.find(b => b.stuck);
    if (!stuck) return false;
    const angle = (Math.random() * 0.7 - 0.35);
    stuck.vx = Math.sin(angle) * ballSpeed();
    stuck.vy = -Math.cos(angle) * ballSpeed();
    stuck.stuck = false;
    phase = 'playing';
    hooks.beep('pop-on');
    renderChrome();
    runLoop();
    return true;
  }
  function fireLaser() {
    if (laserT <= 0 || laserCooldown > 0 || phase !== 'playing') return false;
    laserCooldown = 0.24;
    lasers.push({ x: paddleX - paddleW / 2 + 8, y: WORLD.paddleY - 8 });
    lasers.push({ x: paddleX + paddleW / 2 - 8, y: WORLD.paddleY - 8 });
    hooks.beep('hint');
    return true;
  }
  function primaryAction() {
    if (phase === 'ready') launch();
    else if (phase === 'playing') fireLaser();
    else if (phase === 'paused') resume();
    else if (phase === 'won' || phase === 'lost') { reset(); launch(); }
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

  function finish(won) {
    phase = won ? 'won' : 'lost';
    cancelAnimationFrame(raf); raf = 0;
    if (won) score += lives * 150;
    endResult = {
      won, score, lives, livesLost,
      stars: starCount({ won, livesLost }),
    };
    newBest = !targetBest || isBetter(endResult, targetBest);
    const record = sessionRecords[sessionKey()] || {};
    record.last = endResult;
    if (won && (!record.best || isBetter(endResult, record.best)))
      record.best = endResult;
    sessionRecords[sessionKey()] = record;
    hooks.saveResult(level().id, endResult, isBetter);
    hooks.beep(won ? 'win' : 'bump');
    renderChrome(); draw();
  }

  function loseBall() {
    lives -= 1; livesLost += 1;
    wideT = 0; laserT = 0; lasers = []; drops = [];
    paddleW = 104;
    if (lives <= 0) { balls = []; finish(false); return; }
    phase = 'ready';
    balls = [stuckBall()];
    hooks.beep('bump');
    renderChrome(); draw();
  }

  function applyPowerup(id) {
    score += 25;
    if (id === 'wide') { wideT = 16; paddleW = 156; }
    else if (id === 'laser') laserT = 14;
    else if (id === 'multi') {
      const source = balls.filter(b => !b.stuck);
      for (const b of source) {
        if (balls.length >= 5) break;
        const speed = Math.hypot(b.vx, b.vy) || ballSpeed();
        const base = Math.atan2(b.vy, b.vx);
        for (const turn of [-0.42, 0.42]) {
          if (balls.length >= 5) break;
          balls.push({
            x: b.x, y: b.y,
            vx: Math.cos(base + turn) * speed,
            vy: Math.sin(base + turn) * speed,
            stuck: false,
          });
        }
      }
    }
    hooks.beep('win');
  }

  function damageBrick(brick) {
    if (brick.steel) { hooks.beep('pop-off'); return; }
    brick.hp -= 1;
    score += 10;
    if (!reducedMotion())
      for (let i = 0; i < 5; i++)
        sparks.push({
          x: brick.x + brick.w / 2, y: brick.y + brick.h / 2,
          vx: (Math.random() - 0.5) * 220, vy: (Math.random() - 0.7) * 220,
          t: 0.35, hp: brick.maxHp,
        });
    if (brick.hp > 0) { hooks.beep('pop-on'); return; }
    brick.alive = false;
    broken += 1;
    score += brickPoints(brick.maxHp);
    speedBoost = Math.min(110, speedBoost + 2.2);
    if (brick.powerup)
      drops.push({
        x: brick.x + brick.w / 2, y: brick.y + brick.h / 2,
        vy: 150, id: brick.powerup,
      });
    hooks.beep('pop-on');
    if (breakableLeft(bricks) === 0) finish(true);
  }

  function stepBall(ball, dt) {
    // Substep so the ball moves at most ~6px per check: no tunneling
    // through bricks, paddle, or walls at top speed.
    const dist = Math.hypot(ball.vx, ball.vy) * dt;
    const steps = Math.max(1, Math.ceil(dist / 6));
    const sdt = dt / steps;
    for (let s = 0; s < steps && phase === 'playing'; s++) {
      ball.x += ball.vx * sdt;
      ball.y += ball.vy * sdt;
      if (ball.x < BALL_R) { ball.x = BALL_R; ball.vx = Math.abs(ball.vx); }
      if (ball.x > WORLD.w - BALL_R) {
        ball.x = WORLD.w - BALL_R; ball.vx = -Math.abs(ball.vx);
      }
      if (ball.y < BALL_R) { ball.y = BALL_R; ball.vy = Math.abs(ball.vy); }

      // Paddle: only while falling, forgiving top surface.
      if (ball.vy > 0 &&
          ball.y + BALL_R >= WORLD.paddleY &&
          ball.y - BALL_R <= WORLD.paddleY + WORLD.paddleH &&
          Math.abs(ball.x - paddleX) <= paddleW / 2 + BALL_R * 0.6) {
        const offset = (ball.x - paddleX) / (paddleW / 2);
        const speed = Math.max(ballSpeed(), Math.hypot(ball.vx, ball.vy));
        const bounced = paddleBounce(offset, speed);
        ball.vx = bounced.vx; ball.vy = bounced.vy;
        ball.y = WORLD.paddleY - BALL_R - 1;
        hooks.beep('tap');
        continue;
      }

      for (const brick of bricks) {
        if (!brick.alive || !circleHitsRect(ball.x, ball.y, BALL_R, brick))
          continue;
        // Reflect on the shallower penetration axis.
        const overlapX = Math.min(ball.x + BALL_R - brick.x,
          brick.x + brick.w - (ball.x - BALL_R));
        const overlapY = Math.min(ball.y + BALL_R - brick.y,
          brick.y + brick.h - (ball.y - BALL_R));
        if (overlapX < overlapY) {
          ball.vx = ball.x < brick.x + brick.w / 2
            ? -Math.abs(ball.vx) : Math.abs(ball.vx);
          ball.x += ball.vx > 0 ? overlapX * 0.5 : -overlapX * 0.5;
        } else {
          ball.vy = ball.y < brick.y + brick.h / 2
            ? -Math.abs(ball.vy) : Math.abs(ball.vy);
          ball.y += ball.vy > 0 ? overlapY * 0.5 : -overlapY * 0.5;
        }
        // Keep a minimum vertical component so the ball never settles
        // into a near-horizontal endless loop.
        const speed = Math.hypot(ball.vx, ball.vy) || ballSpeed();
        if (Math.abs(ball.vy) < speed * 0.32) {
          ball.vy = Math.sign(ball.vy || -1) * speed * 0.32;
          ball.vx = Math.sign(ball.vx || 1) *
            Math.sqrt(speed * speed - ball.vy * ball.vy);
        }
        damageBrick(brick);
        break;
      }
    }
  }

  function step(dt) {
    if (phase !== 'playing') return;
    // Keyboard steering; pointer target wins while it is fresh.
    const keyDir = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) -
      (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0);
    if (keyDir) {
      paddleX += keyDir * 560 * dt;
      paddleTargetX = null;
    } else if (paddleTargetX != null) {
      const delta = paddleTargetX - paddleX;
      const move = Math.max(-1400 * dt, Math.min(1400 * dt, delta));
      paddleX += move;
    }
    paddleX = Math.max(paddleW / 2, Math.min(WORLD.w - paddleW / 2, paddleX));

    if (wideT > 0) {
      wideT -= dt;
      if (wideT <= 0) paddleW = 104;
    }
    if (laserT > 0) laserT -= dt;
    if (laserCooldown > 0) laserCooldown -= dt;

    for (const ball of balls) if (!ball.stuck) stepBall(ball, dt);
    if (phase !== 'playing') return; // level cleared mid-step
    balls = balls.filter(b => b.y - BALL_R <= WORLD.h + 12);
    if (!balls.length) { loseBall(); return; }

    for (const drop of drops) {
      drop.y += drop.vy * dt;
      if (drop.y >= WORLD.paddleY - 8 && drop.y <= WORLD.paddleY + WORLD.paddleH + 8 &&
          Math.abs(drop.x - paddleX) <= paddleW / 2 + 12) {
        drop.caught = true;
        applyPowerup(drop.id);
      }
    }
    drops = drops.filter(d => !d.caught && d.y < WORLD.h + 20);

    for (const laser of lasers) {
      laser.y -= 620 * dt;
      for (const brick of bricks) {
        if (!brick.alive) continue;
        if (laser.x >= brick.x && laser.x <= brick.x + brick.w &&
            laser.y <= brick.y + brick.h && laser.y >= brick.y - 14) {
          laser.spent = true;
          damageBrick(brick);
          break;
        }
      }
      if (phase !== 'playing') return;
    }
    lasers = lasers.filter(l => !l.spent && l.y > -20);

    for (const spark of sparks) {
      spark.t -= dt;
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
      spark.vy += 420 * dt;
    }
    sparks = sparks.filter(s => s.t > 0);
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function draw() {
    ctx.setTransform(canvas.width / WORLD.w, 0, 0,
      canvas.height / WORLD.h, 0, 0);
    const p = palette();
    const grad = ctx.createLinearGradient(0, 0, 0, WORLD.h);
    grad.addColorStop(0, p.bg2); grad.addColorStop(1, p.bg);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, WORLD.w, WORLD.h);
    ctx.strokeStyle = p.grid; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 60; x < WORLD.w; x += 60) { ctx.moveTo(x, 0); ctx.lineTo(x, WORLD.h); }
    for (let y = 60; y < WORLD.h; y += 60) { ctx.moveTo(0, y); ctx.lineTo(WORLD.w, y); }
    ctx.stroke();

    const brickColor = b => b.steel ? p.steel
      : b.hp >= 3 ? p.brick3 : b.hp === 2 ? p.brick2 : p.brick1;
    for (const brick of bricks) {
      if (!brick.alive) continue;
      ctx.save();
      ctx.shadowColor = brickColor(brick);
      ctx.shadowBlur = brick.steel ? 0 : 10;
      ctx.fillStyle = brickColor(brick);
      roundRect(brick.x, brick.y, brick.w, brick.h, 5);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 0.35; ctx.fillStyle = '#ffffff';
      roundRect(brick.x + 3, brick.y + 3, brick.w - 6, 6, 3);
      ctx.fill();
      ctx.globalAlpha = 1;
      if (brick.steel) {
        ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(brick.x + 8, brick.y + 5);
        ctx.lineTo(brick.x + brick.w - 8, brick.y + brick.h - 5);
        ctx.moveTo(brick.x + brick.w - 8, brick.y + 5);
        ctx.lineTo(brick.x + 8, brick.y + brick.h - 5);
        ctx.stroke();
      } else if (brick.maxHp > 1) {
        ctx.fillStyle = 'rgba(0,0,0,.55)';
        ctx.font = '900 13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(String(brick.hp), brick.x + brick.w / 2, brick.y + 17);
      }
      ctx.restore();
    }

    for (const drop of drops) {
      const info = POWERUPS.find(pu => pu.id === drop.id);
      ctx.save();
      ctx.shadowColor = p.accent; ctx.shadowBlur = 16;
      ctx.fillStyle = p.accent;
      ctx.beginPath(); ctx.arc(drop.x, drop.y, 14, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#201400';
      ctx.font = '900 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(info ? info.icon : '?', drop.x, drop.y + 5);
      ctx.restore();
    }

    ctx.strokeStyle = p.accent; ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (const laser of lasers) {
      ctx.beginPath();
      ctx.moveTo(laser.x, laser.y);
      ctx.lineTo(laser.x, laser.y + 16);
      ctx.stroke();
    }

    for (const spark of sparks) {
      ctx.globalAlpha = Math.max(0, spark.t / 0.35);
      ctx.fillStyle = spark.hp >= 3 ? p.brick3 : spark.hp === 2 ? p.brick2 : p.brick1;
      ctx.fillRect(spark.x - 3, spark.y - 3, 6, 6);
    }
    ctx.globalAlpha = 1;

    // Paddle, with laser cannons while the laser is live.
    ctx.save();
    ctx.shadowColor = p.paddle; ctx.shadowBlur = 16;
    ctx.fillStyle = p.paddle;
    roundRect(paddleX - paddleW / 2, WORLD.paddleY, paddleW, WORLD.paddleH, 8);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 0.4; ctx.fillStyle = '#ffffff';
    roundRect(paddleX - paddleW / 2 + 4, WORLD.paddleY + 3, paddleW - 8, 5, 3);
    ctx.fill();
    ctx.globalAlpha = 1;
    if (laserT > 0) {
      ctx.fillStyle = p.accent;
      ctx.fillRect(paddleX - paddleW / 2 + 4, WORLD.paddleY - 10, 8, 12);
      ctx.fillRect(paddleX + paddleW / 2 - 12, WORLD.paddleY - 10, 8, 12);
    }
    ctx.restore();

    for (const ball of balls) {
      ctx.save();
      ctx.shadowColor = p.ball; ctx.shadowBlur = 14;
      ctx.fillStyle = p.ball;
      ctx.beginPath(); ctx.arc(ball.x, ball.y, BALL_R, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    ctx.fillStyle = p.text;
    ctx.textAlign = 'center';
    if (phase === 'ready') {
      ctx.font = '800 30px system-ui, sans-serif';
      ctx.fillText(level().name, WORLD.w / 2, 330);
      ctx.font = '700 18px system-ui, sans-serif';
      ctx.fillText('Move the paddle · tap or Space to launch', WORLD.w / 2, 362);
    } else if (phase === 'paused') {
      ctx.font = '800 32px system-ui, sans-serif';
      ctx.fillText('Paused', WORLD.w / 2, WORLD.h / 2);
      ctx.font = '600 16px system-ui, sans-serif';
      ctx.fillText('Tap, Space, or P to keep playing', WORLD.w / 2, WORLD.h / 2 + 30);
    }
  }

  function renderChrome() {
    const tabs = $('.breaker-levels');
    tabs.innerHTML = '';
    LEVELS.forEach((l, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'level-tab' + (i === levelIndex ? ' active' : '');
      const st = hooks.getStars(l.id);
      b.innerHTML = `<span class="lane-main">${i + 1} · ${l.name}${st ? ' ' + '★'.repeat(st) : ''}</span>`;
      b.title = l.blurb;
      b.onclick = () => { levelIndex = i; hooks.beep('tap'); reset(); };
      tabs.appendChild(b);
      if (i === levelIndex)
        requestAnimationFrame(() =>
          b.scrollIntoView({ block: 'nearest', inline: 'nearest' }));
    });

    const record = displayRecord();
    const best = record?.best || null;
    const last = record?.last || null;
    const left = breakableLeft(bricks);
    const powerText = laserT > 0 ? `⚡ Laser ${Math.ceil(laserT)}s`
      : wideT > 0 ? `↔ Wide ${Math.ceil(wideT)}s`
      : balls.length > 1 ? `✦ ${balls.length} balls` : '';
    $('.coach').innerHTML =
      phase === 'won'
        ? `<b>Wall cleared!</b> ${'★'.repeat(endResult.stars)} · ${score} points` +
          (newBest ? ' — new best!' : best ? ` · best ${best.score}` : '') +
          (levelIndex < LEVELS.length - 1 ? ' Next level is ready.' : ' That was the last wall!')
        : phase === 'lost'
          ? `<b>Out of balls.</b> ${left} brick${left === 1 ? '' : 's'} left · ${score} points. ` +
            `Edge hits angle the ball into stubborn corners.`
          : `<b>${level().name}:</b> ${level().blurb}` +
            (best ? ` Best ${best.score} points.` : ' Clear the wall to set a best.');
    $('.breaker-hud').innerHTML =
      `<span class="hud-chip">Score ${score}</span>` +
      `<span class="hud-chip">${'●'.repeat(Math.max(0, lives))}${'○'.repeat(Math.max(0, 3 - lives))} Lives</span>` +
      `<span class="hud-chip">${left} bricks left</span>` +
      (powerText ? `<span class="hud-chip">${powerText}</span>` : '') +
      (targetBest && phase === 'playing'
        ? `<span class="hud-chip${score > targetBest.score ? ' best-flash' : ''}">` +
          `${score > targetBest.score ? '★ New best!' : `${targetBest.score - score} to best`}</span>`
        : '');
    $('.info-stats').innerHTML =
      `<b>${level().name}</b> · ${isGuest() ? 'Session best' : 'Your best'} ` +
      `${best ? `${best.score} points ${'★'.repeat(best.stars)}` : '—'} · ` +
      `Last ${last ? `${last.score} points${last.won ? ' · cleared' : ''}` : '—'}`;

    const go = root.querySelector('[data-act="go"]');
    go.textContent = phase === 'ready' ? '▶ Launch ball'
      : phase === 'playing' ? (laserT > 0 ? '⚡ Fire laser' : '▶ Playing…')
      : phase === 'paused' ? '▶ Keep playing'
      : phase === 'won' ? '▶ Play again' : '▶ Try again';
    go.disabled = phase === 'playing' && laserT <= 0;
    const pauseBtn = root.querySelector('[data-act="pause"]');
    pauseBtn.hidden = phase !== 'playing' && phase !== 'paused';
    pauseBtn.textContent = phase === 'paused' ? '▶ Resume' : '❚❚ Pause';
    const nextBtn = root.querySelector('[data-act="next"]');
    nextBtn.hidden = !(phase === 'won' && levelIndex < LEVELS.length - 1);

    const overlay = $('.breaker-overlay');
    if (phase === 'won' || phase === 'lost') {
      overlay.hidden = false;
      overlay.innerHTML =
        `<div class="arcade-end-stars">${[0, 1, 2].map(i =>
          `<span class="${i < (endResult?.stars || 0) ? 'earned' : ''}">${i < (endResult?.stars || 0) ? '★' : '☆'}</span>`).join('')}</div>` +
        `<div class="arcade-end-title">${phase === 'won' ? 'Wall cleared!' : 'Out of balls'}</div>` +
        `<div class="arcade-end-sub">${score} points · ${broken} bricks` +
        (newBest && phase === 'won' ? ' · new best!' : '') + `</div>` +
        `<div class="arcade-end-actions">` +
        `<button type="button" class="arcade-again">▶ ${phase === 'won' ? 'Play again' : 'Try again'}</button>` +
        (phase === 'won' && levelIndex < LEVELS.length - 1
          ? `<button type="button" class="arcade-next">▶ Next level</button>` : '') +
        `</div>`;
      overlay.querySelector('.arcade-again').onclick = () => { reset(); launch(); };
      const next = overlay.querySelector('.arcade-next');
      if (next) next.onclick = () => { levelIndex += 1; reset(); };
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
      if (phase === 'ready') {
        const stuck = balls.find(b => b.stuck);
        if (stuck) { stuck.x = paddleX; stuck.y = WORLD.paddleY - BALL_R - 2; }
      }
      draw();
      if (phase === 'playing') {
        // Live HUD without rebuilding chrome every frame.
        const chips = root.querySelectorAll('.breaker-hud .hud-chip');
        if (chips[0]) chips[0].textContent = `Score ${score}`;
        if (chips[2]) chips[2].textContent = `${breakableLeft(bricks)} bricks left`;
        raf = requestAnimationFrame(frame);
      }
    };
    raf = requestAnimationFrame(frame);
  }

  function focusStage() {
    try { canvas.focus({ preventScroll: true }); } catch { canvas.focus(); }
  }
  function pointerToWorldX(e) {
    const rect = canvas.getBoundingClientRect();
    return (e.clientX - rect.left) / rect.width * WORLD.w;
  }
  canvas.addEventListener('pointermove', e => {
    paddleTargetX = pointerToWorldX(e);
    if (phase === 'ready') {
      paddleX = Math.max(paddleW / 2,
        Math.min(WORLD.w - paddleW / 2, paddleTargetX));
      const stuck = balls.find(b => b.stuck);
      if (stuck) stuck.x = paddleX;
      draw();
    }
  });
  canvas.addEventListener('pointerdown', e => {
    e.preventDefault();
    focusStage();
    paddleTargetX = pointerToWorldX(e);
    paddleX = Math.max(paddleW / 2,
      Math.min(WORLD.w - paddleW / 2, paddleTargetX));
    try { canvas.setPointerCapture(e.pointerId); } catch { /* mouse */ }
    primaryAction();
    draw();
  });
  root.querySelector('[data-act="go"]').onclick = () => { focusStage(); primaryAction(); };
  root.querySelector('[data-act="pause"]').onclick = () => {
    if (phase === 'paused') resume(); else pause();
  };
  root.querySelector('[data-act="restart"]').onclick = () => {
    hooks.beep('tap'); reset(); focusStage();
  };
  root.querySelector('[data-act="next"]').onclick = () => {
    if (levelIndex < LEVELS.length - 1) { levelIndex += 1; reset(); focusStage(); }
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
    if (['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'].includes(e.code)) {
      e.preventDefault();
      keys.add(e.code);
      if (phase === 'ready') {
        // Nudge the stuck ball with the paddle before launch.
        paddleX = Math.max(paddleW / 2, Math.min(WORLD.w - paddleW / 2,
          paddleX + (e.code === 'ArrowRight' || e.code === 'KeyD' ? 26 : -26)));
        const stuck = balls.find(b => b.stuck);
        if (stuck) stuck.x = paddleX;
        draw();
      }
    } else if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
      e.preventDefault();
      if (!e.repeat) primaryAction();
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
