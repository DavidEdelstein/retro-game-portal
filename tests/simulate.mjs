// Verify every Rover level: intended solution wins, fits chip limit and
// repeat cap, and par matches the solution chip count.
import { LEVELS, simulate, flatten, isBetterRover } from '../games/rover.js';

let failures = 0;
for (const level of LEVELS) {
  const problems = [];
  const queue = level.solution;
  if (!queue) problems.push('no solution recorded');
  else {
    if (queue.length > level.limit)
      problems.push(`solution uses ${queue.length} chips, limit is ${level.limit}`);
    for (const item of queue) {
      if (typeof item !== 'string') {
        if (item.count > 6) problems.push(`repeat x${item.count} exceeds cap x6`);
        if (!item.body.length) problems.push('empty loop body');
      }
    }
    if (level.par > queue.length)
      problems.push(`par ${level.par} is under solution chips ${queue.length} (par unreachable by intended solution)`);
    const end = simulate(level, queue);
    if (end.status !== 'won')
      problems.push(`solution ends "${end.status}" at (${end.x},${end.y}) after ${end.tick} ticks`);
    if (end.bumps > 0) problems.push(`solution bumps ${end.bumps} time(s)`);
    const steps = flatten(queue).length;
    console.log(`${problems.length ? 'FAIL' : 'ok  '} ${level.name}: ${queue.length} chips (limit ${level.limit}, par ${level.par}), ${steps} commands, end=${end.status}`);
  }
  if (problems.length) {
    failures++;
    problems.forEach(p => console.log(`     - ${p}`));
  }
}
// Beat-your-best: stars, then chips, then bumps.
const bestChecks = [
  [{ stars: 3, chips: 9, bumps: 2 }, { stars: 2, chips: 4, bumps: 0 }, true],
  [{ stars: 2, chips: 4, bumps: 3 }, { stars: 2, chips: 5, bumps: 0 }, true],
  [{ stars: 2, chips: 5, bumps: 0 }, { stars: 2, chips: 5, bumps: 1 }, true],
  [{ stars: 2, chips: 5, bumps: 1 }, { stars: 2, chips: 5, bumps: 1 }, false],
  [{ stars: 1, chips: 3, bumps: 0 }, { stars: 2, chips: 9, bumps: 9 }, false],
  [{ stars: 1, chips: 9, bumps: 9 }, null, true],
];
for (const [result, best, want] of bestChecks) {
  const got = isBetterRover(result, best);
  console.log(`${got === want ? 'ok  ' : 'FAIL'} rover best ${JSON.stringify(result)} vs ${JSON.stringify(best)}`);
  if (got !== want) failures++;
}
if (failures) {
  console.error(`\n${failures} level(s) failed verification.`);
  process.exit(1);
}
console.log(`\nAll ${LEVELS.length} Rover levels verified: solutions win within chip limits and repeat cap.`);
