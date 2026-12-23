// Tiny Kingdom checks: economy invariants, absolute win/lose paths,
// event choices, and greedy-play simulations proving every scenario
// is winnable on every difficulty with sensible play.
import {
  MAP, WIDTH, HEIGHT, SCENARIOS, DIFFICULTIES, BUILDINGS,
  createState, applyAction, capacity, foodCap, buildingCount,
  idleWorkers, assignedWorkers, consumption, projectedGather,
  goalProgress, starCount, isBetterKingdom, terrainAt, tileCapacity,
  boardKey, TUTORIAL_STEPS, RESOURCES,
} from '../games/kingdom.js';

let checks = 0;
function ok(cond, label) {
  checks++;
  if (!cond) throw new Error('FAIL: ' + label);
}

// Map shape
ok(MAP.length === HEIGHT && MAP.every(r => r.length === WIDTH),
  'island is 7x7');
ok(MAP[3][3] === 'V', 'village at center');
for (const job of ['food', 'wood', 'stone'])
  ok(tileCapacity(job) >= 8, `${job} tiles hold a workforce`);

// Initial state + assignment/AP rules
{
  let s = createState('first-village', 'normal');
  ok(s.population === 4 && s.ap === 3 && s.turn === 1, 'start state');
  ok(s.maxTurns === 20, 'normal clock');
  s = applyAction(s, { type: 'assign', job: 'food', delta: 1 });
  s = applyAction(s, { type: 'assign', job: 'wood', delta: 1 });
  s = applyAction(s, { type: 'assign', job: 'stone', delta: 1 });
  ok(s.ap === 0 && assignedWorkers(s) === 3, 'assigning costs AP');
  const blocked = applyAction(s, { type: 'assign', job: 'food', delta: 1 });
  ok(blocked.ap === 0 && assignedWorkers(blocked) === 3,
    'no AP, no assignment');
  const recalled = applyAction(s, { type: 'assign', job: 'stone', delta: -1 });
  ok(recalled.ap === 0 && idleWorkers(recalled) === 2,
    'recalling a worker is free');
  const before = JSON.stringify(s);
  applyAction(s, { type: 'end-turn' });
  ok(JSON.stringify(s) === before, 'applyAction never mutates input');
}

// Gather / eat / grow arithmetic
{
  let s = createState('first-village', 'normal');
  s = { ...s, assignments: { food: 2, wood: 1, stone: 1 },
        resources: { food: 10, wood: 0, stone: 0 } };
  const gather = projectedGather(s);
  ok(gather.food === 4 && gather.wood === 2 && gather.stone === 2,
    'base yields');
  ok(consumption(s) === 3, 'normal consumption ceil(4*0.6)');
  const after = applyAction(s, { type: 'end-turn' });
  ok(after.resources.food === 10 + 4 - 3, 'food gathered minus eaten');
  ok(after.turn === 2 && after.ap === 3, 'turn advances, AP refills');
  // Growth: 12+ food and room -> +1 person, -7 food.
  let g = createState('first-village', 'normal');
  g = { ...g, assignments: { food: 4, wood: 0, stone: 0 },
        resources: { food: 12, wood: 0, stone: 0 } };
  const grown = applyAction(g, { type: 'end-turn' });
  ok(grown.population === 5, 'fed village grows');
  ok(grown.resources.food === 12 + 8 - 3 - 7, 'growth eats stores');
  // Full houses block growth.
  let full = { ...g, population: capacity(g) };
  const notGrown = applyAction(full, { type: 'end-turn' });
  ok(notGrown.population === capacity(g), 'no room, no growth');
}

