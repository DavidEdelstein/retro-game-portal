// Runner fairness checks: the Dec 16 POC lessons as assertions.
// Difficulty from speed/timing, never impossible spawns.
import {
  MECHANICS, LANES, WORLD, PLAYER_R, HITBOX_R, PHYS,
  jumpApex, jumpAirtime, flipTransit, holdCrossTime,
  crossTime, fairnessWindow, speedFactor, laneStartSpeed, laneMaxSpeed,
  DENSITY_STEP_METERS, densityExtra, spawnWindow, densityFloorMeters,
  minSpawnGap, nextSpawnGap, maxPillarHeight, starCount, bestProgress,
  boardKey, circleHitsRect, canvasBackingSize,
  BG, SKYLINE_BUILDINGS, parallaxOffset, skylineRects, gridLineXs,
} from '../games/runner.js';

let failures = 0;
const check = (name, ok) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}`);
  if (!ok) failures++;
};

// Shape: 3 mechanics x 3 lanes, caps ordered, stars ordered.
check('mechanics are Flip/Jump/Hold',
  MECHANICS.map(m => m.id).join() === 'flip,jump,hold');
check('lanes are Chill/Normal/Turbo',
  LANES.map(l => l.id).join() === 'chill,normal,turbo');
check('speed caps ordered and ramp reaches cap from start',
  LANES.every(l => l.startSpeed < l.maxSpeed && l.ramp > 0) &&
  LANES[0].maxSpeed < LANES[1].maxSpeed &&
  LANES[1].maxSpeed < LANES[2].maxSpeed);
check('Chill is genuinely gentle (cap under Normal start + 40)',
  LANES[0].maxSpeed <= LANES[1].startSpeed + 40 &&
  LANES[0].startSpeed <= 220);
check('star thresholds ordered per lane, harder lanes ask more',
  LANES.every(l => l.stars[0] < l.stars[1] && l.stars[1] < l.stars[2]) &&
  LANES[0].stars[2] < LANES[1].stars[2] &&
  LANES[1].stars[2] < LANES[2].stars[2]);
check('starCount honors thresholds exactly',
  LANES.every(l =>
    starCount(l.stars[0] - 1, l) === 0 &&
    starCount(l.stars[0], l) === 1 &&
    starCount(l.stars[1], l) === 2 &&
    starCount(l.stars[2], l) === 3 &&
    starCount(l.stars[2] + 500, l) === 3));
check('board keys are mechanic:lane for all 9 boards',
  new Set(MECHANICS.flatMap(m => LANES.map(l => boardKey(m.id, l.id)))).size === 9);

// Jump fairness: every pillar is clearable with margin under the apex.
const apex = jumpApex();
check(`jump apex ${apex.toFixed(0)}px, airtime ${jumpAirtime().toFixed(2)}s`,
  apex > 180 && jumpAirtime() > 0.7 && jumpAirtime() < 0.95);
check('max pillar height under 75% of jump apex in every lane',
  LANES.every(l => maxPillarHeight(l) < apex * 0.75));
check('Chill pillars under half the apex',
  maxPillarHeight(LANES[0]) < apex * 0.5);

// Spawn fairness: the gap is a time window (react + cross) that
// condenses with distance to a floor, never below it. At full density
// and capped top speed the pixel gap still buys the whole window.
for (const lane of LANES) {
  for (const m of MECHANICS) {
    const window = fairnessWindow(lane, m.id);
    const seconds = minSpawnGap(lane, m.id) / laneMaxSpeed(lane, m.id);
    check(`${lane.id}/${m.id}: floor gap ${minSpawnGap(lane, m.id)}px = ` +
      `${seconds.toFixed(2)}s at top speed (react ${lane.react}s + cross ${crossTime(lane, m.id).toFixed(2)}s)`,
      seconds >= window);
  }
}
check('spawn window never below fairness floor at any distance (2000 samples)',
  LANES.every(l => MECHANICS.every(m => {
    for (let i = 0; i < 2000; i++) {
      const meters = Math.random() * 4000;
      const speed = laneStartSpeed(l, m.id) +
        Math.random() * (laneMaxSpeed(l, m.id) - laneStartSpeed(l, m.id));
      const gap = nextSpawnGap(l, m.id, { meters, speed });
      // Gap in seconds at arrival speed must cover react + cross.
      if (gap / laneMaxSpeed(l, m.id) < fairnessWindow(l, m.id) &&
          gap < speed * fairnessWindow(l, m.id) + 46) return false;
      if (spawnWindow(l, m.id, meters) < fairnessWindow(l, m.id)) return false;
    }
    return true;
  })));
check('density condenses monotonically every 150m down to the floor',
  DENSITY_STEP_METERS === 150 &&
  LANES.every(l => MECHANICS.every(m => {
    let prev = Infinity;
    for (let meters = 0; meters <= 3000; meters += 50) {
      const w = spawnWindow(l, m.id, meters);
      if (w > prev + 1e-9) return false;
      prev = w;
    }
    return Math.abs(spawnWindow(l, m.id, densityFloorMeters(l)) -
      fairnessWindow(l, m.id)) < 1e-9 &&
      densityExtra(l, densityFloorMeters(l)) === 0 &&
      densityExtra(l, 0) === l.gapExtra;
  })));
check('density floor reached at 900/600/450m by lane',
  densityFloorMeters(LANES[0]) === 900 &&
  densityFloorMeters(LANES[1]) === 600 &&
  densityFloorMeters(LANES[2]) === 450);
check('gap at fixed speed shrinks with distance (condensing course)',
  LANES.every(l => MECHANICS.every(m => {
    const speed = laneMaxSpeed(l, m.id);
    const early = nextSpawnGap(l, m.id, { meters: 0, speed, rng: () => 0.5 });
    const late = nextSpawnGap(l, m.id, { meters: 5000, speed, rng: () => 0.5 });
    return late < early &&
      late >= minSpawnGap(l, m.id) &&
      late <= minSpawnGap(l, m.id) + 18;
  })));
check('Turbo starts denser in time than the old fixed gaps (~2.35s)',
  (() => {
    const gap = nextSpawnGap(LANES[2], 'jump',
      { meters: 0, speed: laneStartSpeed(LANES[2], 'jump'), rng: () => 0.5 });
    return gap / laneStartSpeed(LANES[2], 'jump') < 1.9;
  })());
check('Chill gaps wider in time than Turbo gaps',
  fairnessWindow(LANES[0], 'flip') > fairnessWindow(LANES[2], 'flip'));

// Hold fairness: gap fits the bot with room, narrower as lanes harden,
// and the vertical crossing fits inside the spawn window (checked above).
check('hold gaps fit bot diameter + margin, shrink by lane',
  LANES.every(l => l.holdGap > PLAYER_R * 2 + 90) &&
  LANES[0].holdGap > LANES[1].holdGap &&
  LANES[1].holdGap > LANES[2].holdGap);
check('hold cross time fits inside react+cross window',
  LANES.every(l => holdCrossTime(l) < 0.75));
check('hold eased: sink slower than rise, both far under old 430px/s, damped accel',
  PHYS.holdSinkMax === 240 && PHYS.holdRiseMax === 300 &&
  PHYS.holdSinkMax < PHYS.holdRiseMax &&
  PHYS.holdSinkAccel < PHYS.holdRiseAccel &&
  PHYS.holdRiseAccel < 2700 && PHYS.holdBrakeAccel > PHYS.holdRiseAccel);
check('hold gates widened to 224/196/172 and lanes run slower',
  LANES.map(l => l.holdGap).join() === '224,196,172' &&
  speedFactor('hold') === 0.84 && speedFactor('flip') === 1 &&
  laneMaxSpeed(LANES[2], 'hold') < LANES[2].maxSpeed);

// Forgiving collision: hitbox shrunk inside sprite; grazing the sprite
// edge does not crash, center overlap does.
check('hitbox is shrunk inside the sprite', HITBOX_R <= PLAYER_R * 0.65);
const rect = { x: 200, y: 200, w: 40, h: 100 };
check('graze at sprite edge misses, hitbox overlap hits',
  !circleHitsRect(200 - PLAYER_R + 2, 250, HITBOX_R, rect) &&
  circleHitsRect(200 - HITBOX_R + 2, 250, HITBOX_R, rect) &&
  !circleHitsRect(120, 250, HITBOX_R, rect));

// Flip transit: snappy, near-immediate (David Dec 21: no slow ascent).
check(`flip transit ${flipTransit().toFixed(2)}s is snappy (0.30-0.35s)`,
  flipTransit() >= 0.30 && flipTransit() <= 0.35 &&
  PHYS.flipGravity >= 4000 && PHYS.flipKick > 0);
// Beat-your-best progress math.
check('bestProgress: no best, chasing, at best, passed',
  bestProgress(50, 0).hasBest === false &&
  bestProgress(80, 100).remaining === 20 &&
  bestProgress(100, 100).remaining === 0 &&
  bestProgress(100, 100).passed === false &&
  bestProgress(101, 100).passed === true);
check('canvas backing store matches display size x DPR, capped at 3',
  canvasBackingSize(720, 360, 1).width === 720 &&
  canvasBackingSize(1440, 720, 2).width === 2880 &&
  canvasBackingSize(1440, 720, 2).height === 1440 &&
  canvasBackingSize(800, 400, 4).scale === 3 &&
  canvasBackingSize(800, 400, 4).width === 2400 &&
  canvasBackingSize(0, 0, 2).width === 1);
check('world surfaces leave a real course between them',
  WORLD.floor - WORLD.ceil > 240 && WORLD.playerX > 80);

// Background continuity: fixed shapes, translation only, seamless wrap.
// Regression for the strobing bars (heights derived from moving screen x).
check('skyline shapes are fixed constants inside one tile',
  SKYLINE_BUILDINGS.every(b => b.x >= 0 && b.x + b.w <= BG.skylineTile && b.h > 0));
check('parallax offset is periodic: one tile of scroll = identical frame',
  [0, 137, 999, 4321].every(sc =>
    Math.abs(parallaxOffset(sc + BG.skylineTile / BG.skylineFactor,
      BG.skylineFactor, BG.skylineTile) -
      parallaxOffset(sc, BG.skylineFactor, BG.skylineTile)) < 1e-9));
check('skyline rects identical after one tile period (no wrap pop)',
  JSON.stringify(skylineRects(500).map(r => [r.x.toFixed(6), r.y, r.w, r.h])) ===
  JSON.stringify(skylineRects(500 + BG.skylineTile / BG.skylineFactor)
    .map(r => [r.x.toFixed(6), r.y, r.w, r.h])));
check('skyline only translates: heights unchanged as scroll advances',
  [0, 40, 400, 4000].every(sc =>
    skylineRects(sc).every((r, i) => r.h === skylineRects(0)[i].h &&
      r.w === skylineRects(0)[i].w && r.y === skylineRects(0)[i].y)));
check('small scroll step moves skyline by at most factor*step (no jumps)',
  (() => {
    const a = skylineRects(1000), b = skylineRects(1000 + 8);
    return a.every((r, i) => Math.abs((b[i].x - r.x) + 8 * BG.skylineFactor) < 1e-9);
  })());
check('grid lines periodic and evenly spaced',
  gridLineXs(300).every((x, i, xs) => i === 0 || Math.abs(x - xs[i - 1] - BG.gridSpacing) < 1e-9) &&
  JSON.stringify(gridLineXs(300).map(x => x.toFixed(6))) ===
  JSON.stringify(gridLineXs(300 + BG.gridSpacing / BG.gridFactor).map(x => x.toFixed(6))));
check('reduced motion freezes parallax; alpha caps stay low',
  parallaxOffset(5000, BG.skylineFactor, BG.skylineTile, true) === 0 &&
  JSON.stringify(skylineRects(5000, true)) === JSON.stringify(skylineRects(0, true)) &&
  BG.skylineAlpha <= 0.7 && BG.gridAlpha <= 0.25 &&
  BG.skylineFactor < BG.gridFactor && BG.gridFactor < 0.5);

if (failures) { console.error(`${failures} runner check(s) failed`); process.exit(1); }
console.log('All Runner checks passed.');
