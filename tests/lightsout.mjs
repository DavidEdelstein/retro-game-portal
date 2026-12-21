// Lights Out checks: generation is always solvable at lane difficulty,
// the solver's par is truly optimal, a hint tap always reduces the
// remaining optimal distance by one, and star rules match the UI text.
import {
  LANES, generatePuzzle, solveBoard, applyTap, affected,
  litCount, emptyBoard, starCount, isBetterLights
} from '../games/lightsout.js';

let failed = 0;
const check = (name, ok) => {
  console.log((ok ? 'ok   ' : 'FAIL ') + name);
  if (!ok) failed++;
};
// Deterministic RNG so failures reproduce.
function mulberry32(seed) {
  return () => {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// Flip rule: corner 3, edge 4, middle 5; double tap undoes.
check('corner flips 3, edge flips 4, middle flips 5',
  affected(5, 0).length === 3 && affected(5, 2).length === 4 &&
  affected(5, 12).length === 5);
{
  const b = applyTap(emptyBoard(4), 4, 5);
  check('tapping same lamp twice undoes it',
    litCount(applyTap(b, 4, 5)) === 0);
}
check('solved board has par 0',
  solveBoard(emptyBoard(5), 5).par === 0);
check('unsolvable board returns null (single corner lit on 5x5)',
  solveBoard([1, ...new Array(24).fill(0)], 5) === null);

// Every lane: generated puzzles solvable, not pre-solved, lit/par floors,
// solver taps actually solve, hint reduces optimal distance by exactly 1,
// and par is optimal (no shorter tap set solves — brute force for 3x3/4x4
// subsets up to par-1 is too big for 4x4, so verify via independent BFS
// distance on 3x3 and solution validity + hint descent on all lanes).
for (const lane of LANES) {
  const rng = mulberry32(1234 + lane.size * 100 + lane.minPar);
  let allOk = true, hintOk = true, floorsOk = true;
  for (let i = 0; i < 300; i++) {
    const { board, par } = generatePuzzle(lane, rng);
    if (litCount(board) < lane.minLit || par < lane.minPar) floorsOk = false;
    const solution = solveBoard(board, lane.size);
    if (!solution || solution.par !== par) { allOk = false; continue; }
    let b = board;
    for (const tap of solution.taps) b = applyTap(b, lane.size, tap);
    if (litCount(b) !== 0) allOk = false;
    // Hint descent: follow solver hints to the end in exactly par taps.
    let cur = board, steps = 0;
    while (litCount(cur) > 0 && steps <= par + 1) {
      const s = solveBoard(cur, lane.size);
      if (!s || !s.taps.length) { hintOk = false; break; }
      const before = s.par;
      cur = applyTap(cur, lane.size, s.taps[0]);
      steps++;
      const after = litCount(cur) === 0 ? 0 : solveBoard(cur, lane.size).par;
      if (after !== before - 1) hintOk = false;
    }
    if (steps !== par || litCount(cur) !== 0) hintOk = false;
  }
  check(`${lane.name} ${lane.size}x${lane.size}: 300 generated puzzles solvable, solver taps solve`,
    allOk);
  check(`${lane.name}: lit/par floors hold (minLit ${lane.minLit}, minPar ${lane.minPar})`,
    floorsOk);
  check(`${lane.name}: hint tap always cuts optimal distance by 1, solves in par`,
    hintOk);
}

// Optimality cross-check on 3x3 via BFS over all 512 boards.
{
  const size = 3, seen = new Map([[emptyBoard(size).join(''), 0]]);
  const queue = [emptyBoard(size)];
  while (queue.length) {
    const b = queue.shift();
    const d = seen.get(b.join(''));
    for (let i = 0; i < size * size; i++) {
      const next = applyTap(b, size, i);
      const key = next.join('');
      if (!seen.has(key)) { seen.set(key, d + 1); queue.push(next); }
    }
  }
  let optimal = true;
  for (const [key, dist] of seen) {
    const board = key.split('').map(Number);
    if (solveBoard(board, size).par !== dist) optimal = false;
  }
  check(`solver par matches BFS distance on all ${seen.size} reachable 3x3 boards`,
    optimal && seen.size === 512);
}

// Star rules exactly as written in the UI.
check('stars: par + no hints = 3', starCount(5, 5, 0) === 3 && starCount(4, 5, 0) === 3);
check('stars: par with hints = 2', starCount(5, 5, 1) === 2);
check('stars: par+3 = 2, par+4 = 1',
  starCount(8, 5, 0) === 2 && starCount(9, 5, 0) === 1);
// Beat-your-best: fewest moves, then fewest hints.
check('lights best: fewer moves wins, equal moves fewer hints wins',
  isBetterLights({ moves: 4, hints: 2 }, { moves: 5, hints: 0 }) &&
  isBetterLights({ moves: 5, hints: 0 }, { moves: 5, hints: 1 }) &&
  !isBetterLights({ moves: 5, hints: 1 }, { moves: 5, hints: 1 }) &&
  !isBetterLights({ moves: 6, hints: 0 }, { moves: 5, hints: 2 }) &&
  isBetterLights({ moves: 9, hints: 3 }, null));
check('lanes are Starter/Easy/Medium/Hard at 3/3/4/5',
  LANES.map(l => l.id).join(',') === 'starter,easy,medium,hard' &&
  LANES.map(l => l.size).join(',') === '3,3,4,5');

if (failed) { console.error(failed + ' Lights Out checks failed'); process.exit(1); }
console.log('All Lights Out checks passed.');
