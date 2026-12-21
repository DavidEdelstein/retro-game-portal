// Dungeon Crawler checks: deterministic enemy movement, telegraph
// correctness, loot choices, undo-by-snapshot, key/door, damage,
// star rules, and solver-verified par/perfect-par on every floor.
import assert from 'node:assert';
import {
  FLOORS, MAX_HP, parseFloor, createState, dangerSquares,
  actionFor, legalActions, applyAction, starCount, isBetterDungeon,
  solveFloor,
} from '../games/dungeon.js';

let checks = 0;
const ok = (cond, msg) => { assert(cond, msg); checks++; };
const floor = id => FLOORS.find(f => f.id === id);
const move = (dx, dy) => ({ type: 'move', dx, dy });
const wait = { type: 'wait', dx: 0, dy: 0 };

// Maps are rectangular, bordered, and complete.
for (const f of FLOORS) {
  const widths = new Set(f.map.map(r => r.length));
  ok(widths.size === 1, `${f.id}: rectangular map`);
  const p = parseFloor(f);
  ok(p.hero && p.exit && p.key, `${f.id}: hero, exit, key present`);
  ok(p.gold.length >= 1, `${f.id}: gold present`);
  ok(f.map[0].split('').every(c => c === '#') &&
     f.map[f.map.length - 1].split('').every(c => c === '#'),
     `${f.id}: walled border`);
}
ok(FLOORS.length === 12, 'twelve floors');
ok(floor('spikes').map.join('').includes('^'), 'floor 7 teaches spikes');
ok(FLOORS.slice(6).every(f => {
  const kinds = f.map.join('');
  return (kinds.match(/S/g) || []).length +
    (kinds.match(/[LV]/g) || []).length >= 2;
}), 'floors 7-12 combine monster packs');
ok(floor('guard').map.join('').includes('W'), 'floor 2 teaches the sword');
ok(floor('shield').map.join('').includes('O') &&
   floor('shield').map.join('').includes('+'),
   'floor 3 teaches shield and potion choice');

// Legal squares glow: adjacent floor only, never walls or far squares.
{
  const f = floor('entry');
  const s = createState(f);
  ok(actionFor(s, f, 2, 1)?.type === 'move', 'adjacent floor is legal');
  ok(actionFor(s, f, 0, 1) === null, 'wall is not legal');
  ok(actionFor(s, f, 3, 1) === null, 'far square is not legal');
  ok(legalActions(s, f).some(a => a.type === 'wait'), 'wait is always legal');
}

// Locked exit and door refuse without the key.
{
  const f = floor('throne');
  const s = createState(f);
  s.hero = { x: 6, y: 3 }; // left of the locked door
  ok(actionFor(s, f, 7, 3) === null, 'locked door refuses without key');
  s.hasKey = true;
  ok(actionFor(s, f, 7, 3)?.type === 'move', 'key opens the door');
  const e = floor('entry');
  const es = createState(e);
  es.hero = { x: 5, y: 3 }; // left of the exit
  ok(actionFor(es, e, 6, 3) === null, 'locked exit refuses without key');
}

// Slime patrols its line and reverses at the wall; danger squares
// are exactly the squares next to living monsters.
{
  const f = floor('entry');
  let s = createState(f);
  const slime = () => s.enemies[0];
  ok(slime().kind === 'slime' && slime().x === 3 && slime().y === 4,
     'entry slime starts mid-row');
  s = applyAction(s, f, wait);
  ok(slime().x === 4, 'slime patrols right');
  s = applyAction(s, f, wait);
  s = applyAction(s, f, wait);
  ok(slime().x === 6, 'slime reaches the end of its row');
  s = applyAction(s, f, wait);
  ok(slime().x === 5 && slime().dx === -1, 'slime reverses at the wall');
  const danger = dangerSquares(s);
  ok(danger.has('5,3') && danger.has('4,4') && danger.has('6,4') &&
     danger.has('5,5'), 'telegraph = squares next to the slime');
  ok(!danger.has('5,4'), 'the slime square itself is attack, not danger');
}

// Skeleton chases one step toward the hero each turn.
{
  const f = floor('guard');
  let s = createState(f);
  const before = { ...s.enemies[0] };
  s = applyAction(s, f, move(1, 0)); // step right along the top
  const after = s.enemies[0];
  const dist = e => Math.abs(e.x - s.hero.x) + Math.abs(e.y - s.hero.y);
  ok(dist(after) < Math.abs(before.x - 2) + Math.abs(before.y - 1),
     'skeleton closed the distance');
}