// Buildings: cost, placement, effects
{
  let s = createState('first-village', 'normal');
  s = { ...s, resources: { food: 20, wood: 30, stone: 20 } };
  const badTile = applyAction(s, { type: 'build', building: 'house', x: 0, y: 0 });
  ok(badTile.buildings.length === 0, 'cannot build on water');
  s = applyAction(s, { type: 'build', building: 'house', x: 3, y: 0 });
  ok(s.buildings.length === 1 && s.resources.wood === 22 &&
     s.resources.stone === 17 && s.ap === 2, 'house costs and AP');
  ok(capacity(s) === 9, 'house adds capacity');
  const dup = applyAction(s, { type: 'build', building: 'market', x: 3, y: 0 });
  ok(dup.buildings.length === 1, 'one building per tile');
  s = applyAction(s, { type: 'build', building: 'workshop', x: 4, y: 0 });
  s = { ...s, assignments: { food: 1, wood: 0, stone: 0 } };
  ok(projectedGather(s).food === 3, 'workshop +1 yield');
  s = applyAction(s, { type: 'build', building: 'granary', x: 2, y: 1 });
  ok(foodCap(s) === 65, 'granary raises food cap');
  const broke = applyAction(
    { ...createState('first-village', 'normal'), ap: 3 },
    { type: 'build', building: 'wonder', x: 3, y: 0 });
  ok(broke.buildings.length === 0, 'cannot build what you cannot afford');
}

// Market trade
{
  let s = createState('winter-stores', 'normal');
  s = { ...s, resources: { food: 10, wood: 30, stone: 20 } };
  const noMarket = applyAction(s, { type: 'trade', give: 'wood', get: 'food' });
  ok(noMarket.resources.food === 10, 'no market, no trade');
  s = applyAction(s, { type: 'build', building: 'market', x: 3, y: 0 });
  const traded = applyAction(s, { type: 'trade', give: 'wood', get: 'food' });
  ok(traded.resources.wood === 30 - 7 - 3 &&
     traded.resources.food === 15, 'trade 3 wood for 5 food');
}

// Absolute losses: starvation and clock
{
  let s = createState('first-village', 'normal');
  s = { ...s, resources: { food: 1, wood: 0, stone: 0 } };
  const starved = applyAction(s, { type: 'end-turn' });
  ok(starved.status === 'lost' && starved.loseReason === 'starved',
    'empty stores starve the village');
  let c = createState('first-village', 'normal');
  c = { ...c, turn: c.maxTurns,
        assignments: { food: 4, wood: 0, stone: 0 },
        resources: { food: 30, wood: 0, stone: 0 } };
  const clocked = applyAction(c, { type: 'end-turn' });
  ok(clocked.status === 'lost' && clocked.loseReason === 'clock',
    'clock runs out');
  ok(starCount(starved) === 0 && starCount(clocked) === 0,
    'losses earn no stars');
}

// Absolute wins per scenario
{
  let s = createState('first-village', 'normal');
  s = { ...s, population: 11,
        buildings: [{ type: 'house', x: 3, y: 0 },
                    { type: 'house', x: 4, y: 0 }],
        assignments: { food: 6, wood: 0, stone: 0 },
        resources: { food: 20, wood: 0, stone: 0 } };
  const won = applyAction(s, { type: 'end-turn' });
  ok(won.status === 'won' && won.population === 12,
    'population goal wins');
  let w = createState('winter-stores', 'normal');
  w = { ...w, population: 6, buildings: [{ type: 'granary', x: 3, y: 0 }],
        assignments: { food: 4, wood: 0, stone: 0 },
        resources: { food: 44, wood: 0, stone: 0 } };
  ok(applyAction(w, { type: 'end-turn' }).status === 'won',
    'food goal wins');
  let v = createState('the-wonder', 'normal');
  v = { ...v, resources: { food: 20, wood: 30, stone: 30 } };
  const wonder = applyAction(v, { type: 'build', building: 'wonder', x: 3, y: 0 });
  ok(wonder.status === 'won', 'wonder wins on build');
  ok(goalProgress(wonder).value === 1, 'wonder progress');
}

