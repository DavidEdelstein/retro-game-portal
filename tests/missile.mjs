// Missile Defense logic checks: wave shape/fairness caps, explosion
// bloom curve, base choice, star/best ordering, canvas sizing.
import assert from 'node:assert/strict';
import {
  WORLD, CITY_XS, BASE_XS, LANES, waveConfig, starCount, isBetter,
  explosionRadiusAt, EXPLOSION_LIFE, createTargets, chooseBase,
  canvasBackingSize,
} from '../games/missile.js';

let checks = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); checks++; };

// Three lanes, cozy genuinely gentler than hard on every dial.
ok(LANES.length === 3, 'three lanes');
const [cozy, normal, hard] = LANES;
ok(cozy.speed < normal.speed && normal.speed < hard.speed, 'speed by lane');
ok(cozy.radius > normal.radius && normal.radius > hard.radius,
  'bloom shrinks by lane');
ok(cozy.cooldown < normal.cooldown && normal.cooldown < hard.cooldown,
  'cooldown by lane');
ok(cozy.missiles < normal.missiles && normal.missiles < hard.missiles,
  'missile count by lane');
ok(cozy.splitFrom > hard.splitFrom, 'splits arrive later when cozy');

// Waves grow but stay interceptable: speed and spawn spacing capped,
// ammo always covers a reasonable share of the wave across 3 bases.
for (const lane of LANES) {
  let prev = null;
  for (let wave = 1; wave <= 12; wave++) {
    const config = waveConfig(lane, wave);
    ok(config.missiles > 0, `${lane.id} wave ${wave} has missiles`);
    ok(config.speed <= lane.speed * 2.1 + 1e-9,
      `${lane.id} wave ${wave} speed capped`);
    ok(config.spawnEvery >= 0.55, `${lane.id} wave ${wave} spacing floor`);
    ok(config.splitChance >= 0 && config.splitChance <= 0.3,
      `${lane.id} wave ${wave} split chance sane`);
    ok(config.ammoPerBase * 3 >= config.missiles,
      `${lane.id} wave ${wave} ammo can cover the wave`);
    if (prev) {
      ok(config.missiles > prev.missiles, 'waves grow');
      ok(config.speed >= prev.speed, 'waves never slow down');
      ok(config.spawnEvery <= prev.spawnEvery, 'waves never spread out');
    }
    prev = config;
  }
  // Fairness: bloom diameter vs missile speed buys real reaction time
  // even at the speed cap, and cooldown never starves the player.
  const reaction = (lane.radius * 2) / (lane.speed * 2.1);
  ok(reaction > 0.45, `${lane.id} bloom buys reaction time`);
  ok(lane.cooldown < waveConfig(lane, 12).spawnEvery,
    `${lane.id} can fire faster than late waves spawn`);
}
ok(waveConfig(normal, 1).splitChance === 0, 'no splits in wave 1');
ok(waveConfig(normal, 4).splitChance > 0, 'normal splits from wave 4');
ok(waveConfig(cozy, 12).splitChance === 0, 'cozy never splits');

// Explosion bloom: grows, holds at max, shrinks to zero, then done.
const R = 58;
ok(explosionRadiusAt(-1, R) === 0, 'no bloom before burst');
ok(explosionRadiusAt(0, R) === 0, 'bloom starts at zero');
ok(explosionRadiusAt(0.14, R) > R * 0.4 && explosionRadiusAt(0.14, R) < R,
  'bloom growing');
ok(explosionRadiusAt(0.4, R) === R, 'bloom holds at max');
ok(explosionRadiusAt(1.0, R) > 0 && explosionRadiusAt(1.0, R) < R,
  'bloom shrinking');
ok(explosionRadiusAt(EXPLOSION_LIFE + 0.1, R) === 0, 'bloom ends');
let peak = 0;
for (let age = 0; age <= EXPLOSION_LIFE; age += 0.02)
  peak = Math.max(peak, explosionRadiusAt(age, R));
ok(Math.abs(peak - R) < 1e-9, 'bloom peak equals lane radius');

// Targets: five cities, three bases, all inside the world, bases
// flank and center so every sky point has a nearby launcher.
const targets = createTargets();
ok(targets.cities.length === 5 && targets.bases.length === 3,
  'five cities, three bases');
for (const x of [...CITY_XS, ...BASE_XS])
  ok(x > 0 && x < WORLD.w, 'target inside world');
ok(BASE_XS[0] < CITY_XS[0] && BASE_XS[2] > CITY_XS[4],
  'bases guard the flanks');
for (let x = 0; x <= WORLD.w; x += 30) {
  const nearest = Math.min(...BASE_XS.map(b => Math.abs(b - x)));
  ok(nearest <= WORLD.w / 3, 'no sky point is far from a base');
}

// Base choice: nearest with ammo; dead/empty bases skipped; none = null.
const bases = createTargets().bases;
bases.forEach(b => { b.ammo = 5; });
ok(chooseBase(bases, 100).x === BASE_XS[0], 'left sky, left base');
ok(chooseBase(bases, 620).x === BASE_XS[2], 'right sky, right base');
ok(chooseBase(bases, 360).x === BASE_XS[1], 'center sky, center base');
bases[1].alive = false;
ok(chooseBase(bases, 360).x !== BASE_XS[1], 'dead base skipped');
bases[0].ammo = 0;
ok(chooseBase(bases, 60).x === BASE_XS[2], 'empty base skipped');
bases[2].alive = false;
ok(chooseBase(bases, 360) === null, 'no base, no launch');

// Stars: wave thresholds, third star needs cities standing.
ok(starCount({ waveSurvived: 2, cities: 5 }) === 0, 'wave 2, no stars yet');
ok(starCount({ waveSurvived: 3, cities: 1 }) === 1, 'wave 3 = 1 star');
ok(starCount({ waveSurvived: 5, cities: 1 }) === 2, 'wave 5 = 2 stars');
ok(starCount({ waveSurvived: 7, cities: 2 }) === 2,
  'wave 7 with 2 cities stays 2 stars');
ok(starCount({ waveSurvived: 7, cities: 3 }) === 3,
  'wave 7 with 3 cities = 3 stars');
ok(starCount(null) === 0, 'no result, no stars');

// Best ordering: stars, then waves, then score, then cities.
ok(isBetter({ stars: 2, waveSurvived: 5, score: 1, cities: 1 },
            { stars: 1, waveSurvived: 9, score: 9999, cities: 5 }),
  'stars outrank everything');
ok(isBetter({ stars: 1, waveSurvived: 4, score: 1, cities: 1 },
            { stars: 1, waveSurvived: 3, score: 9999, cities: 5 }),
  'waves break star ties');
ok(isBetter({ stars: 1, waveSurvived: 4, score: 200, cities: 1 },
            { stars: 1, waveSurvived: 4, score: 100, cities: 5 }),
  'score breaks wave ties');
ok(isBetter({ stars: 1, waveSurvived: 4, score: 200, cities: 4 },
            { stars: 1, waveSurvived: 4, score: 200, cities: 2 }),
  'cities break score ties');
ok(isBetter({ stars: 0, waveSurvived: 0, score: 0, cities: 0 }, null),
  'any result beats no best');

// Canvas backing store: DPR-scaled, capped, never zero.
assert.deepEqual(canvasBackingSize(720, 540, 2),
  { width: 1440, height: 1080, scale: 2 }); checks++;
ok(canvasBackingSize(720, 540, 10).scale === 3, 'DPR capped at 3');
ok(canvasBackingSize(0, 0, 1).width === 1, 'never zero-size');

console.log(`All Missile Defense checks passed (${checks}).`);
