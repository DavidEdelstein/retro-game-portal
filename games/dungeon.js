// Dungeon Crawler — turn-based tactics. Tap a glowing square next to
// the hero to move (or bump a monster to attack it). Every hero move,
// the monsters move too: skeletons chase, slimes patrol. Red squares
// are danger: end your turn next to a monster and it hits you.
// Nothing is luck — every pattern is readable, and Undo is free.
//
// Loot choices (David Dec 21): a sword makes attacks kill skeletons
// in one hit (two unarmed), a shield blocks one hit, and a potion
// asks Heal now or Save for later. Pure logic is exported for tests;
// par and perfect-par are solver-verified (A*) in tests/dungeon.mjs.

export const MAX_HP = 3;

// Map legend: # wall · H hero · X locked exit · D locked door ·
// K key · G gold · + potion · W sword · O shield ·
// S skeleton (chases, 2 HP) · L slime patrols sideways (1 HP) ·
// V slime patrols up/down (1 HP) · ^ spikes (end a turn on them:
// lose a heart; monsters won't step on them).
export const FLOORS = [
  { id: 'entry', name: '1 · Entry Hall', par: 7, perfectPar: 7,
    blurb: 'Learn the ropes: grab the key, dodge the slime, escape.',
    map: [
      '########',
      '#H..G..#',
      '#.##.#K#',
      '#....#X#',
      '#..L...#',
      '########',
    ] },
  { id: 'guard', name: '2 · Skeleton Guard', par: 14, perfectPar: 14,
    blurb: 'A skeleton guards the key. The sword makes short work of it.',
    map: [
      '#########',
      '#H.W#..G#',
      '#.#.#.#.#',
      '#.#...#K#',
      '#.###.#.#',
      '#..S..#X#',
      '#########',
    ] },
  { id: 'shield', name: '3 · Shield & Potion', par: 11, perfectPar: 18,
    blurb: 'A shield blocks one hit. A potion: heal now, or save it?',
    map: [
      '#########',
      '#H.O.G..#',
      '#.##.#S.#',
      '#..G.#..#',
      '##.#....#',
      '#..+..#K#',
      '#..L..#X#',
      '#########',
    ] },
  { id: 'vault', name: '4 · Gold Vault', par: 12, perfectPar: 20,
    blurb: 'Gold in the corners. How greedy dare you be?',
    map: [
      '#########',
      '#H.W#..G#',
      '#.##G#.K#',
      '#..S...X#',
      '#.####.##',
      '#..L...+#',
      '#########',
    ] },
  { id: 'crossfire', name: '5 · Crossfire', par: 13, perfectPar: 23,
    blurb: 'Two skeletons, one key. Bait them into each other\'s way.',
    map: [
      '#########',
      '#H.W#..G#',
      '#.#G#.#K#',
      '#.#S...X#',
      '#.#.###.#',
      '#...L.O.#',
      '#..+.#S.#',
      '#########',
    ] },
  { id: 'throne', name: '6 · Throne Escape', par: 15, perfectPar: 26,
    blurb: 'Everything at once. Escape the throne room in style.',
    map: [
      '##########',
      '#H.WG#..G#',
      '#.##.#.#K#',
      '#..S...DX#',
      '#.####.#.#',
      '#G.L.O.S.#',
      '#..+.....#',
      '##########',
    ] },
  { id: 'spikes', name: '7 · Spike Gallery', par: 13, perfectPar: 25,
    blurb: 'New: spikes. End a turn on them and you lose a heart — monsters avoid them too.',
    map: [
      '###########',
      '#H..W.^G.K#',
      '#.###.###.#',
      '#....S....#',
      '#.##.##.#.#',
      '#G..L..D.X#',
      '#..O..+...#',
      '###########',
    ] },
  { id: 'patrols', name: '8 · Twin Patrols', par: 18, perfectPar: 37,
    blurb: 'Two slimes crossing, two skeletons hunting. Time the patrols.',
    map: [
      '############',
      '#H.W..G#..K#',
      '#.##.#.#.#.#',
      '#..S...^...#',
      '##.###.###.#',
      '#G..L..V.O.#',
      '#.##..+..#X#',
      '#....S.....#',
      '############',
    ] },
  { id: 'spikevault', name: '9 · Spike Vault', par: 27, perfectPar: 39,
    blurb: 'Gold behind spikes. The shield is not decoration.',
    map: [
      '############',
      '#H.O..^G#K.#',
      '#.###.#.#..#',
      '#..W..S..#.#',
      '##.#.....#.#',
      '#G...^^..+.#',
      '#.###.##.#.#',
      '#..L...S.DX#',
      '#...V......#',
      '############',
    ] },
  { id: 'crossbones', name: '10 · Crossbones', par: 22, perfectPar: 41,
    blurb: 'Three skeletons. Bait, split, and do not get cornered.',
    map: [
      '#############',
      '#H.W..#....K#',
      '#.###.#.###.#',
      '#...S...S...#',
      '##.#####.##.#',
      '#G..L.^.....#',
      '#.###.###.#.#',
      '#..+..S..ODX#',
      '#G....^.....#',
      '#############',
    ] },
  { id: 'gauntlet', name: '11 · The Gauntlet', par: 21, perfectPar: 38,
    blurb: 'A spike lane, crossing patrols, and hunters on both sides.',
    map: [
      '#############',
      '#H.O..^..G.K#',
      '#.###.###.#.#',
      '#..W..S.....#',
      '##.#.#####.##',
      '#G...^.^..+.#',
      '#.###.###.#.#',
      '#..L...V..#.#',
      '#.##.S..G.DX#',
      '#.....^.....#',
      '#############',
    ] },
  { id: 'heart', name: '12 · Heart of the Dungeon', par: 23, perfectPar: 37,
    blurb: 'Everything the dungeon has taught you, all at once.',
    map: [
      '##############',
      '#H.W..#...G.K#',
      '#.###.#.####.#',
      '#...S....S...#',
      '##.#####.###.#',
      '#G..L.^^.....#',
      '#.###.####.#.#',
      '#..+...S...DX#',
      '#..O..^......#',
      '##############',
    ] },
];

const DIRS = [
  { dx: 0, dy: -1, name: 'up' },
  { dx: 0, dy: 1, name: 'down' },
  { dx: -1, dy: 0, name: 'left' },
  { dx: 1, dy: 0, name: 'right' },
];