// Events: dealt on turn 4, block play, one-tap choice applies
{
  let s = createState('first-village', 'normal');
  s = { ...s, turn: 3, assignments: { food: 4, wood: 0, stone: 0 },
        resources: { food: 20, wood: 0, stone: 0 } };
  s = applyAction(s, { type: 'end-turn' });
  ok(s.turn === 4 && s.pendingEvent, 'event dealt on turn 4');
  const blocked = applyAction(s, { type: 'assign', job: 'wood', delta: 1 });
  ok(blocked.assignments.wood === 0, 'event blocks other actions');
  const foodBefore = s.resources.food;
  const choice = s.pendingEvent.choices[0];
  const after = applyAction(s, { type: 'event-choice', index: 0 });
  ok(!after.pendingEvent, 'choice resolves event');
  ok(after.resources.food ===
     Math.max(0, Math.min(foodCap(after),
       foodBefore + (choice.effect.food || 0))),
    'event effect applied');
  // Deterministic: same setup deals the same card.
  let s2 = createState('first-village', 'normal');
  s2 = { ...s2, turn: 3, assignments: { food: 4, wood: 0, stone: 0 },
         resources: { food: 20, wood: 0, stone: 0 } };
  s2 = applyAction(s2, { type: 'end-turn' });
  ok(s2.pendingEvent.id === s.pendingEvent.id, 'events are deterministic');
}

// Stars + beat-your-best ordering
{
  const base = { ...createState('first-village', 'normal'),
                 status: 'won', population: 12 };
  ok(starCount({ ...base, turn: 20,
       resources: { food: 0, wood: 0, stone: 0 }, buildings: [] }) === 1,
    'late win one star');
  ok(starCount({ ...base, turn: 15,
       resources: { food: 0, wood: 0, stone: 0 }, buildings: [] }) === 2,
    'par win two stars');
  ok(starCount({ ...base, turn: 10,
       resources: { food: 30, wood: 20, stone: 20 },
       buildings: [{ type: 'house', x: 3, y: 0 }] }) === 3,
    'early rich win three stars');
  ok(isBetterKingdom({ turns: 10, surplus: 5 },
                     { turns: 12, surplus: 99 }), 'fewer turns wins');
  ok(isBetterKingdom({ turns: 10, surplus: 50 },
                     { turns: 10, surplus: 5 }), 'tie: surplus wins');
  ok(boardKey('first-village', 'hard') === 'first-village:hard',
    'board key');
}

