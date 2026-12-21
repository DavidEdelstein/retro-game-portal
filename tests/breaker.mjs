// Brick Breaker logic checks: level patterns, deterministic power-up
// drops, paddle bounce geometry, star/best ordering, canvas sizing.
import assert from 'node:assert/strict';
import {
  WORLD, BRICK, LEVELS, POWERUPS, brickRect, createBricks,
  breakableLeft, brickPoints, powerupForBrick, paddleBounce,
  starCount, isBetter, canvasBackingSize, circleHitsRect,
} from '../games/breaker.js';

let checks = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); checks++; };

// Six levels, valid patterns, every level clearable in principle
// (breakable bricks exist, steel never required).
ok(LEVELS.length === 6, 'six levels');
const ids = new Set();
for (const [i, level] of LEVELS.entries()) {
  ok(!ids.has(level.id), `unique id ${level.id}`); ids.add(level.id);
  ok(level.speed >= 300 && level.speed <= 480, `${level.id} sane speed`);
  for (const row of level.rows) {
    ok(row.length === BRICK.cols, `${level.id} row width`);
    ok(/^[.123X]+$/.test(row), `${level.id} row alphabet`);
  }
  const bricks = createBricks(i);
  ok(breakableLeft(bricks) > 0, `${level.id} has breakable bricks`);
  for (const b of bricks) {
    ok(b.x >= 0 && b.x + b.w <= WORLD.w, `${level.id} brick in world x`);
    ok(b.y >= 0 && b.y + b.h < WORLD.paddleY - 80,
      `${level.id} bricks leave play room`);
    if (b.steel) ok(b.powerup === null, 'steel drops nothing');
    else ok(b.hp === b.maxHp && b.hp >= 1 && b.hp <= 3, 'hp sane');
  }
  // Deterministic: rebuilding yields the identical wall + drops.
  assert.deepEqual(createBricks(i), bricks); checks++;
}
// Difficulty rises: later levels faster and tougher.
ok(LEVELS[5].speed > LEVELS[0].speed, 'speed rises');
const toughness = i => createBricks(i)
  .reduce((sum, b) => sum + (b.steel ? 0 : b.maxHp), 0);
ok(toughness(5) > toughness(0), 'walls get tougher');

// Brick geometry: grid fits the world with margins both sides.
const first = brickRect(0, 0), last = brickRect(BRICK.cols - 1, 0);
ok(first.x > 0 && last.x + last.w < WORLD.w, 'grid inside world');
ok(Math.abs(first.x - (WORLD.w - (last.x + last.w))) < 1, 'grid centered');

// Power-up drops: deterministic, all three kinds appear across levels.
const kinds = new Set();
LEVELS.forEach((_, i) => {
  for (const b of createBricks(i)) if (b.powerup) kinds.add(b.powerup);
});
assert.deepEqual([...kinds].sort(), POWERUPS.map(p => p.id).sort()); checks++;
ok(powerupForBrick(0, 0) === null, 'most bricks drop nothing');
ok(powerupForBrick(0, 3) !== null, 'every seventh-ish brick drops');
for (let i = 0; i < 70; i++) {
  const drop = powerupForBrick(2, i);
  ok(drop === null || POWERUPS.some(p => p.id === drop), 'drop is a known kind');
}

// Paddle bounce: center straight up, edges angle out, speed preserved,
// offset clamped beyond the edge.
const center = paddleBounce(0, 400);
ok(Math.abs(center.vx) < 1e-9 && Math.abs(center.vy + 400) < 1e-9,
  'center bounce straight up at full speed');
for (const offset of [-1, -0.5, 0.25, 1, 2, -3]) {
  const b = paddleBounce(offset, 400);
  ok(Math.abs(Math.hypot(b.vx, b.vy) - 400) < 1e-6, 'speed preserved');
  ok(b.vy < 0, 'always bounces up');
  ok(Math.sign(b.vx) === Math.sign(offset) || offset === 0,
    'angle follows landing side');
}
ok(Math.abs(paddleBounce(1, 400).vx) > Math.abs(paddleBounce(0.5, 400).vx),
  'edge angles wider than middle');
ok(Math.abs(paddleBounce(5, 400).vx - paddleBounce(1, 400).vx) < 1e-9,
  'offset clamps at the edge');
// Even the widest angle keeps a healthy vertical component (no
// near-horizontal endless loops).
ok(Math.abs(paddleBounce(1, 400).vy) > 400 * 0.4, 'vertical component healthy');

// Points + stars + best ordering.
ok(brickPoints(1) === 50 && brickPoints(3) === 150, 'tougher bricks pay more');
ok(starCount({ won: false, livesLost: 0 }) === 0, 'loss earns no stars');
ok(starCount({ won: true, livesLost: 2 }) === 1, 'clear = 1 star');
ok(starCount({ won: true, livesLost: 1 }) === 2, 'one ball lost = 2 stars');
ok(starCount({ won: true, livesLost: 0 }) === 3, 'flawless = 3 stars');
ok(isBetter({ stars: 2, score: 100, lives: 1 },
            { stars: 1, score: 9999, lives: 3 }), 'stars outrank score');
ok(isBetter({ stars: 2, score: 200, lives: 1 },
            { stars: 2, score: 100, lives: 3 }), 'score breaks star ties');
ok(isBetter({ stars: 2, score: 200, lives: 3 },
            { stars: 2, score: 200, lives: 1 }), 'lives break score ties');
ok(!isBetter({ stars: 1, score: 1, lives: 0 }, null) === false,
  'any result beats no best');

// Canvas backing store: DPR-scaled, capped, never zero.
assert.deepEqual(canvasBackingSize(720, 540, 2),
  { width: 1440, height: 1080, scale: 2 }); checks++;
ok(canvasBackingSize(720, 540, 10).scale === 3, 'DPR capped at 3');
ok(canvasBackingSize(0, 0, 1).width === 1, 'never zero-size');

// Collision helper.
ok(circleHitsRect(50, 50, 10, { x: 55, y: 40, w: 30, h: 30 }), 'overlap hits');
ok(!circleHitsRect(0, 0, 5, { x: 55, y: 40, w: 30, h: 30 }), 'far misses');

console.log(`All Brick Breaker checks passed (${checks}).`);