const parsedCache = new Map();
export function parseFloor(floor) {
  if (parsedCache.has(floor.id)) return parsedCache.get(floor.id);
  const walls = new Set(), doors = new Set(), spikes = new Set();
  let hero = null, exit = null, key = null, sword = null, shield = null;
  const gold = [], potions = [], enemies = [];
  floor.map.forEach((row, y) => {
    [...row].forEach((c, x) => {
      const p = { x, y };
      if (c === '#') walls.add(x + ',' + y);
      else if (c === 'D') doors.add(x + ',' + y);
      else if (c === '^') spikes.add(x + ',' + y);
      else if (c === 'H') hero = p;
      else if (c === 'X') exit = p;
      else if (c === 'K') key = p;
      else if (c === 'W') sword = p;
      else if (c === 'O') shield = p;
      else if (c === 'G') gold.push(p);
      else if (c === '+') potions.push(p);
      else if (c === 'S') enemies.push({ kind: 'skeleton', x, y, dx: 0, dy: 0, hp: 2, alive: true });
      else if (c === 'L') enemies.push({ kind: 'slime', x, y, dx: 1, dy: 0, hp: 1, alive: true });
      else if (c === 'V') enemies.push({ kind: 'slime', x, y, dx: 0, dy: 1, hp: 1, alive: true });
    });
  });
  const parsed = {
    width: floor.map[0].length, height: floor.map.length,
    walls, doors, spikes, hero, exit, key, sword, shield, gold, potions, enemies,
  };
  parsedCache.set(floor.id, parsed);
  return parsed;
}

export function createState(floor) {
  const p = parseFloor(floor);
  return {
    floorId: floor.id,
    hero: { ...p.hero }, hp: MAX_HP, moves: 0,
    hasKey: false, hasSword: false, hasShield: false, savedPotions: 0,
    goldMask: 0, potionMask: 0, goldTaken: 0, damageTaken: 0,
    enemies: p.enemies.map(e => ({ ...e })),
    status: 'playing', // playing | escaped | dead
    pendingPotion: false, // stepped on a potion: Heal now or Save?
    lastEvents: [],
  };
}

const key2 = (x, y) => x + ',' + y;
function isWall(p, x, y) { return p.walls.has(key2(x, y)); }
function isDoor(p, x, y) { return p.doors.has(key2(x, y)); }
function enemyAt(state, x, y) {
  return state.enemies.find(e => e.alive && e.x === x && e.y === y) || null;
}

// Squares where a monster can hit you at the end of your turn:
// every square next to a living monster. Shown red — no surprises.
export function dangerSquares(state, floor = null) {
  const out = new Set();
  if (floor) for (const k of parseFloor(floor).spikes) out.add(k);
  for (const e of state.enemies) {
    if (!e.alive) continue;
    for (const d of DIRS) out.add(key2(e.x + d.dx, e.y + d.dy));
  }
  return out;
}

// What tapping a square would do: move, attack, or nothing (wall /
// locked / too far). The UI glows exactly the legal squares.
export function actionFor(state, floor, x, y) {
  if (state.status !== 'playing' || state.pendingPotion) return null;
  const p = parseFloor(floor);
  const dx = x - state.hero.x, dy = y - state.hero.y;
  if (Math.abs(dx) + Math.abs(dy) !== 1) return null;
  if (enemyAt(state, x, y)) return { type: 'attack', dx, dy, x, y };
  if (isWall(p, x, y)) return null;
  if (isDoor(p, x, y) && !state.hasKey) return null;
  if (x === p.exit.x && y === p.exit.y && !state.hasKey) return null;
  return { type: 'move', dx, dy, x, y };
}
export function legalActions(state, floor) {
  const out = [];
  for (const d of DIRS) {
    const a = actionFor(state, floor, state.hero.x + d.dx, state.hero.y + d.dy);
    if (a) out.push(a);
  }
  out.push({ type: 'wait', dx: 0, dy: 0, x: state.hero.x, y: state.hero.y });
  return out;
}

function cloneState(state) {
  return {
    ...state,
    hero: { ...state.hero },
    enemies: state.enemies.map(e => ({ ...e })),
    lastEvents: [],
  };
}

function hurt(state, events) {
  if (state.hasShield) {
    state.hasShield = false;
    events.push('shield-block');
    return;
  }
  state.hp -= 1;
  state.damageTaken += 1;
  events.push('hurt');
}

// Spikes: ending a turn standing on them costs a heart (shield
// blocks). Checked before monsters move.
function spikeCheck(state, floor, events) {
  const p = parseFloor(floor);
  if (!p.spikes.has(key2(state.hero.x, state.hero.y))) return;
  events.push('spikes');
  hurt(state, events);
  if (state.hp <= 0) { state.hp = 0; state.status = 'dead'; events.push('died'); }
}

// Enemy phase: each living monster, in order. Adjacent to the hero
// it attacks (shield may block). Otherwise skeletons step toward the
// hero (shortest Manhattan step, fixed tie order); slimes patrol
// their line, reversing at walls, doors, and other monsters.
function enemyPhase(state, floor, events) {
  const p = parseFloor(floor);
  for (const e of state.enemies) {
    if (!e.alive || state.hp <= 0) continue;
    const dist = Math.abs(e.x - state.hero.x) + Math.abs(e.y - state.hero.y);
    if (dist === 1) { hurt(state, events); continue; }
    const blocked = (x, y) =>
      x < 0 || y < 0 || x >= p.width || y >= p.height ||
      isWall(p, x, y) || isDoor(p, x, y) || p.spikes.has(key2(x, y)) ||
      (x === p.exit.x && y === p.exit.y) ||
      state.enemies.some(o => o !== e && o.alive && o.x === x && o.y === y);
    if (e.kind === 'skeleton') {
      let best = null;
      for (const d of DIRS) {
        const nx = e.x + d.dx, ny = e.y + d.dy;
        if (blocked(nx, ny) || (nx === state.hero.x && ny === state.hero.y)) continue;
        const nd = Math.abs(nx - state.hero.x) + Math.abs(ny - state.hero.y);
        if (!best || nd < best.nd) best = { nx, ny, nd };
      }
      if (best && best.nd < dist) { e.x = best.nx; e.y = best.ny; }
    } else { // slime patrol
      for (let attempt = 0; attempt < 2; attempt++) {
        const nx = e.x + e.dx, ny = e.y + e.dy;
        if (nx === state.hero.x && ny === state.hero.y) {
          hurt(state, events); break;
        }
        if (blocked(nx, ny)) { e.dx = -e.dx; e.dy = -e.dy; continue; }
        e.x = nx; e.y = ny; break;
      }
    }
  }
  if (state.hp <= 0) { state.hp = 0; state.status = 'dead'; events.push('died'); }
}