// Greedy sensible play wins every scenario on every difficulty,
// with economy invariants holding at every step.
function afford(s, t) {
  return Object.entries(BUILDINGS[t].cost)
    .every(([r, c]) => s.resources[r] >= c);
}
function spot(s) {
  for (let y = 0; y < HEIGHT; y++)
    for (let x = 0; x < WIDTH; x++)
      if (terrainAt(x, y) === 'P' &&
          !s.buildings.some(b => b.x === x && b.y === y)) return { x, y };
  return null;
}
function desired(s, sc) {
  const p = s.population;
  if (sc === 'winter-stores')
    return { food: Math.ceil(p * .8), wood: Math.ceil(p * .1),
             stone: Math.ceil(p * .1) };
  if (sc === 'the-wonder')
    return { food: Math.ceil(p * .35), wood: Math.ceil(p * .35),
             stone: Math.ceil(p * .3) };
  return { food: Math.ceil(p * .45), wood: Math.ceil(p * .3),
           stone: Math.ceil(p * .25) };
}
function playGreedy(sc, diff) {
  let s = createState(sc, diff);
  for (let guard = 0; guard < 600 && s.status === 'playing'; guard++) {
    ok(s.resources.food >= 0 && s.resources.wood >= 0 &&
       s.resources.stone >= 0, 'resources never negative');
    ok(s.resources.food <= foodCap(s), 'food within storage');
    ok(assignedWorkers(s) <= s.population, 'workers within population');
    ok(s.population <= capacity(s), 'population within housing');
    ok(s.ap >= 0 && s.ap <= 3, 'AP within bounds');
    if (s.pendingEvent) {
      let bi = 0, bs = -Infinity;
      s.pendingEvent.choices.forEach((c, i) => {
        let v = 0;
        for (const [r, d] of Object.entries(c.effect))
          v += d * (r === 'food' ? 1.2 : 1);
        if (c.grow) v += 4;
        if (v > bs) { bs = v; bi = i; }
      });
      s = applyAction(s, { type: 'event-choice', index: bi });
      continue;
    }
    let acted = true;
    while (s.ap > 0 && s.status === 'playing' && acted) {
      acted = false;
      const want = [];
      if (sc === 'the-wonder' && afford(s, 'wonder')) want.push('wonder');
      if (sc === 'winter-stores' && buildingCount(s, 'granary') < 1)
        want.push('granary');
      if (s.population >= capacity(s) - 1 && sc !== 'winter-stores')
        want.push('house');
      if (buildingCount(s, 'workshop') < 1 && sc !== 'winter-stores')
        want.push('workshop');
      if (sc === 'winter-stores' && buildingCount(s, 'market') < 1 &&
          s.turn > 6) want.push('market');
      for (const t of want) {
        if (afford(s, t)) {
          const n = applyAction(s, { type: 'build', building: t, ...spot(s) });
          if (n.buildings.length > s.buildings.length) {
            s = n; acted = true; break;
          }
        }
      }
      if (acted) continue;
      const des = desired(s, sc);
      for (const job of ['food', 'wood', 'stone'])
        while (s.assignments[job] > des[job] + 1)
          s = applyAction(s, { type: 'assign', job, delta: -1 });
      if (idleWorkers(s) > 0) {
        const job = ['food', 'wood', 'stone'].sort((a, b) =>
          (des[b] - s.assignments[b]) - (des[a] - s.assignments[a]))[0];
        const n = applyAction(s, { type: 'assign', job, delta: 1 });
        if (n.ap < s.ap) { s = n; acted = true; continue; }
      }
      if (buildingCount(s, 'market') && sc === 'winter-stores') {
        const give = s.resources.wood >= 6 ? 'wood'
          : s.resources.stone >= 6 ? 'stone' : null;
        if (give) {
          const n = applyAction(s, { type: 'trade', give, get: 'food' });
          if (n.ap < s.ap) { s = n; acted = true; continue; }
        }
      }
    }
    s = applyAction(s, { type: 'end-turn' });
  }
  return s;
}
for (const sc of SCENARIOS)
  for (const d of DIFFICULTIES) {
    const s = playGreedy(sc.id, d.id);
    ok(s.status === 'won',
      `greedy wins ${sc.id}/${d.id} (got ${s.status}/${s.loseReason} turn ${s.turn})`);
    ok(starCount(s) >= 1, `stars for ${sc.id}/${d.id}`);
  }

// Doing nothing loses: the clock/starvation spine is real.
{
  let s = createState('first-village', 'normal');
  for (let i = 0; i < 60 && s.status === 'playing'; i++)
    s = s.pendingEvent
      ? applyAction(s, { type: 'event-choice', index: 0 })
      : applyAction(s, { type: 'end-turn' });
  ok(s.status === 'lost', 'idle village falls');
}


// Tutorial script is completable in order with scripted stores.
{
  ok(TUTORIAL_STEPS.length === 9, 'tutorial has 9 steps');
  ok(RESOURCES.food.name === 'Food' && RESOURCES.stone.name === 'Stone',
    'resources carry word labels');
  let s = createState('first-village', 'normal');
  s = { ...s, resources: { food: 10, wood: 9, stone: 4 } };
  s = applyAction(s, { type: 'assign', job: 'food', delta: 1 });
  s = applyAction(s, { type: 'assign', job: 'food', delta: 1 });
  s = applyAction(s, { type: 'assign', job: 'wood', delta: 1 });
  s = applyAction(s, { type: 'end-turn' });
  ok(s.turn === 2 && s.resources.food === 11 && s.resources.wood === 11,
    'tutorial turn 1 arithmetic teaches gather minus eat');
  s = applyAction(s, { type: 'build', building: 'house', x: 3, y: 0 });
  ok(buildingCount(s, 'house') === 1 && capacity(s) === 9,
    'tutorial house affordable and raises capacity');
  s = applyAction(s, { type: 'assign', job: 'food', delta: 1 });
  s = applyAction(s, { type: 'end-turn' });
  ok(s.population === 5, 'tutorial growth step actually grows');
}
console.log(`All Tiny Kingdom checks passed (${checks}).`);