// Ending a turn in danger costs a heart; shield blocks one hit.
{
  const f = floor('entry');
  let s = createState(f);
  s.hero = { x: 3, y: 3 }; // above the slime: danger square
  s = applyAction(s, f, wait);
  ok(s.hp === MAX_HP - 1 && s.damageTaken === 1 &&
     s.lastEvents.includes('hurt'), 'waiting in danger hurts');
  let t = createState(f);
  t.hero = { x: 3, y: 3 };
  t.hasShield = true;
  t = applyAction(t, f, wait);
  ok(t.hp === MAX_HP && t.damageTaken === 0 && !t.hasShield &&
     t.lastEvents.includes('shield-block'), 'shield blocks one hit, then gone');
}

// Bump-attack: two hits unarmed, one with the sword. Hero stays put.
{
  const f = floor('guard');
  let s = createState(f);
  const sk = s.enemies[0];
  s.hero = { x: sk.x - 1, y: sk.y };
  s = applyAction(s, f, move(1, 0));
  ok(s.enemies[0].alive && s.enemies[0].hp === 1,
     'unarmed hit cracks the skeleton');
  ok(s.hero.x === sk.x - 1, 'bump-attack keeps the hero in place');
  ok(s.hp === MAX_HP - 1, 'adjacent skeleton hits back on its turn');
  let t = createState(f);
  t.hero = { x: sk.x - 1, y: sk.y };
  t.hasSword = true;
  t = applyAction(t, f, move(1, 0));
  ok(!t.enemies[0].alive && t.lastEvents.includes('kill'),
     'sword kills a skeleton in one hit');
  ok(t.hp === MAX_HP, 'dead monsters do not hit back');
}

// Pickups: key, sword, shield, gold.
{
  const f = floor('guard');
  let s = createState(f);
  s = applyAction(s, f, move(1, 0));
  s = applyAction(s, f, move(1, 0)); // onto the sword
  ok(s.hasSword && s.lastEvents.includes('sword'), 'sword pickup arms the hero');
  const g = floor('entry');
  let t = createState(g);
  t.hero = { x: 3, y: 1 };
  t = applyAction(t, g, move(1, 0)); // onto gold
  ok(t.goldTaken === 1 && t.lastEvents.includes('gold'), 'gold pickup counts');
  const sh = floor('shield');
  let u = createState(sh);
  u = applyAction(u, sh, move(1, 0));
  u = applyAction(u, sh, move(1, 0)); // onto the shield
  ok(u.hasShield && u.lastEvents.includes('shield'), 'shield pickup raises it');
}

// Potion choice: stepping on one pauses the monsters until the
// hero chooses Heal now or Save for later; using a saved potion
// takes a turn.
{
  const f = floor('shield');
  const p = parseFloor(f);
  const potion = p.potions[0];
  let s = createState(f);
  s.hero = { x: potion.x - 1, y: potion.y };
  s.hp = 1;
  s.enemies.forEach(e => { e.alive = false; }); // isolate the choice
  const enemyBefore = s.enemies.map(e => [e.x, e.y]);
  s = applyAction(s, f, move(1, 0));
  ok(s.pendingPotion && s.lastEvents.includes('potion-found'),
     'stepping on a potion asks the choice');
  ok(JSON.stringify(s.enemies.map(e => [e.x, e.y])) ===
     JSON.stringify(enemyBefore), 'monsters wait during the choice');
  const movesAtChoice = s.moves;
  const healed = applyAction(s, f, { type: 'potion-choice', choice: 'heal' });
  ok(healed.hp === 2 && healed.moves === movesAtChoice &&
     !healed.pendingPotion, 'heal now: +1 heart, choice costs no move');
  const saved = applyAction(s, f, { type: 'potion-choice', choice: 'save' });
  ok(saved.savedPotions === 1 && saved.hp === 1, 'save for later banks it');
  const used = applyAction(saved, f, { type: 'use-potion' });
  ok(used.hp === 2 && used.savedPotions === 0 &&
     used.moves === saved.moves + 1, 'using a saved potion takes a turn');
  const full = applyAction(
    { ...saved, hp: MAX_HP }, f, { type: 'use-potion' });
  ok(full.savedPotions === 1 && full.moves === saved.moves,
     'cannot waste a potion at full hearts');
}

// Death, escape, and undo-by-snapshot (states are immutable).
{
  const f = floor('entry');
  let s = createState(f);
  s.hero = { x: 3, y: 3 };
  s.hp = 1;
  const snapshot = s;
  s = applyAction(s, f, wait);
  ok(s.status === 'dead' && s.hp === 0, 'last heart lost = dead');
  ok(snapshot.hp === 1 && snapshot.status === 'playing',
     'prior state untouched (undo restores it exactly)');
  let e = createState(f);
  e.hero = { x: 5, y: 3 };
  e.hasKey = true;
  e = applyAction(e, f, move(1, 0));
  ok(e.status === 'escaped' && e.lastEvents.includes('escaped'),
     'key + exit = escaped');
}