// Apply one hero action. Returns a NEW state (input untouched).
// action: {type:'move'|'attack'|'wait'|'use-potion', dx, dy} or
// {type:'potion-choice', choice:'heal'|'save'} to resolve a potion
// the hero just stepped on (the choice itself costs no move; the
// enemy phase runs after it, as for the move that found it).
export function applyAction(state, floor, action) {
  const p = parseFloor(floor);
  const next = cloneState(state);
  const events = [];
  if (state.status !== 'playing') return next;

  if (action.type === 'potion-choice') {
    if (!state.pendingPotion) return next;
    next.pendingPotion = false;
    if (action.choice === 'heal') {
      next.hp = Math.min(MAX_HP, next.hp + 1);
      events.push('potion-heal');
    } else {
      next.savedPotions += 1;
      events.push('potion-save');
    }
    spikeCheck(next, floor, events);
    if (next.status === 'playing') enemyPhase(next, floor, events);
    next.lastEvents = events;
    return next;
  }
  if (state.pendingPotion) return next; // choose first

  if (action.type === 'use-potion') {
    if (state.savedPotions <= 0 || state.hp >= MAX_HP) return next;
    next.savedPotions -= 1;
    next.hp = Math.min(MAX_HP, next.hp + 1);
    next.moves += 1;
    events.push('potion-heal');
    spikeCheck(next, floor, events);
    if (next.status === 'playing') enemyPhase(next, floor, events);
    next.lastEvents = events;
    return next;
  }

  const tx = state.hero.x + (action.dx || 0);
  const ty = state.hero.y + (action.dy || 0);
  const target = (action.dx || action.dy) ? enemyAt(next, tx, ty) : null;

  if (target) { // bump-attack: hero stays, monster takes the hit
    const damage = next.hasSword ? 2 : 1;
    target.hp -= damage;
    events.push('attack');
    if (target.hp <= 0) { target.alive = false; events.push('kill'); }
  } else if (action.type === 'move' || action.dx || action.dy) {
    // Validate through the same door the UI uses.
    if (!actionFor(state, floor, tx, ty)) return next;
    next.hero = { x: tx, y: ty };
    events.push('moved');
    if (p.key && tx === p.key.x && ty === p.key.y && !next.hasKey) {
      next.hasKey = true; events.push('key');
    }
    if (p.sword && tx === p.sword.x && ty === p.sword.y && !next.hasSword) {
      next.hasSword = true; events.push('sword');
    }
    if (p.shield && tx === p.shield.x && ty === p.shield.y && !next.hasShield) {
      next.hasShield = true; events.push('shield');
    }
    p.gold.forEach((g, i) => {
      if (tx === g.x && ty === g.y && !(next.goldMask & (1 << i))) {
        next.goldMask |= (1 << i); next.goldTaken += 1; events.push('gold');
      }
    });
    p.potions.forEach((g, i) => {
      if (tx === g.x && ty === g.y && !(next.potionMask & (1 << i))) {
        next.potionMask |= (1 << i);
        next.pendingPotion = true; events.push('potion-found');
      }
    });
    if (tx === p.exit.x && ty === p.exit.y && next.hasKey) {
      next.moves += 1;
      next.status = 'escaped';
      events.push('escaped');
      next.lastEvents = events;
      return next; // out the door before monsters move
    }
  } else {
    events.push('waited');
  }

  next.moves += 1;
  if (next.pendingPotion) { // choice first, then monsters move
    next.lastEvents = events;
    return next;
  }
  spikeCheck(next, floor, events);
  if (next.status === 'playing') enemyPhase(next, floor, events);
  next.lastEvents = events;
  return next;
}

// Stars: escape ★ · within par + 4 ★★ · perfect ★★★ (at/under
// perfect par with every gold coin and no damage taken).
export function starCount(floor, state) {
  if (state.status !== 'escaped') return 0;
  const p = parseFloor(floor);
  const allGold = state.goldTaken >= p.gold.length;
  if (state.moves <= floor.perfectPar && allGold && state.damageTaken === 0)
    return 3;
  if (state.moves <= floor.par + 4) return 2;
  return 1;
}

// Beat-your-best: fewer moves wins; tie -> more gold, then less damage.
export function isBetterDungeon(result, best) {
  if (!best) return true;
  if (result.moves !== best.moves) return result.moves < best.moves;
  if ((result.gold || 0) !== (best.gold || 0))
    return (result.gold || 0) > (best.gold || 0);
  return (result.damage || 0) < (best.damage || 0);
}

// ---------- Solver (A*) ----------
// Finds the fewest moves to escape (perfect=false) or the fewest
// moves for a perfect run — all gold, zero damage (perfect=true).
// Potion choices branch (heal/save); pickups are optional. Used by
// tests to prove par/perfectPar are reachable and exact.
export function solveFloor(floor, perfect = false) {
  const p = parseFloor(floor);
  const start = createState(floor);
  const heuristic = s => {
    const toKey = s.hasKey ? 0
      : Math.abs(s.hero.x - p.key.x) + Math.abs(s.hero.y - p.key.y);
    const from = s.hasKey ? s.hero : p.key;
    let h = toKey + Math.abs(from.x - p.exit.x) + Math.abs(from.y - p.exit.y);
    if (perfect) {
      // Admissible: hero must visit each remaining gold, then exit
      // (key detour ignored for gold bound, so still a lower bound).
      p.gold.forEach((g, i) => {
        if (s.goldMask & (1 << i)) return;
        const via = Math.abs(s.hero.x - g.x) + Math.abs(s.hero.y - g.y) +
          Math.abs(g.x - p.exit.x) + Math.abs(g.y - p.exit.y);
        if (via > h) h = via;
      });
    }
    return h;
  };
  const stateKey = s => [
    s.hero.x, s.hero.y, s.hp, s.hasKey ? 1 : 0, s.hasSword ? 1 : 0,
    s.hasShield ? 1 : 0, s.savedPotions,
    perfect ? s.goldMask : 0, s.potionMask,
    s.pendingPotion ? 1 : 0,
    s.enemies.map(e => e.alive ? `${e.x},${e.y},${e.dx},${e.dy},${e.hp}` : 'x').join(';'),
  ].join('|');
  // Binary heap by f = g + h.
  const heap = [];
  const push = node => {
    heap.push(node);
    let i = heap.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (heap[parent].f <= heap[i].f) break;
      [heap[parent], heap[i]] = [heap[i], heap[parent]];
      i = parent;
    }
  };
  const pop = () => {
    const top = heap[0], last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < heap.length && heap[l].f < heap[m].f) m = l;
        if (r < heap.length && heap[r].f < heap[m].f) m = r;
        if (m === i) break;
        [heap[m], heap[i]] = [heap[i], heap[m]];
        i = m;
      }
    }
    return top;
  };
  push({ s: start, g: 0, f: heuristic(start) });
  const seen = new Map([[stateKey(start), 0]]);
  let expansions = 0;
  while (heap.length) {
    const { s, g } = pop();
    if (seen.get(stateKey(s)) < g) continue;
    if (++expansions > 400000) return null;
    const actions = s.pendingPotion
      ? [{ type: 'potion-choice', choice: 'heal' },
         { type: 'potion-choice', choice: 'save' }]
      : [...DIRS.map(d => ({ type: 'move', dx: d.dx, dy: d.dy })),
         { type: 'wait', dx: 0, dy: 0 },
         ...(s.savedPotions > 0 && s.hp < MAX_HP
           ? [{ type: 'use-potion' }] : [])];
    for (const action of actions) {
      const ns = applyAction(s, floor, action);
      if (ns === s || ns.status === 'dead') continue;
      if (perfect && ns.damageTaken > 0) continue;
      const ng = ns.moves;
      if (ns.status === 'escaped') {
        if (!perfect || ns.goldTaken >= p.gold.length) return ng;
        continue;
      }
      if (ng === g && !s.pendingPotion) continue; // illegal move, no-op
      const k = stateKey(ns);
      if (seen.has(k) && seen.get(k) <= ng) continue;
      seen.set(k, ng);
      push({ s: ns, g: ng, f: ng + heuristic(ns) });
    }
  }
  return null;
}

// ---------- UI ----------
const reducedMotion = () =>
  typeof matchMedia === 'function' &&
  matchMedia('(prefers-reduced-motion: reduce)').matches;

const SPRITES = {
  hero: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 3c10 2 16 9 15 22l-3 10H20l-3-10C16 12 22 5 32 3Z" fill="#4a76b3" stroke="#d6e7ff" stroke-width="3" stroke-linejoin="round"/><ellipse cx="32" cy="24" rx="10" ry="11.5" fill="#e0a873" stroke="#7a4a28" stroke-width="1.5"/><path d="M22 22c2-7 18-7 20 0l-2-7c-5-4-11-4-16 0Z" fill="#38261a"/><path d="M25 23l5 1.5M39 23l-5 1.5" stroke="#38261a" stroke-width="2" stroke-linecap="round"/><circle cx="27.5" cy="26" r="1.6" fill="#1c1410"/><circle cx="36.5" cy="26" r="1.6" fill="#1c1410"/><path d="M29 32.5h6" stroke="#6e4530" stroke-width="2" stroke-linecap="round"/><path d="M19 38h26l4 23H15Z" fill="#5987c2" stroke="#d6e7ff" stroke-width="3" stroke-linejoin="round"/><path d="M23 38v23M41 38v23" stroke="#f2f7ff" stroke-width="3"/><path d="M32 42l4 6-4 6-4-6Z" fill="#ffe14d" stroke="#8a6200" stroke-width="2" stroke-linejoin="round"/></svg>`,
  skeleton: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M18 24c0-11 6-18 14-18s14 7 14 18c0 6-3 10-7 12v6H25v-6c-4-2-7-6-7-12Z" fill="#f2f4f8" stroke="#aeb8c8" stroke-width="3" stroke-linejoin="round"/><ellipse cx="26" cy="24" rx="4.5" ry="5.5" fill="#10131c"/><ellipse cx="38" cy="24" rx="4.5" ry="5.5" fill="#10131c"/><circle cx="26" cy="24" r="1.7" fill="#ff465e"/><circle cx="38" cy="24" r="1.7" fill="#ff465e"/><path d="M32 28l-2.5 6h5Z" fill="#10131c"/><path d="M25 38h14M28 38v5M32 38v5M36 38v5" stroke="#707b8f" stroke-width="2.2" stroke-linecap="round"/><path d="M32 45v16M21 49c4 3 18 3 22 0M23 55c3.5 2.5 14.5 2.5 18 0" stroke="#f2f4f8" stroke-width="4.2" fill="none" stroke-linecap="round"/></svg>`,
  slime: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M9 53c-1-13 4-25 12-32 5-4 9-8 13-8 7 0 10 6 14 11 5 6 8 15 7 29Z" fill="#25c873" stroke="#c9ffe0" stroke-width="3" stroke-linejoin="round"/><ellipse cx="32" cy="50" rx="20" ry="7" fill="#12a758" opacity=".5"/><ellipse cx="23" cy="29" rx="7" ry="4" fill="#ffffff" opacity=".92" transform="rotate(-24 23 29)"/><circle cx="43" cy="38" r="2.4" fill="#b9ffd2" opacity=".65"/><circle cx="18" cy="45" r="1.8" fill="#b9ffd2" opacity=".55"/><path d="M21 40l7 2.5M43 40l-7 2.5" stroke="#042b18" stroke-width="2.6" stroke-linecap="round"/><circle cx="26" cy="45" r="2.2" fill="#042b18"/><circle cx="38" cy="45" r="2.2" fill="#042b18"/><path d="M27 52l3-2 3 2 3-2 3 2" stroke="#042b18" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  key: `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="24" cy="24" r="12" fill="none" stroke="#7a5200" stroke-width="10"/><path d="M33 33 52 52M44 44l8-2M50 50l7-2" stroke="#7a5200" stroke-width="10" stroke-linecap="round"/><circle cx="24" cy="24" r="12" fill="none" stroke="#ffe14d" stroke-width="6"/><path d="M33 33 52 52M44 44l8-2M50 50l7-2" stroke="#ffe14d" stroke-width="6" stroke-linecap="round"/></svg>`,
  gold: `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="24" cy="40" r="13" fill="#ffe14d" stroke="#a86f00" stroke-width="3.5"/><circle cx="41" cy="32" r="13" fill="#fff08a" stroke="#a86f00" stroke-width="3.5"/><path d="M41 24v16M36 29h10" stroke="#a86f00" stroke-width="3.5" stroke-linecap="round"/></svg>`,
  potion: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M27 8h10v12l9 12v20a6 6 0 0 1-6 6H24a6 6 0 0 1-6-6V32l9-12Z" fill="#5b2a7a" stroke="#f3e8ff" stroke-width="3"/><path d="M21 40h22v12a4 4 0 0 1-4 4H25a4 4 0 0 1-4-4Z" fill="#ff527f"/><circle cx="28" cy="47" r="3" fill="#ffd3e0"/><circle cx="38" cy="51" r="2" fill="#ffd3e0"/></svg>`,
  sword: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M14 50 44 12l8-4-3 9L22 52Z" fill="#eef6ff" stroke="#8fb8e8" stroke-width="3"/><path d="M14 42l8 8M10 54l6-6" stroke="#ffd83d" stroke-width="6" stroke-linecap="round"/></svg>`,
  shield: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 6 52 13v18c0 14-8 22-20 27C20 53 12 45 12 31V13Z" fill="#8f6bff" stroke="#f0eaff" stroke-width="3.5"/><path d="M32 13v37M19 19h26" stroke="#ffd83d" stroke-width="4"/></svg>`,
  door: `<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="12" y="4" width="40" height="56" rx="5" fill="#8a5a2e" stroke="#3a2110" stroke-width="3.5"/><path d="M23 4v56M41 4v56" stroke="#5d3a1c" stroke-width="3"/><path d="M17 8v48M28 8v48M46 8v48" stroke="#c08a4e" stroke-width="2"/><path d="M12 16h40M12 48h40" stroke="#4a2d15" stroke-width="4"/><circle cx="44" cy="34" r="4.5" fill="#ffe14d" stroke="#8a6200" stroke-width="1.5"/></svg>`,
  exit: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M12 58V26a20 20 0 0 1 40 0v32Z" fill="#1f6b42" stroke="#8dffb8" stroke-width="3.5"/><path d="M20 58V28a12 12 0 0 1 24 0v30Z" fill="#dcffe8"/><path d="M32 24v22M24 38l8 9 8-9" stroke="#0d7a43" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  spikes: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M6 56 14 24l8 32 10-38 10 38 8-32 8 32Z" fill="#e6ecf7" stroke="#707b8f" stroke-width="3" stroke-linejoin="round"/><path d="M14 28l-3 24M32 22l-4 30M50 28l-3 24" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round"/><path d="M4 57h56" stroke="#707b8f" stroke-width="5" stroke-linecap="round"/></svg>`,
  wall: `<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="2" y="2" width="60" height="60" rx="5" fill="#7c87a6"/><path d="M2 22h60M2 42h60M22 2v20M44 22v20M22 42v20" stroke="#4a5268" stroke-width="4"/><path d="M4 5h56M5 5v54" stroke="#c9d2e6" stroke-width="3.5"/><path d="M6 18h13M27 38h13M48 18h11M6 58h13" stroke="#9fabca" stroke-width="2.5" stroke-linecap="round"/></svg>`,
};