// Stars: escape / par+4 / perfect (perfect par, all gold, no damage).
{
  const f = floor('entry');
  const base = { status: 'escaped', moves: 99, goldTaken: 0, damageTaken: 2 };
  ok(starCount(f, base) === 1, 'escape alone is one star');
  ok(starCount(f, { ...base, moves: f.par + 4 }) === 2,
     'within par + 4 is two stars');
  ok(starCount(f, { ...base, moves: f.par + 5 }) === 1,
     'past par + 4 drops to one star');
  const gold = parseFloor(f).gold.length;
  ok(starCount(f, { status: 'escaped', moves: f.perfectPar,
    goldTaken: gold, damageTaken: 0 }) === 3, 'perfect run is three stars');
  ok(starCount(f, { status: 'escaped', moves: f.perfectPar,
    goldTaken: gold, damageTaken: 1 }) === 2,
     'damage spoils perfect');
  ok(starCount(f, { status: 'playing', moves: 1, goldTaken: gold,
    damageTaken: 0 }) === 0, 'no escape, no stars');
}

// Beat-your-best ordering: moves, then gold, then damage.
ok(isBetterDungeon({ moves: 9, gold: 0, damage: 2 },
                   { moves: 10, gold: 3, damage: 0 }),
   'fewer moves beats everything');
ok(isBetterDungeon({ moves: 10, gold: 3, damage: 2 },
                   { moves: 10, gold: 2, damage: 0 }),
   'equal moves: more gold wins');
ok(isBetterDungeon({ moves: 10, gold: 2, damage: 0 },
                   { moves: 10, gold: 2, damage: 1 }),
   'equal moves and gold: less damage wins');
ok(!isBetterDungeon({ moves: 10, gold: 2, damage: 1 },
                    { moves: 10, gold: 2, damage: 1 }),
   'identical is not better');

// Spikes: ending a turn on them costs a heart, shield blocks,
// monsters never step on them, danger telegraph includes them.
{
  const f = floor('spikes');
  const p = parseFloor(f);
  ok(p.spikes.size >= 1, 'spike squares parsed');
  ok(dangerSquares(createState(f), f).has([...p.spikes][0]),
     'spikes are telegraphed danger');
  let s = createState(f);
  const spike = [...p.spikes][0].split(',').map(Number);
  s.hero = { x: spike[0] - 1, y: spike[1] };
  s.enemies.forEach(e => { e.alive = false; });
  s = applyAction(s, f, move(1, 0));
  ok(s.hp === MAX_HP - 1 && s.lastEvents.includes('spikes'),
     'ending a turn on spikes hurts');
  let t = createState(f);
  t.hero = { x: spike[0] - 1, y: spike[1] };
  t.hasShield = true;
  t.enemies.forEach(e => { e.alive = false; });
  t = applyAction(t, f, move(1, 0));
  ok(t.hp === MAX_HP && !t.hasShield && t.damageTaken === 0,
     'shield blocks spike damage');
}

// Enemy invariant regression (David thought a skeleton entered a
// wall): seeded random play on every floor — living monsters are
// always in bounds, never on walls/doors/exit/spikes/hero, and
// never stacked on each other.
{
  let seed = 20261221;
  const rand = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  for (const f of FLOORS) {
    const p = parseFloor(f);
    for (let run = 0; run < 60; run++) {
      let s = createState(f);
      for (let step = 0; step < 80 && s.status === 'playing'; step++) {
        const acts = s.pendingPotion
          ? [{ type: 'potion-choice', choice: rand() < .5 ? 'heal' : 'save' }]
          : legalActions(s, f);
        s = applyAction(s, f, acts[Math.floor(rand() * acts.length)]);
        const occupied = new Set();
        for (const e of s.enemies) {
          if (!e.alive) continue;
          const k = e.x + ',' + e.y;
          ok(e.x >= 0 && e.y >= 0 && e.x < p.width && e.y < p.height,
             `${f.id}: monster in bounds`);
          ok(!p.walls.has(k) && !p.doors.has(k) && !p.spikes.has(k),
             `${f.id}: monster never on wall/door/spikes`);
          ok(!(e.x === p.exit.x && e.y === p.exit.y),
             `${f.id}: monster never on exit`);
          ok(!(e.x === s.hero.x && e.y === s.hero.y),
             `${f.id}: monster never on hero`);
          ok(!occupied.has(k), `${f.id}: monsters never stack`);
          occupied.add(k);
        }
      }
    }
  }
}

// Solver-verified pars: exact escape par and perfect par per floor,
// with pickups optional and potion choices branching.
for (const f of FLOORS) {
  ok(solveFloor(f) === f.par, `${f.id}: par ${f.par} is exact and reachable`);
  ok(solveFloor(f, true) === f.perfectPar,
     `${f.id}: perfect par ${f.perfectPar} is exact and reachable`);
  ok(f.perfectPar >= f.par, `${f.id}: perfect is never easier than escape`);
}

console.log(`All Dungeon Crawler checks passed (${checks}).`);