export function mountDungeon(root, hooks) {
  // hooks: { getStars(floorId), getBest(floorId),
  //          saveResult(floorId, result, isBetter), playerKey(), beep(kind) }
  let floorIndex = 0;
  let state = createState(FLOORS[0]);
  let history = []; // undo snapshots (full states)
  let winInfo = null;
  let lastTabFloor = -1;
  const sessionRecords = {};
  const floor = () => FLOORS[floorIndex];
  const isGuest = () => !hooks.playerKey || hooks.playerKey() === 'guest';
  const sessionKey = () =>
    `${(hooks.playerKey && hooks.playerKey()) || 'guest'}|${floor().id}`;
  function record() {
    const saved = hooks.getBest ? hooks.getBest(floor().id) : null;
    return saved || sessionRecords[sessionKey()] || null;
  }
  const bestLabel = () => isGuest() ? 'Session best' : 'Your best';

  root.innerHTML = `
    <div class="dungeon board-game">
      <div class="game-toolbar">
        <div class="dungeon-floors" role="tablist" aria-label="Floors"></div>
        <header class="dungeon-floor-head" aria-label="Current floor"></header>
        <div class="coach" aria-live="polite"></div>
        <button type="button" class="info-btn" aria-haspopup="dialog" aria-label="How to play, stars and tips" title="How to play, stars and tips">ⓘ</button>
        <button type="button" class="side-toggle" aria-expanded="true">Hide side panel</button>
      </div>
      <div class="dungeon-main board-main">
        <div class="board-wrap dungeon-board-wrap">
          <div class="board dungeon-board"></div>
          <div class="hud dungeon-hud"></div>
        </div>
        <div class="split-divider" role="separator" tabindex="0" aria-orientation="vertical" aria-label="Resize game view and side panel" aria-valuemin="32" aria-valuemax="82" aria-valuenow="70" title="Drag to resize panels · double-click to reset"><span class="split-grip" aria-hidden="true"></span></div>
        <div class="dungeon-side board-side">
          <div class="dungeon-choice" hidden>
            <b>🧪 Potion found!</b>
            <span>Heal one heart now, or save it for a scarier room?</span>
            <div class="dungeon-choice-btns">
              <button type="button" data-act="potion-heal">❤️ Heal now</button>
              <button type="button" data-act="potion-save">🎒 Save for later</button>
            </div>
          </div>
          <div class="debug-row dungeon-actions">
            <button type="button" data-act="wait">⏳ Wait</button>
            <button type="button" data-act="undo">↩ Undo</button>
            <button type="button" data-act="use-potion">🧪 Use potion</button>
            <button type="button" data-act="restart">↺ Restart</button>
            <button type="button" data-act="next" hidden>▶ Next floor</button>
            <button type="button" data-act="replay" hidden>↺ Replay floor</button>
            <button type="button" data-act="first" hidden>▶ Back to floor 1</button>
          </div>
        </div>
      </div>
      <div class="info-modal" hidden role="dialog" aria-modal="true" aria-label="Dungeon Crawler help">
        <div class="info-backdrop" data-info-close></div>
        <div class="info-card">
          <div class="info-head"><strong>Dungeon Crawler</strong><button type="button" class="info-close" data-info-close aria-label="Close help">✕</button></div>
          <p class="info-stats" aria-live="polite"></p>
            <section class="rule-card dungeon-rules" aria-label="Dungeon Crawler rules">
              <h4><span class="rule-card-icon" aria-hidden="true">⚔️</span>How it works</h4>
              <div class="info-row"><span class="info-key">Move</span><span>Tap a glowing square (or arrow/WASD keys). Monsters move after you.</span></div>
              <div class="info-row"><span class="info-key">🔴 Red</span><span>Danger — end your turn there and a monster hits you.</span></div>
              <div class="info-row"><span class="info-key">💀 Skeleton</span><span>Chases you. Two hits to beat — one with the sword.</span></div>
              <div class="info-row"><span class="info-key">🟢 Slime</span><span>Patrols its line back and forth. One hit.</span></div>
              <div class="info-row"><span class="info-key">🗡️ Sword</span><span>Attacks hit twice as hard.</span></div>
              <div class="info-row"><span class="info-key">🛡️ Shield</span><span>Blocks one hit, then it's gone.</span></div>
              <div class="info-row"><span class="info-key">🧪 Potion</span><span>Heal now or save it. Using a saved one takes a turn.</span></div>
              <div class="info-row"><span class="info-key">⚠️ Spikes</span><span>End a turn on them and you lose a heart. Monsters won't step on them.</span></div>
              <div class="info-row"><span class="info-key">🔑 Key</span><span>Opens the door and the exit.</span></div>
            </section>
            <section class="rule-card dungeon-stars" aria-label="Dungeon Crawler stars">
              <h4><span class="rule-card-icon" aria-hidden="true">★</span>Stars</h4>
              <div class="info-row dungeon-par-note"></div>
              <div class="star-row"><span class="star-mark">★</span><span>Escape the floor</span></div>
              <div class="star-row"><span class="star-mark">★★</span><span>Escape within Escape par + 4 moves</span></div>
              <div class="star-row"><span class="star-mark">★★★</span><span>Perfect run: Perfect-run moves or fewer, every gold coin, no damage</span></div>
              <div class="info-row"><span class="info-key">🎯 Best</span><span>Fewest moves on each floor. Undo is free and unlimited.</span></div>
            </section>
            <section class="rule-card" aria-label="Dungeon Crawler keys">
              <h4><span class="rule-card-icon" aria-hidden="true">⌨️</span>Keys</h4>
              <div class="info-row"><span class="info-key">Arrows / WASD</span><span>Move or attack.</span></div>
              <div class="info-row"><span class="info-key">Space</span><span>Wait a turn.</span></div>
              <div class="info-row"><span class="info-key">U</span><span>Undo (free, unlimited).</span></div>
            </section>
          <p class="info-autosave">Progress saves automatically for named players. Guests chase a session best.</p>
        </div>
      </div>
    </div>`;

  const $ = sel => root.querySelector(sel);

  function startFloor(index) {
    floorIndex = index;
    state = createState(floor());
    history = [];
    winInfo = null;
    render();
  }

  function coachText() {
    const f = floor();
    const p = parseFloor(f);
    const ev = state.lastEvents;
    if (state.status === 'escaped') {
      const stars = starCount(f, state);
      const bestText = winInfo
        ? winInfo.newBest
          ? winInfo.prevBest
            ? ` <b>New best!</b> Beat your ${winInfo.prevBest.moves}-move best` +
              (state.moves < winInfo.prevBest.moves
                ? ` by ${winInfo.prevBest.moves - state.moves}.` : '.')
            : ' <b>First best on the board!</b>'
          : winInfo.prevBest && state.moves === winInfo.prevBest.moves
            ? ` Tied your ${winInfo.prevBest.moves}-move best.`
            : winInfo.prevBest
              ? ` ${state.moves - winInfo.prevBest.moves} over your ${winInfo.prevBest.moves}-move best.`
              : ''
        : '';
      const finalFloor = floorIndex === FLOORS.length - 1;
      return (finalFloor ? `<b>You escaped the dungeon!</b> ` : `<b>Escaped ${f.name}!</b> `) + `${state.moves} moves (par ${f.par}), ` +
        `${state.goldTaken}/${p.gold.length} gold, ${state.damageTaken} damage — ` +
        `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}.${bestText}` +
        (floorIndex < FLOORS.length - 1
          ? ' Next floor when you are ready.'
          : ' Replay this floor for perfect stars, or head back to floor 1.');
    }
    if (state.status === 'dead')
      return `<b>The dungeon wins this time.</b> No shame — <b>Undo</b> takes back ` +
        `the last move, or <b>Restart</b> the floor. Red squares are where monsters hit.`;
    if (state.pendingPotion)
      return `<b>Potion!</b> Heal one heart now, or save it and use it later ` +
        `with the Use potion button. Monsters wait while you choose.`;
    if (ev.includes('spikes') && ev.includes('hurt'))
      return `<b>Spikes!</b> Ending a turn on them costs a heart. ` +
        `${state.hp} heart${state.hp === 1 ? '' : 's'} left — step off, don't wait there.`;
    if (ev.includes('spikes') && ev.includes('shield-block'))
      return `<b>Shield blocked the spikes!</b> It's gone now — don't end another turn on them.`;
    if (ev.includes('shield-block'))
      return `<b>Shield blocked the hit!</b> It's gone now — mind the red squares.`;
    if (ev.includes('hurt'))
      return `<b>Ouch — a monster hit you.</b> ${state.hp} heart${state.hp === 1 ? '' : 's'} left. ` +
        `Don't end a turn on a red square. Undo is free.`;
    if (ev.includes('kill')) return `<b>Monster down!</b> Keep moving — the others still hunt.`;
    if (ev.includes('attack'))
      return `<b>Hit!</b> The skeleton is cracked — one more hit finishes it` +
        `${state.hasSword ? '' : ' (a sword would do it in one)'}. It may hit back if you stay beside it.`;
    if (ev.includes('key'))
      return `<b>Got the key!</b> Now reach the glowing exit` +
        `${p.gold.length && state.goldTaken < p.gold.length ? ' — or grab the gold first, if you dare' : ''}.`;
    if (ev.includes('sword'))
      return `<b>Sword in hand!</b> Now one hit beats a skeleton. Bump a monster to attack.`;
    if (ev.includes('shield'))
      return `<b>Shield up!</b> The next hit that lands on you is blocked.`;
    if (ev.includes('gold'))
      return `<b>Gold!</b> ${state.goldTaken}/${p.gold.length} coins. Perfect stars need every coin.`;
    if (ev.includes('potion-heal')) return `<b>Healed.</b> ${state.hp} hearts. Onward.`;
    if (ev.includes('potion-save'))
      return `<b>Potion saved</b> (${state.savedPotions} in your pack). Use it any turn — it counts as your move.`;
    if (state.moves === 0) {
      const rec = record();
      if (floorIndex === 0)
        return `Tap a glowing square. Grab the <b>key</b>, don't end a turn on ` +
          `<b>red squares</b>, reach the exit.`;
      return `${f.blurb}`;
    }
    const danger = dangerSquares(state).has(state.hero.x + ',' + state.hero.y);
    if (p.spikes.has(state.hero.x + ',' + state.hero.y))
      return `<b>You are standing on spikes!</b> Every turn you end here costs a heart — step off.`;
    if (danger)
      return `<b>You are standing in danger!</b> Move away, attack, or take the hit — ` +
        `waiting here means a monster connects.`;
    if (!state.hasKey)
      return `<b>Find the key.</b> Skeletons step toward you each turn; slimes patrol. ` +
        `Red squares show where hits land.`;
    return `<b>Key in hand — escape!</b> ${state.goldTaken}/${p.gold.length} gold. ` +
      `Escape par ${f.par} moves; you are at ${state.moves}.`;
  }

  function cellContent(x, y) {
    const p = parseFloor(floor());
    const parts = [];
    if (isWall(p, x, y)) return `<span class="dungeon-sprite">${SPRITES.wall}</span>`;
    if (p.spikes.has(x + ',' + y))
      parts.push(`<span class="dungeon-sprite dungeon-spikes">${SPRITES.spikes}</span>`);
    if (isDoor(p, x, y))
      parts.push(`<span class="dungeon-sprite dungeon-door${state.hasKey ? ' open' : ''}">${SPRITES.door}</span>`);
    if (x === p.exit.x && y === p.exit.y)
      parts.push(`<span class="dungeon-sprite dungeon-exit${state.hasKey ? ' open' : ''}">${SPRITES.exit}</span>`);
    if (p.key && x === p.key.x && y === p.key.y && !state.hasKey)
      parts.push(`<span class="dungeon-sprite dungeon-pickup">${SPRITES.key}</span>`);
    if (p.sword && x === p.sword.x && y === p.sword.y && !state.hasSword)
      parts.push(`<span class="dungeon-sprite dungeon-pickup">${SPRITES.sword}</span>`);
    if (p.shield && x === p.shield.x && y === p.shield.y && !state.hasShield)
      parts.push(`<span class="dungeon-sprite dungeon-pickup">${SPRITES.shield}</span>`);
    p.gold.forEach((g, i) => {
      if (x === g.x && y === g.y && !(state.goldMask & (1 << i)))
        parts.push(`<span class="dungeon-sprite dungeon-pickup dungeon-gold">${SPRITES.gold}</span>`);
    });
    p.potions.forEach((g, i) => {
      if (x === g.x && y === g.y && !(state.potionMask & (1 << i)))
        parts.push(`<span class="dungeon-sprite dungeon-pickup">${SPRITES.potion}</span>`);
    });
    const e = enemyAt(state, x, y);
    if (e)
      parts.push(`<span class="dungeon-sprite dungeon-enemy dungeon-${e.kind}` +
        `${e.kind === 'skeleton' && e.hp === 1 ? ' cracked' : ''}">` +
        `${SPRITES[e.kind]}${e.kind === 'skeleton' ? `<span class="dungeon-enemy-hp">${'♥'.repeat(e.hp)}</span>` : ''}</span>`);
    if (x === state.hero.x && y === state.hero.y)
      parts.push(`<span class="dungeon-sprite dungeon-hero` +
        `${state.lastEvents.includes('hurt') ? ' hurt' : ''}` +
        `${state.lastEvents.includes('gold') ? ' got-gold' : ''}">` +
        `${SPRITES.hero}${state.hasShield ? '<span class="dungeon-hero-shield">🛡️</span>' : ''}` +
        `${state.hasSword ? '<span class="dungeon-hero-sword">🗡️</span>' : ''}</span>`);
    return parts.join('');
  }

  function cellLabel(x, y, action) {
    const p = parseFloor(floor());
    const bits = [`Row ${y + 1}, column ${x + 1}`];
    if (isWall(p, x, y)) bits.push('wall');
    else if (x === state.hero.x && y === state.hero.y) bits.push('you are here');
    else {
      const e = enemyAt(state, x, y);
      if (e) bits.push(e.kind === 'skeleton'
        ? `skeleton, ${e.hp} hit${e.hp === 1 ? '' : 's'} left` : 'slime');
      if (x === p.exit.x && y === p.exit.y)
        bits.push(state.hasKey ? 'exit, open' : 'exit, locked — needs the key');
      if (p.spikes.has(x + ',' + y))
      parts.push(`<span class="dungeon-sprite dungeon-spikes">${SPRITES.spikes}</span>`);
    if (isDoor(p, x, y)) bits.push(state.hasKey ? 'door, open' : 'locked door');
      if (p.key && x === p.key.x && y === p.key.y && !state.hasKey) bits.push('key');
      if (p.sword && x === p.sword.x && y === p.sword.y && !state.hasSword) bits.push('sword');
      if (p.shield && x === p.shield.x && y === p.shield.y && !state.hasShield) bits.push('shield');
      p.gold.forEach((g, i) => {
        if (x === g.x && y === g.y && !(state.goldMask & (1 << i))) bits.push('gold');
      });
      p.potions.forEach((g, i) => {
        if (x === g.x && y === g.y && !(state.potionMask & (1 << i))) bits.push('potion');
      });
      if (parseFloor(floor()).spikes.has(x + ',' + y)) bits.push('spikes — end a turn here and lose a heart');
      else if (dangerSquares(state).has(x + ',' + y)) bits.push('danger square');
    }
    if (action) bits.push(action.type === 'attack' ? 'tap to attack' : 'tap to move here');
    return bits.join(', ');
  }

  function render() {
    if (winInfo && winInfo.playerKey !== ((hooks.playerKey && hooks.playerKey()) || 'guest'))
      winInfo = null;
    const f = floor();
    const p = parseFloor(f);
    const tabs = $('.dungeon-floors');
    tabs.innerHTML = '';
    FLOORS.forEach((fl, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'level-tab' + (i === floorIndex ? ' active' : '');
      const st = hooks.getStars(fl.id);
      b.innerHTML = `<span class="lane-main">${fl.name}${st ? ' ' + '★'.repeat(st) : ''}</span>`;
      b.title = `${fl.blurb} Escape par ${fl.par}. Perfect run ${fl.perfectPar}.`;
      b.setAttribute('aria-label',
        `${fl.name}, escape par ${fl.par}, perfect run ${fl.perfectPar}`);
      b.onclick = () => { hooks.beep('tap'); startFloor(i); };
      tabs.appendChild(b);
    });
    if (floorIndex !== lastTabFloor) {
      lastTabFloor = floorIndex;
      const active = tabs.querySelector('.level-tab.active');
      if (active) tabs.scrollLeft = Math.max(0,
        active.offsetLeft - tabs.clientWidth / 2 + active.offsetWidth / 2);
    }
    $('.dungeon-floor-head').innerHTML =
      `<div class="dungeon-floor-title">` +
      `<span class="dungeon-floor-kicker">Floor ${floorIndex + 1} of ${FLOORS.length}</span>` +
      `<strong class="dungeon-floor-name">${f.name}</strong></div>` +
      `<span class="dungeon-floor-meta" title="Escape par ${f.par} moves · Perfect run ${f.perfectPar} moves + all gold + no damage">` +
      `Par ${f.par} · Perfect ${f.perfectPar}</span>`;
    $('.coach').innerHTML = coachText();
    const parNote = $('.dungeon-par-note');
    if (parNote) parNote.innerHTML =
      `<span class="info-key">Escape par ${f.par}</span><span>Escape in ${f.par} moves.</span>` +
      `<span class="info-key">Perfect run ${f.perfectPar}</span>` +
      `<span>${f.perfectPar} moves + all gold + no damage.</span>`;
    const rec = record();
    $('.dungeon-hud').innerHTML =
      `<span class="hud-chip dungeon-hearts" aria-label="${state.hp} of ${MAX_HP} hearts">` +
      `${'❤️'.repeat(state.hp)}${'🖤'.repeat(MAX_HP - state.hp)}</span>` +
      `<span class="hud-chip">Moves ${state.moves}</span>` +
      `<span class="hud-chip">🪙 ${state.goldTaken}/${p.gold.length}</span>` +
      `<span class="hud-chip">${state.hasKey ? '🔑 Key' : '🔒 No key'}</span>` +
      (state.hasSword ? '<span class="hud-chip">🗡️ Sword</span>' : '') +
      (state.hasShield ? '<span class="hud-chip">🛡️ Shield</span>' : '') +
      (state.savedPotions ? `<span class="hud-chip">🧪 ×${state.savedPotions}</span>` : '');
    $('.info-stats').innerHTML =
      `<b>${f.name}</b> · Escape par ${f.par} · Perfect run ${f.perfectPar} · ` +
      `${bestLabel()} ${rec?.best ? rec.best.moves + ' moves' : '—'} · ` +
      `Last ${rec?.last ? rec.last.moves + ' moves' : '—'}`;

    const boardEl = $('.dungeon-board');
    boardEl.innerHTML = '';
    boardEl.style.gridTemplateColumns = `repeat(${p.width}, minmax(0, 1fr))`;
    boardEl.setAttribute('role', 'group');
    boardEl.setAttribute('aria-label',
      `${f.name} dungeon board, ${p.width} by ${p.height}. ${state.hp} hearts, ` +
      `${state.moves} moves, ${state.hasKey ? 'key in hand' : 'key not yet found'}.`);
    const danger = dangerSquares(state, f);
    for (let y = 0; y < p.height; y++) {
      for (let x = 0; x < p.width; x++) {
        const action = actionFor(state, f, x, y);
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'dungeon-cell' +
          ((x + y) % 2 ? ' tile-b' : ' tile-a') +
          (isWall(p, x, y) ? ' wall' : '') +
          (p.spikes.has(x + ',' + y) ? ' spikes' : '') +
          (danger.has(x + ',' + y) && !isWall(p, x, y) ? ' danger' : '') +
          (action ? (action.type === 'attack' ? ' legal attack' : ' legal') : '') +
          (x === state.hero.x && y === state.hero.y ? ' hero-here' : '');
        b.innerHTML = cellContent(x, y);
        b.disabled = !action;
        b.setAttribute('aria-label', cellLabel(x, y, action));
        if (action) b.onclick = () => doAction(action);
        boardEl.appendChild(b);
      }
    }

    const wrap = $('.dungeon-board-wrap');
    // Board auto-size inputs (CSS): floor aspect, ~96px max tiles.
    wrap.style.setProperty('--board-ratio', String(p.width / p.height));
    wrap.style.setProperty('--board-max', `${p.width * 180}px`);
    wrap.classList.toggle('is-hurt', state.lastEvents.includes('hurt'));
    let overlay = wrap.querySelector('.win-overlay');
    if (state.status === 'escaped') {
      const stars = starCount(f, state);
      if (!overlay || overlay.dataset.stars !== String(stars)) {
        if (overlay) overlay.remove();
        overlay = document.createElement('div');
        overlay.className = 'win-overlay';
        overlay.dataset.stars = String(stars);
        overlay.setAttribute('aria-hidden', 'true');
        const colors = ['#ffd83d', '#ff8a2a', '#57e389', '#00d5ff', '#ff2e9a', '#fff3c9'];
        let confetti = '';
        for (let i = 0; i < 30; i++) {
          const left = (i * 37 + 5) % 100;
          const delay = ((i % 10) * 0.13).toFixed(2);
          const dur = (2.1 + (i % 5) * 0.35).toFixed(2);
          const drift = ((i * 53) % 81) - 40;
          const spin = 360 + (i % 4) * 180;
          const sizePx = 7 + (i % 3) * 3;
          confetti += `<span class="confetti" style="left:${left}%;width:${sizePx}px;` +
            `height:${i % 3 ? sizePx : sizePx * 2}px;background:${colors[i % colors.length]};` +
            `border-radius:${i % 4 ? '2px' : '50%'};animation-delay:${delay}s;` +
            `animation-duration:${dur}s;--drift:${drift}px;--spin:${spin}deg"></span>`;
        }
        overlay.innerHTML =
          `<div class="win-stars">` +
          [0, 1, 2].map(i =>
            `<span class="win-star${i < stars ? ' earned' : ''}" style="--d:${i * 0.18}s">${i < stars ? '★' : '☆'}</span>`).join('') +
          `</div><div class="win-title">Escaped!</div>` + confetti;
        wrap.appendChild(overlay);
      }
    } else if (overlay) overlay.remove();

    $('.dungeon-choice').hidden = !state.pendingPotion;
    const btn = act => root.querySelector(`[data-act="${act}"]`);
    const over = state.status !== 'playing';
    btn('wait').disabled = over || state.pendingPotion;
    btn('undo').disabled = !history.length;
    btn('use-potion').hidden = state.savedPotions <= 0;
    btn('use-potion').disabled = over || state.pendingPotion ||
      state.hp >= MAX_HP;
    btn('use-potion').textContent =
      `🧪 Use potion${state.savedPotions ? ` (${state.savedPotions})` : ''}`;
    btn('next').hidden = !(state.status === 'escaped' &&
      floorIndex < FLOORS.length - 1);
    const finalWin = state.status === 'escaped' &&
      floorIndex === FLOORS.length - 1;
    btn('replay').hidden = !finalWin;
    btn('first').hidden = !finalWin;
    if (reducedMotion()) state.lastEvents = [];
  }

  function doAction(action) {
    if (state.status !== 'playing') return;
    const before = state;
    const next = applyAction(state, floor(), action);
    if (next === before) return;
    // Illegal/no-op actions (blocked move, potion at full hearts)
    // return an unchanged clone: detect by moves + pending state.
    if (next.moves === before.moves &&
        next.pendingPotion === before.pendingPotion &&
        action.type !== 'potion-choice') return;
    history.push(before);
    state = next;
    const ev = state.lastEvents;
    if (state.status === 'escaped') {
      const result = {
        moves: state.moves, gold: state.goldTaken,
        damage: state.damageTaken, stars: starCount(floor(), state),
      };
      const prevBest = record()?.best || null;
      winInfo = {
        result, prevBest,
        playerKey: (hooks.playerKey && hooks.playerKey()) || 'guest',
        newBest: isBetterDungeon(result, prevBest),
      };
      const session = sessionRecords[sessionKey()] || {};
      session.last = result;
      if (isBetterDungeon(result, session.best)) session.best = result;
      sessionRecords[sessionKey()] = session;
      if (hooks.saveResult) hooks.saveResult(floor().id, result, isBetterDungeon);
      hooks.beep('win');
    } else if (state.status === 'dead') hooks.beep('bump');
    else if (ev.includes('hurt')) hooks.beep('bump');
    else if (ev.includes('kill') || ev.includes('key') ||
             ev.includes('sword') || ev.includes('shield')) hooks.beep('pop-on');
    else if (ev.includes('gold') || ev.includes('potion-found')) hooks.beep('hint');
    else if (ev.includes('attack')) hooks.beep('pop-off');
    else hooks.beep('tap');
    render();
  }

  root.querySelector('[data-act="wait"]').onclick = () =>
    doAction({ type: 'wait', dx: 0, dy: 0 });
  root.querySelector('[data-act="use-potion"]').onclick = () =>
    doAction({ type: 'use-potion' });
  root.querySelector('[data-act="potion-heal"]').onclick = () =>
    doAction({ type: 'potion-choice', choice: 'heal' });
  root.querySelector('[data-act="potion-save"]').onclick = () =>
    doAction({ type: 'potion-choice', choice: 'save' });
  root.querySelector('[data-act="undo"]').onclick = () => {
    if (!history.length) return;
    state = history.pop();
    winInfo = null;
    hooks.beep('tap');
    render();
  };
  root.querySelector('[data-act="restart"]').onclick = () => {
    hooks.beep('tap');
    startFloor(floorIndex);
  };
  root.querySelector('[data-act="next"]').onclick = () => {
    hooks.beep('tap');
    startFloor(Math.min(FLOORS.length - 1, floorIndex + 1));
  };
  root.querySelector('[data-act="replay"]').onclick = () => {
    hooks.beep('tap');
    startFloor(floorIndex);
  };
  root.querySelector('[data-act="first"]').onclick = () => {
    hooks.beep('tap');
    startFloor(0);
  };

  // Keyboard whenever Dungeon is the topmost visible window — no
  // click-in first; never hijack typing or another window's keys.
  function dungeonIsTopmost() {
    const win = root.closest('.window');
    if (!win || win.hidden) return false;
    const gate = win.querySelector('.player-gate');
    if (gate && !gate.hidden) return false;
    const z = el => parseInt(el.style.zIndex, 10) || 0;
    return [...document.querySelectorAll('.window')].every(other =>
      other === win || other.hidden || z(other) < z(win) ||
      (z(other) === z(win) && !other.classList.contains('focused')));
  }
  const KEY_DIRS = {
    ArrowUp: [0, -1], KeyW: [0, -1],
    ArrowDown: [0, 1], KeyS: [0, 1],
    ArrowLeft: [-1, 0], KeyA: [-1, 0],
    ArrowRight: [1, 0], KeyD: [1, 0],
  };
  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (!dungeonIsTopmost()) return;
    const el = e.target instanceof Element ? e.target : document.activeElement;
    if (el && (el.matches('input, textarea, select') || el.isContentEditable ||
        el.closest('.split-divider') || el.closest('.info-modal')))
      return;
    if (KEY_DIRS[e.code]) {
      e.preventDefault();
      const [dx, dy] = KEY_DIRS[e.code];
      doAction({ type: 'move', dx, dy });
    } else if (e.code === 'Space' || e.code === 'Period') {
      e.preventDefault();
      doAction({ type: 'wait', dx: 0, dy: 0 });
    } else if (e.code === 'KeyU') {
      root.querySelector('[data-act="undo"]').click();
    }
  });

  render();
  return { refresh: () => { lastTabFloor = -1; render(); } };
}
