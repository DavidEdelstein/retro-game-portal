// Rover Commands — command blocks, step debugger, loops, sensors, memory.
// Pure level data + simulation are exported so tests can verify every level.

export const LABEL = {
  F: 'Forward', L: 'Turn left', R: 'Turn right',
  G: 'Grab cargo', P: 'Drop cargo',
  S: '◉ Sensor step', D: '▣ Read code', U: '▣ Use code'
};
const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
const col = (x, size, except) => {
  const w = [];
  for (let y = 0; y < size; y++) if (y !== except) w.push([x, y]);
  return w;
};
const rep = (count, body) => ({ repeat: true, count, body });

export const LEVELS = [
  {
    id: 'first-drive', name: 'First Drive', tier: 'Learn', size: 5,
    start: { x: 0, y: 2, dir: 1 }, goal: { x: 4, y: 2 }, walls: [],
    limit: 6, par: 4, tools: ['F', 'L', 'R'],
    coach: 'Drive to the star. Tap Forward once for each square, then press Run. Or press Step to move one command at a time.',
    hints: ['Count the squares between the rover and the star.',
      'The star is 4 squares away, all in a straight line.',
      'Skeleton: Forward, Forward, Forward, Forward.'],
    checkpoints: [[2, 2]],
    solution: ['F', 'F', 'F', 'F']
  },
  {
    id: 'wall-detour', name: 'Wall Detour', tier: 'Learn', size: 6,
    start: { x: 0, y: 4, dir: 1 }, goal: { x: 4, y: 4 }, walls: [[2, 4]],
    limit: 11, par: 10, tools: ['F', 'L', 'R'],
    coach: 'A wall blocks the road. Drive around it: go up, across, then back down to the star.',
    hints: ['Turn left to face up. Turn right to face right again.',
      'Dashed square: you should pass above the wall.',
      'Skeleton: Forward, Turn left, Forward, Turn right, Forward, Forward, Turn right, Forward, Turn left, Forward.'],
    checkpoints: [[2, 3]],
    solution: ['F', 'L', 'F', 'R', 'F', 'F', 'R', 'F', 'L', 'F']
  },
  {
    id: 'cargo', name: 'Cargo Delivery', tier: 'Learn', size: 7,
    start: { x: 0, y: 3, dir: 1 }, goal: { x: 6, y: 3 }, walls: [],
    cargo: { x: 2, y: 3 }, pad: { x: 5, y: 3 },
    limit: 10, par: 8, tools: ['F', 'L', 'R', 'G', 'P'],
    coach: 'Pick up the cargo 📦, drop it on the pad, then drive to the star. Grab works when you stand on the cargo.',
    hints: ['Order: drive to cargo, Grab, drive to pad, Drop, drive to star.',
      'The pad is 3 squares past the cargo.',
      'Skeleton: Forward, Forward, Grab, Forward, Forward, Forward, Drop, Forward.'],
    checkpoints: [[2, 3], [5, 3]],
    solution: ['F', 'F', 'G', 'F', 'F', 'F', 'P', 'F']
  },
  {
    id: 'switch-door', name: 'Switch + Door', tier: 'Learn', size: 7,
    start: { x: 0, y: 3, dir: 1 }, goal: { x: 6, y: 3 },
    walls: col(4, 7, 3), switch: { x: 2, y: 1 }, door: { x: 4, y: 3 },
    limit: 15, par: 14, tools: ['F', 'L', 'R'],
    coach: 'The door is locked. Drive over the switch ⚡ to open it, then go through to the star.',
    hints: ['The switch is up and to the right. The door only opens after you touch it.',
      'Dashed square: the switch. Get there first, then come back down to the door.',
      'Skeleton: Forward, Forward, Turn left, Forward, Forward, Turn right, Forward, Turn right, Forward, Forward, Turn left, Forward, Forward, Forward.'],
    checkpoints: [[2, 1]],
    solution: ['F', 'F', 'L', 'F', 'F', 'R', 'F', 'R', 'F', 'F', 'L', 'F', 'F', 'F']
  },
  {
    id: 'corridor', name: 'Corridor', tier: 'Loops', size: 8,
    start: { x: 0, y: 2, dir: 1 }, goal: { x: 7, y: 2 }, walls: [],
    limit: 4, par: 2, tools: ['F', 'L', 'R', 'LOOP'],
    coach: 'New chip: Repeat. 7 squares to the star, only 4 chips. Put commands inside a Repeat and they run again and again.',
    hints: ['Count first: 7 squares, 4 chips. One loop pass moving 2 squares, repeated 3 times, is 6 — plus one single Forward makes 7.',
      'Dashed squares are where you should be after each loop pass.',
      'Skeleton: Forward, then Repeat ×3 with [Forward, Forward] inside.'],
    checkpoints: [[3, 2], [5, 2]],
    solution: ['F', rep(3, ['F', 'F'])]
  },
  {
    id: 'square-patrol', name: 'Square Patrol', tier: 'Loops', size: 6,
    start: { x: 1, y: 4, dir: 1 }, stars: [[4, 4], [4, 1], [1, 1], [1, 4]], walls: [],
    limit: 6, par: 5, tools: ['F', 'L', 'R', 'LOOP'],
    coach: 'Collect all 4 stars. Every side of the square is the same pattern — that pattern is your loop.',
    hints: ['One side is: Forward, Forward, Forward, Turn left. That side is the repeating unit.',
      'A loop pass should end on a star, facing along the next side.',
      'Skeleton: Repeat ×3 with [Forward, Forward, Forward, Turn left], then one last side outside the loop.'],
    checkpoints: [[4, 4], [4, 1]],
    solution: [rep(3, ['F', 'F', 'F', 'L']), 'F', 'F', 'F', 'L']
  },
  {
    id: 'staircase', name: 'Staircase', tier: 'Loops', size: 7,
    start: { x: 0, y: 6, dir: 1 }, goal: { x: 6, y: 0 },
    walls: [[2, 6], [4, 4], [6, 2]],
    limit: 6, par: 1, tools: ['F', 'L', 'R', 'LOOP'],
    coach: 'Up and right all the way to the star. Find the one stair that repeats, and match the repeat count to it.',
    hints: ['One stair moves you 1 right and 1 up, ending facing right again. Start to star is 6 right and 6 up — so six stairs.',
      'Dashed squares: after 2 stairs you should be at the first, after 4 at the second.',
      'Skeleton: Repeat ×6 with [Forward, Turn left, Forward, Turn right] inside. One chip, whole staircase.'],
    checkpoints: [[2, 4], [4, 2]],
    solution: [rep(6, ['F', 'L', 'F', 'R'])]
  },
  {
    id: 'wall-ahead', name: 'Wall Ahead', tier: 'Sensors', size: 6,
    start: { x: 0, y: 3, dir: 1 }, goal: { x: 2, y: 0 }, walls: [[3, 3]],
    limit: 3, par: 1, tools: ['F', 'L', 'R', 'S', 'LOOP'],
    coach: 'New chip: Sensor step. Wall ahead? Turn instead of moving. Clear ahead? Move forward. One chip, and the board decides which.',
    hints: ['Put one Sensor step inside a Repeat and let the rover decide each tick.',
      'Count the ticks: 2 forward, 1 turn, 3 forward. Turns count as ticks.',
      'Skeleton: Repeat ×6 with [Sensor step] inside.'],
    checkpoints: [[2, 3]],
    solution: [rep(6, ['S'])]
  },
  {
    id: 'perimeter', name: 'Perimeter', tier: 'Sensors', size: 7,
    start: { x: 0, y: 6, dir: 1 }, goal: { x: 0, y: 0 },
    walls: [[2, 2], [3, 2], [4, 2], [2, 3], [4, 3], [2, 4], [3, 4], [4, 4]],
    limit: 5, par: 4, tools: ['F', 'L', 'R', 'S', 'LOOP'],
    coach: 'Drive the edge of the board to the far corner. No turn commands needed — the sensor turns at every wall. Repeat is capped at ×6, so compose segments.',
    hints: ['Count the whole trip: 6 forward, turn, 6, turn, 6. That is 20 sensor ticks.',
      'One Repeat holds at most 6 ticks here. 20 ticks needs more than one loop segment.',
      'Skeleton: Repeat ×6 [Sensor], Repeat ×6 [Sensor], Repeat ×6 [Sensor], Repeat ×2 [Sensor].'],
    checkpoints: [[6, 6], [6, 0]],
    solution: [rep(6, ['S']), rep(6, ['S']), rep(6, ['S']), rep(2, ['S'])]
  },
  {
    id: 'carry-code', name: 'Carry the Code', tier: 'Memory', size: 7,
    start: { x: 0, y: 3, dir: 1 }, goal: { x: 6, y: 3 },
    walls: col(4, 7, 3), terminals: [{ x: 2, y: 3, value: 7 }],
    gates: [{ x: 4, y: 3, code: 7 }],
    limit: 10, par: 8, tools: ['F', 'L', 'R', 'D', 'U', 'LOOP'],
    coach: 'New chips: Read code stores a number in the rover memory slot. Use code opens a gate if the stored number matches. Terminal first, gate second.',
    hints: ['Read only works standing on the terminal. Use only works facing the gate from right next to it.',
      'Dashed square: the terminal. Stop there, read, then continue.',
      'Skeleton: Forward, Forward, Read, Forward, Use, Forward, Forward, Forward.'],
    checkpoints: [[2, 3]],
    solution: ['F', 'F', 'D', 'F', 'U', 'F', 'F', 'F']
  },
  {
    id: 'two-codes', name: 'Two Codes', tier: 'Memory', size: 8,
    start: { x: 0, y: 3, dir: 1 }, goal: { x: 7, y: 3 },
    walls: col(3, 8, 3).concat(col(6, 8, 3)),
    terminals: [{ x: 1, y: 3, value: 3 }, { x: 4, y: 3, value: 8 }],
    gates: [{ x: 3, y: 3, code: 3 }, { x: 6, y: 3, code: 8 }],
    limit: 13, par: 11, tools: ['F', 'L', 'R', 'D', 'U', 'LOOP'],
    coach: 'One memory slot, two gates. Code 3 opens the first gate, code 8 the second. Reading 8 replaces 3 — so order is everything.',
    hints: ['You cannot carry both codes. Finish with 3 before you touch the 8 terminal.',
      'Each gate: stand next to it, facing it, Use code, then drive through.',
      'Skeleton: Forward, Read, Forward, Use, Forward, Forward, Read, Forward, Use, Forward, Forward.'],
    checkpoints: [[1, 3], [4, 3]],
    solution: ['F', 'D', 'F', 'U', 'F', 'F', 'D', 'F', 'U', 'F', 'F']
  },
  {
    id: 'full-mission', name: 'Full Mission', tier: 'Capstone', size: 8,
    start: { x: 0, y: 6, dir: 1 }, goal: { x: 7, y: 3 },
    walls: [[4, 6], [5, 6], [6, 6], [7, 6]].concat(col(5, 8, 3)),
    terminals: [{ x: 3, y: 3, value: 5 }], gates: [{ x: 5, y: 3, code: 5 }],
    limit: 6, par: 5, tools: ['F', 'L', 'R', 'S', 'D', 'U', 'LOOP'],
    coach: 'Three segments, 6 chips. Sensor segment to the terminal, read the code, loop segment through the gate. Compose — no single mega-loop fits.',
    hints: ['Segment 1: a Repeat of Sensor steps drives east, turns at the wall, heads north. Count ticks to one square below the terminal.',
      'Segment 2: one Forward onto the terminal, Read, turn right. Segment 3 is one small loop with Use inside it.',
      'Skeleton: Repeat ×6 [Sensor], Forward, Read, Turn right, Repeat ×2 [Forward, Use, Forward].'],
    checkpoints: [[3, 4], [3, 3]],
    solution: [rep(6, ['S']), 'F', 'D', 'R', rep(2, ['F', 'U', 'F'])]
  }
];

export function flatten(queue) {
  const steps = [];
  queue.forEach((item, top) => {
    if (typeof item === 'string') steps.push({ cmd: item, top, inner: -1 });
    else for (let r = 0; r < item.count; r++)
      item.body.forEach((cmd, inner) => steps.push({ cmd, top, inner }));
  });
  return steps;
}

export function initialState(level) {
  const s = {
    x: level.start.x, y: level.start.y, dir: level.start.dir,
    memory: null, openGates: [], doorOpen: false,
    carrying: false, cargoDelivered: false,
    cargoPos: level.cargo ? { ...level.cargo } : null,
    collected: [], status: 'ready', tick: 0, event: '',
    bumpTop: -1, bumpInner: -1, bumpX: -1, bumpY: -1, bumps: 0
  };
  collect(level, s);
  return s;
}
function collect(level, s) {
  if (level.stars) level.stars.forEach((st, i) => {
    if (st[0] === s.x && st[1] === s.y && !s.collected.includes(i)) s.collected.push(i);
  });
  if (level.switch && level.switch.x === s.x && level.switch.y === s.y) s.doorOpen = true;
}
function gateAt(level, x, y) {
  return (level.gates || []).find(g => g.x === x && g.y === y);
}
export function isWall(level, s, x, y) {
  if (x < 0 || y < 0 || x >= level.size || y >= level.size) return true;
  if ((level.walls || []).some(w => w[0] === x && w[1] === y)) return true;
  if (level.door && level.door.x === x && level.door.y === y && !s.doorOpen) return true;
  const g = gateAt(level, x, y);
  if (g && !s.openGates.includes(level.gates.indexOf(g))) return true;
  return false;
}
export function isWin(level, s) {
  if (level.stars) return s.collected.length >= level.stars.length;
  if (!(s.x === level.goal.x && s.y === level.goal.y)) return false;
  if (level.cargo && !s.cargoDelivered) return false;
  return true;
}

// Execute one flattened step. Returns true if execution should continue.
export function stepOnce(level, s, steps) {
  if (s.tick >= steps.length) return false;
  const step = steps[s.tick], cmd = step.cmd;
  let bumped = false;
  s.event = '';
  if (cmd === 'L') s.dir = (s.dir + 3) % 4;
  else if (cmd === 'R') s.dir = (s.dir + 1) % 4;
  else if (cmd === 'G') {
    if (s.cargoPos && s.cargoPos.x === s.x && s.cargoPos.y === s.y && !s.carrying) {
      s.carrying = true; s.cargoPos = null; s.event = 'Cargo grabbed.';
    } else s.event = 'Grab did nothing — no cargo here.';
  } else if (cmd === 'P') {
    if (s.carrying) {
      s.carrying = false; s.cargoPos = { x: s.x, y: s.y };
      if (level.pad && level.pad.x === s.x && level.pad.y === s.y) {
        s.cargoDelivered = true; s.event = 'Cargo delivered to the pad.';
      } else s.event = 'Cargo dropped.';
    } else s.event = 'Drop did nothing — not carrying cargo.';
  } else if (cmd === 'D') {
    const tm = (level.terminals || []).find(t => t.x === s.x && t.y === s.y);
    if (tm) { s.memory = tm.value; s.event = `Read code ${tm.value} into memory.`; }
    else s.event = 'Read did nothing — no terminal here.';
  } else if (cmd === 'U') {
    const gx = s.x + DX[s.dir], gy = s.y + DY[s.dir], g = gateAt(level, gx, gy);
    if (g && s.memory === g.code) {
      s.openGates.push(level.gates.indexOf(g));
      s.event = `Code ${g.code} matches — gate open.`;
    } else if (g) s.event = `Gate wants ${g.code}, memory holds ${s.memory === null ? 'nothing' : s.memory}.`;
    else s.event = 'Use did nothing — no gate in front.';
  } else if (cmd === 'S') {
    const ax = s.x + DX[s.dir], ay = s.y + DY[s.dir];
    if (isWall(level, s, ax, ay)) { s.dir = (s.dir + 3) % 4; s.event = 'Sensor: wall ahead, turn instead of moving.'; }
    else { s.x = ax; s.y = ay; collect(level, s); s.event = 'Sensor: clear ahead, move forward.'; }
  } else if (cmd === 'F') {
    const nx = s.x + DX[s.dir], ny = s.y + DY[s.dir];
    if (isWall(level, s, nx, ny)) {
      bumped = true; s.bumps++;
      s.bumpTop = step.top; s.bumpInner = step.inner; s.bumpX = nx; s.bumpY = ny;
    } else { s.x = nx; s.y = ny; collect(level, s); }
  }
  s.tick++;
  if (bumped) { s.status = 'bumped'; return false; }
  if (isWin(level, s)) { s.status = 'won'; return false; }
  if (s.tick >= steps.length) { s.status = 'finished'; return false; }
  s.status = 'stepping';
  return true;
}

export function simulate(level, queue) {
  const s = initialState(level);
  const steps = flatten(queue);
  let guard = 0;
  while (s.status === 'ready' || s.status === 'stepping') {
    if (!stepOnce(level, s, steps)) break;
    if (++guard > 500) break;
  }
  if (s.status === 'ready') s.status = steps.length ? s.status : 'finished';
  return s;
}

// ---------- UI ----------
// Graphics: inline SVG sprites (no external assets), layered per cell so the
// rover can stand on a pad/terminal/switch/star and both stay readable.
// Movement uses a FLIP-style WAAPI animation from the old rover rect, and
// turns animate rotation the short way around. Reduced motion disables both.
const ICON = {
  F: '➤', L: '↩', R: '↪', G: '✋', P: '⬇',
  S: '◉', D: '▣', U: '🔑'
};
// Control category per command, for saturated color-coding in styles.css.
const CAT = {
  F: 'move', L: 'move', R: 'move', G: 'cargo', P: 'cargo',
  S: 'sensor', D: 'memory', U: 'memory'
};
const DIR_NAME = ['up', 'right', 'down', 'left'];
const angleFor = dir => (dir - 1) * 90; // sprite nose points right (dir 1)
const labelText = cmd => LABEL[cmd].replace(/^[◉▣]\s*/, '');
const reducedMotion = () =>
  typeof matchMedia === 'function' &&
  matchMedia('(prefers-reduced-motion: reduce)').matches;

const sprite = (cls, inner) =>
  `<span class="sprite ${cls}" aria-hidden="true">` +
  `<svg viewBox="0 0 64 64" focusable="false">${inner}</svg></span>`;

const wallSVG = () => sprite('sprite-wall', `
  <polygon points="10,20 22,9 56,9 44,20" fill="#ff7ec2" stroke="#5c0f42" stroke-width="2" stroke-linejoin="round"/>
  <polygon points="44,20 56,9 56,45 44,56" fill="#8a1496" stroke="#5c0f42" stroke-width="2" stroke-linejoin="round"/>
  <rect x="10" y="20" width="34" height="36" fill="#d61c8f" stroke="#5c0f42" stroke-width="2"/>
  <rect x="15" y="25" width="24" height="12" rx="2" fill="#b3126e" stroke="#ffd9f2" stroke-width="1.4"/>
  <line x1="18" y1="29" x2="36" y2="29" stroke="#ffd9f2" stroke-width="2" stroke-linecap="round"/>
  <line x1="18" y1="33.5" x2="36" y2="33.5" stroke="#ffd9f2" stroke-width="2" stroke-linecap="round"/>
  <polygon points="10,48 17,48 13,56 10,56" fill="#ffd83d"/>
  <polygon points="21,48 28,48 24,56 17,56" fill="#3d0a72"/>
  <polygon points="32,48 39,48 35,56 28,56" fill="#ffd83d"/>
  <polygon points="43,48 44,48 44,56 39,56" fill="#3d0a72"/>
  <circle cx="14" cy="23.5" r="1.8" fill="#ffe9fb"/><circle cx="40" cy="23.5" r="1.8" fill="#ffe9fb"/>
  <circle cx="50" cy="14" r="1.8" fill="#ffd9f2"/><circle cx="50" cy="42" r="1.8" fill="#ffd9f2"/>`);

const starSVG = () => sprite('sprite-star', `
  <polygon points="32,7 38.6,24.6 57,25.2 42.4,36.4 47.4,54 32,44 16.6,54 21.6,36.4 7,25.2 25.4,24.6"
    fill="#ffd83d" stroke="#e07b00" stroke-width="2.6" stroke-linejoin="round"/>
  <polygon points="32,16 35.8,26.4 46.6,26.8 38,33.2 41,43.6 32,37.6 23,43.6 26,33.2 17.4,26.8 28.2,26.4"
    fill="#ffe98a"/>
  <circle cx="28" cy="27" r="3" fill="#fff7d6"/>`);

const crateSVG = (cls = 'sprite-cargo') => sprite(cls, `
  <rect x="13" y="15" width="38" height="38" rx="3" fill="#ff9a3d" stroke="#7a3a00" stroke-width="2.6"/>
  <rect x="13" y="15" width="38" height="9" fill="#ffb03a" stroke="#7a3a00" stroke-width="2"/>
  <line x1="15" y1="26" x2="49" y2="51" stroke="#b35c00" stroke-width="4" stroke-linecap="round"/>
  <line x1="49" y1="26" x2="15" y2="51" stroke="#b35c00" stroke-width="4" stroke-linecap="round"/>
  <rect x="26" y="33" width="12" height="9" rx="1.5" fill="#fff3d6" stroke="#7a3a00" stroke-width="1.6"/>
  <circle cx="17.5" cy="19.5" r="1.8" fill="#7a3a00"/><circle cx="46.5" cy="19.5" r="1.8" fill="#7a3a00"/>
  <circle cx="17.5" cy="48.5" r="1.8" fill="#7a3a00"/><circle cx="46.5" cy="48.5" r="1.8" fill="#7a3a00"/>`);

const padSVG = delivered => sprite('sprite-pad' + (delivered ? ' delivered' : ''), `
  <g class="pad-rings" fill="none">
    <circle cx="32" cy="32" r="24" stroke="${delivered ? '#00e5b0' : '#ffb03a'}" stroke-width="3.4" stroke-dasharray="9 6"/>
    <circle cx="32" cy="32" r="16" stroke="#00d5ff" stroke-width="3"/>
    <circle cx="32" cy="32" r="8.5" stroke="${delivered ? '#00e5b0' : '#ff8a2a'}" stroke-width="3"/>
  </g>
  <circle cx="32" cy="32" r="3.4" fill="#ffe9fb"/>
  <path d="M6 16 V6 H16 M48 6 H58 V16 M58 48 V58 H48 M16 58 H6 V48"
    fill="none" stroke="#b8f3ff" stroke-width="3" stroke-linecap="round"/>`);

const switchSVG = active => sprite('sprite-switch' + (active ? ' active' : ''), `
  <rect x="11" y="11" width="42" height="42" rx="8"
    fill="${active ? '#0a7a52' : '#5b21b6'}" stroke="${active ? '#7dffb0' : '#c39bff'}" stroke-width="2.6"/>
  <rect x="16" y="16" width="32" height="32" rx="6" fill="none"
    stroke="rgba(255,255,255,.45)" stroke-width="1.6" stroke-dasharray="4 4"/>
  <polygon class="bolt" points="36,14 22,36 30.5,36 27,51 43,29 34.5,29"
    fill="#ffe45e" stroke="#b8860b" stroke-width="2" stroke-linejoin="round"/>
  <circle cx="16" cy="16" r="2" fill="#ffe9fb"/><circle cx="48" cy="16" r="2" fill="#ffe9fb"/>
  <circle cx="16" cy="48" r="2" fill="#ffe9fb"/><circle cx="48" cy="48" r="2" fill="#ffe9fb"/>`);

const gateSVG = (code, open, isDoor) => {
  const bars = [19, 27, 35, 43].map(x =>
    `<rect x="${x - 2}" y="17" width="4.4" height="36" rx="2" fill="#ffd9e2" stroke="#7a0f2b" stroke-width="1.4"/>`).join('');
  const badge = isDoor
    ? (open
      ? `<circle cx="32" cy="32" r="10" fill="#00b88f" stroke="#eafff2" stroke-width="2.4"/>
         <path d="M26.5 32.5 L30.5 36.5 L38 27.5" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>`
      : `<path d="M26 30 v-4 a6 6 0 0 1 12 0 v4" fill="none" stroke="#ffe9fb" stroke-width="3.4"/>
         <rect x="23" y="30" width="18" height="15" rx="3" fill="#ffd83d" stroke="#7a4d00" stroke-width="2.2"/>
         <circle cx="32" cy="36" r="2.6" fill="#7a4d00"/><rect x="30.9" y="37" width="2.2" height="4.6" fill="#7a4d00"/>`)
    : `<circle cx="32" cy="13" r="9.5" fill="${open ? '#00b88f' : '#ffd83d'}" stroke="#3d0a72" stroke-width="2.4"/>
       <text x="32" y="18.5" text-anchor="middle" font-family="monospace" font-size="14" font-weight="900" fill="#2a0a52">${code}</text>`;
  return sprite('sprite-gate' + (open ? ' open' : ''), `
  <rect x="8" y="8" width="7" height="48" rx="2" fill="#8a1496" stroke="#3d0a72" stroke-width="2"/>
  <rect x="49" y="8" width="7" height="48" rx="2" fill="#8a1496" stroke="#3d0a72" stroke-width="2"/>
  <rect x="8" y="6" width="48" height="7" rx="2" fill="#d61c8f" stroke="#3d0a72" stroke-width="2"/>
  <g class="gate-bars"${open ? ' transform="translate(0 -34)" opacity="0.16"' : ''}>${bars}
    <rect x="15" y="31" width="34" height="4.6" rx="2" fill="#ff8fab" stroke="#7a0f2b" stroke-width="1.2"/></g>
  <circle cx="11.5" cy="11" r="2.4" fill="${open ? '#7dffb0' : '#ff4d6d'}" class="gate-lamp"/>
  <circle cx="52.5" cy="11" r="2.4" fill="${open ? '#7dffb0' : '#ff4d6d'}" class="gate-lamp"/>
  ${badge}
  ${open ? '<path d="M20 55 h24" stroke="#7dffb0" stroke-width="3" stroke-linecap="round" stroke-dasharray="5 4"/>' : ''}`);
};

const terminalSVG = value => sprite('sprite-term', `
  <rect x="10" y="9" width="44" height="38" rx="6" fill="#123a4d" stroke="#00d5ff" stroke-width="2.6"/>
  <rect x="15" y="14" width="34" height="28" rx="3" fill="#062a33"/>
  <line x1="15" y1="21" x2="49" y2="21" stroke="rgba(0,229,176,.35)" stroke-width="2"/>
  <line x1="15" y1="35" x2="49" y2="35" stroke="rgba(0,229,176,.35)" stroke-width="2"/>
  <text x="29" y="36" text-anchor="middle" font-family="monospace" font-size="21" font-weight="900" fill="#7dffb0">${value}</text>
  <rect class="term-cursor" x="40" y="29" width="6" height="9" fill="#00e5b0"/>
  <circle cx="51" cy="11" r="7.5" fill="#d61cda" stroke="#ffe9fb" stroke-width="2"/>
  <text x="51" y="15.5" text-anchor="middle" font-family="monospace" font-size="11" font-weight="900" fill="#fff">${value}</text>
  <rect x="27" y="47" width="10" height="6" fill="#2456e0"/>
  <rect x="19" y="53" width="26" height="5" rx="2.4" fill="#4dc9ff" stroke="#123a6b" stroke-width="1.6"/>`);

const checkpointSVG = () => sprite('sprite-check', `
  <rect x="7" y="7" width="50" height="50" rx="9" fill="none"
    stroke="#00d5ff" stroke-width="3" stroke-dasharray="8 6"/>
  <polygon points="32,20 42,32 32,44 22,32" fill="rgba(0,213,255,.25)"
    stroke="#b8f3ff" stroke-width="2.4" stroke-linejoin="round"/>`);

const bumpSVG = () => sprite('sprite-bump', `
  <circle cx="32" cy="32" r="25" fill="rgba(224,30,55,.18)" stroke="#ff2038" stroke-width="4"/>
  <path d="M22 22 L42 42 M42 22 L22 42" stroke="#ff2038" stroke-width="6" stroke-linecap="round"/>`);

// Top-down rover, nose/headlight pointing right; rotated by direction.
const roverSVG = carrying => `
  <svg viewBox="0 0 64 64" focusable="false" aria-hidden="true">
    <ellipse cx="31" cy="55" rx="21" ry="5" fill="rgba(5,0,25,.45)"/>
    <polygon points="54,25 64,32 54,39" fill="rgba(255,232,120,.55)"/>
    <rect x="11" y="10" width="37" height="10" rx="5" fill="#2a1650" stroke="#0b0620" stroke-width="2"/>
    <rect x="11" y="44" width="37" height="10" rx="5" fill="#2a1650" stroke="#0b0620" stroke-width="2"/>
    ${[17, 25, 33, 41].map(x =>
      `<line x1="${x}" y1="11.5" x2="${x}" y2="18.5" stroke="#00d5ff" stroke-width="2.6" stroke-linecap="round"/>
       <line x1="${x}" y1="45.5" x2="${x}" y2="52.5" stroke="#00d5ff" stroke-width="2.6" stroke-linecap="round"/>`).join('')}
    <rect x="14" y="18" width="34" height="28" rx="7" fill="#2ea8ff" stroke="#0b2a5e" stroke-width="2.6"/>
    <rect x="18" y="22" width="24" height="20" rx="5" fill="#7ed6ff" stroke="#0b2a5e" stroke-width="1.8"/>
    <line x1="21" y1="27" x2="34" y2="27" stroke="#2456e0" stroke-width="2" stroke-linecap="round"/>
    <line x1="21" y1="37" x2="34" y2="37" stroke="#2456e0" stroke-width="2" stroke-linecap="round"/>
    <polygon points="46,22 58,32 46,42" fill="#ff8a2a" stroke="#7a3a00" stroke-width="2.4" stroke-linejoin="round"/>
    <circle cx="51.5" cy="32" r="3.6" fill="#fffbe0" stroke="#e07b00" stroke-width="1.6"/>
    <circle cx="39" cy="32" r="6.4" fill="#ffffff" stroke="#0b2a5e" stroke-width="2.2"/>
    <circle cx="41.4" cy="32" r="3.1" fill="#22103d"/>
    <circle cx="42.6" cy="30.6" r="1.1" fill="#fff"/>
    <line x1="20" y1="21" x2="12" y2="8" stroke="#ffe9fb" stroke-width="2.6" stroke-linecap="round"/>
    <circle class="antenna-light" cx="11.5" cy="7" r="3.8" fill="#ff2e9a" stroke="#fff" stroke-width="1.6"/>
    <circle cx="18" cy="22" r="1.7" fill="#0b2a5e"/><circle cx="18" cy="42" r="1.7" fill="#0b2a5e"/>
    ${carrying ? `
    <g>
      <rect x="17" y="23" width="16" height="18" rx="2" fill="#ff9a3d" stroke="#7a3a00" stroke-width="2.2"/>
      <line x1="18.5" y1="24.5" x2="31.5" y2="39.5" stroke="#b35c00" stroke-width="2.6" stroke-linecap="round"/>
      <line x1="31.5" y1="24.5" x2="18.5" y2="39.5" stroke="#b35c00" stroke-width="2.6" stroke-linecap="round"/>
    </g>` : ''}
  </svg>`;

// Beat-your-best: more stars wins; equal stars, fewer chips; then
// fewer bumps.
export function isBetterRover(result, best) {
  if (!best) return true;
  if (result.stars !== best.stars) return result.stars > best.stars;
  if (result.chips !== best.chips) return result.chips < best.chips;
  return result.bumps < best.bumps;
}

export function mountRover(root, hooks) {
  // hooks: { getStars(levelId), getBest(levelId),
  //          saveResult(levelId, result, isBetter), playerKey(), beep(kind) }
  let levelIndex = 0;
  let queue = [], inLoop = false, repeatCount = 3, hintLevel = 0;
  let sim = initialState(LEVELS[0]);
  let timer = null;
  // Beat-your-best: session records per player+level (guest included,
  // never leaking across players); saved records come via hooks.
  const sessionRecords = {};
  let winInfo = null; // { result, prevBest, newBest } for the win coach
  let lastRender = null; // {level, tick, status} of previous render
  let lastTabLevel = -1;
  let roverAngle = angleFor(sim.dir); // cumulative, for shortest-way turns

  root.innerHTML = `
    <div class="rover board-game">
      <div class="game-toolbar">
        <div class="rover-levels" role="tablist" aria-label="Levels"></div>
        <div class="coach" aria-live="polite"></div>
        <button type="button" class="info-btn" aria-haspopup="dialog" aria-label="How to play, stars and tips" title="How to play, stars and tips">ⓘ</button>
        <button type="button" class="side-toggle" aria-expanded="true">Hide side panel</button>
      </div>
      <div class="rover-main board-main">
        <div class="board-wrap"><div class="board"></div>
          <div class="hud"></div></div>
        <div class="split-divider" role="separator" tabindex="0" aria-orientation="vertical" aria-label="Resize game view and side panel" aria-valuemin="32" aria-valuemax="82" aria-valuenow="68" title="Drag to resize panels · double-click to reset"><span class="split-grip" aria-hidden="true"></span></div>
        <div class="rover-side board-side">
          <div class="queue-label"></div>
          <div class="queue"></div>
          <div class="cmds"></div>
          <div class="loop-row"></div>
          <div class="debug-row">
            <button type="button" data-act="undo"><span aria-hidden="true">⟲</span> Undo</button>
            <button type="button" data-act="step" class="primary"><span aria-hidden="true">▸</span> Step</button>
            <button type="button" data-act="run">▶ Run</button>
            <button type="button" data-act="reset"><span aria-hidden="true">↺</span> Reset</button>
            <button type="button" data-act="hint">✦ Hint</button>
          </div>
        </div>
      </div>
      <div class="info-modal" hidden role="dialog" aria-modal="true" aria-label="Rover Commands help">
        <div class="info-backdrop" data-info-close></div>
        <div class="info-card">
          <div class="info-head"><strong>Rover Commands</strong><button type="button" class="info-close" data-info-close aria-label="Close help">✕</button></div>
          <p class="info-stats" aria-live="polite"></p>
            <div class="rule-card" aria-label="Rover stars">
              <h4><span class="rule-card-icon" aria-hidden="true">★</span>Stars</h4>
              <div class="star-row"><span class="star-mark">★</span><span>Finish the mission</span></div>
              <div class="star-row"><span class="star-mark">★★</span><span>Finish within par chips</span></div>
              <div class="star-row"><span class="star-mark">★★★</span><span>Par chips, no bumps</span></div>
            </div>
            <div class="rule-card game-note-card" aria-label="Rover reminders">
              <div class="info-row"><span class="info-key">↺ Reset</span><span>Keeps your program.</span></div>
              <div class="info-row"><span class="info-key">Red chip</span><span>The command that bumped.</span></div>
              <div class="info-row"><span class="info-key">🎯 Best</span><span>More stars, then fewer chips, then fewer bumps. Guests chase a session best.</span></div>
            </div>
          <p class="info-autosave">Progress saves automatically for named players. Guests chase a session best.</p>
        </div>
      </div>
    </div>`;

  const $ = sel => root.querySelector(sel);
  const level = () => LEVELS[levelIndex];
  const isGuest = () => !hooks.playerKey || hooks.playerKey() === 'guest';
  const sessionKey = (levelId = level().id) =>
    `${(hooks.playerKey && hooks.playerKey()) || 'guest'}|${levelId}`;
  function record(levelId = level().id) {
    const saved = hooks.getBest ? hooks.getBest(levelId) : null;
    return saved || sessionRecords[sessionKey(levelId)] || null;
  }
  const bestLabel = () => isGuest() ? 'Session best' : 'Your best';
  const resultText = r => r
    ? `${'★'.repeat(r.stars)} ${r.chips} chips · ${r.bumps} bump${r.bumps === 1 ? '' : 's'}`
    : '—';

  function stopAuto() { if (timer) { clearInterval(timer); timer = null; } }
  function resetWorld() { sim = initialState(level()); }
  function clearBump() { sim.bumpTop = -1; sim.bumpInner = -1; sim.bumpX = -1; sim.bumpY = -1; }

  function coachText() {
    const lv = level(), steps = flatten(queue);
    if (sim.status === 'won') {
      const stars = starCount();
      const bestText = winInfo
        ? winInfo.newBest
          ? winInfo.prevBest
            ? ` <b>New best!</b> Beat ${resultText(winInfo.prevBest)}.`
            : ' <b>First best on the board!</b>'
          : winInfo.prevBest
            ? ` Your best is still ${resultText(winInfo.prevBest)}.`
            : ''
        : '';
      return `<b>Mission complete</b> with ${queue.length} chips (par ${lv.par}) — ${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}${hintLevel ? `, using ${hintLevel} hint${hintLevel > 1 ? 's' : ''}` : ''}.${bestText} ${stars < 3 ? 'Try for par with no bumps for 3 stars.' : 'Clean program.'}`;
    }
    if (sim.status === 'bumped')
      return `<b class="bad">Bump.</b> The red command drove into the red-ringed square. Fix that command, press Reset, and step again.`;
    if (sim.status === 'finished')
      return `<b>Program ended, mission not complete.</b> ${sim.event || ''} Step through it and watch where it goes wrong, or tap Hint.`;
    if (inLoop)
      return `<b>You are inside the loop.</b> Commands you tap go inside the Repeat box and run ${queue[queue.length - 1].count} times total. Tap <b>Close loop</b> when the repeating pattern is done.`;
    if (hintLevel > 0 && sim.status === 'ready')
      return `<b>Hint ${hintLevel} of 3:</b> ${lv.hints[hintLevel - 1]}`;
    if (sim.status === 'stepping')
      return `<b>Tick ${sim.tick} of ${steps.length}.</b> ${sim.event || ''} Next: <b>${steps[sim.tick] ? LABEL[steps[sim.tick].cmd] : 'end'}</b>.`;
    return lv.coach;
  }
  function starCount() {
    if (queue.length <= level().par && sim.bumps === 0) return 3;
    if (queue.length <= level().par) return 2;
    return 1;
  }

  function render() {
    if (winInfo && winInfo.playerKey !== ((hooks.playerKey && hooks.playerKey()) || 'guest'))
      winInfo = null;
    const lv = level(), steps = flatten(queue);
    // A real executed step (not an edit/reset/level change) animates.
    const isStep = !!lastRender && lastRender.level === levelIndex &&
      sim.tick === lastRender.tick + 1;
    const prevAngle = roverAngle;
    const canonical = angleFor(sim.dir);
    if (((roverAngle - canonical) % 360 + 360) % 360 === 0) {
      // already facing this way; keep cumulative angle
    } else if (isStep) {
      let delta = ((canonical - roverAngle) % 360 + 540) % 360 - 180;
      roverAngle += delta; // shortest rotation
    } else roverAngle = canonical; // snap on reset / level change / edit

    // Level tabs
    const tabs = $('.rover-levels'); tabs.innerHTML = '';
    LEVELS.forEach((l, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'level-tab' + (i === levelIndex ? ' active' : '');
      const st = hooks.getStars(l.id);
      b.textContent = `${i + 1}. ${l.name}${st ? ' ' + '★'.repeat(st) : ''}`;
      const tabBest = record(l.id)?.best;
      b.title = l.tier + (tabBest ? ` · ${bestLabel()}: ${resultText(tabBest)}` : '');
      b.onclick = () => { stopAuto(); levelIndex = i; queue = []; inLoop = false; hintLevel = 0; winInfo = null; resetWorld(); render(); };
      tabs.appendChild(b);
    });
    if (levelIndex !== lastTabLevel) {
      lastTabLevel = levelIndex;
      const active = tabs.querySelector('.level-tab.active');
      if (active) tabs.scrollLeft = Math.max(0,
        active.offsetLeft - tabs.clientWidth / 2 + active.offsetWidth / 2);
    }
    $('.coach').innerHTML = coachText();
    const rec = record();
    $('.hud').innerHTML =
      `<span class="hud-chip">▦ Chips ${queue.length}/${lv.limit}</span>` +
      (lv.terminals ? `<span class="hud-chip">▣ Memory: ${sim.memory === null ? 'empty' : sim.memory}</span>` : '') +
      (lv.cargo ? `<span class="hud-chip">📦 Cargo: ${sim.cargoDelivered ? 'delivered' : sim.carrying ? 'carried' : 'waiting'}</span>` : '');
    $('.info-stats').innerHTML =
      `<b>${lv.name}</b> · Par ${lv.par} chips · ` +
      `${bestLabel()} ${resultText(rec?.best)} · Last ${resultText(rec?.last)}`;

    // Board (capture old rover rect first for FLIP movement)
    const board = $('.board');
    const boardWrap = $('.board-wrap');
    const oldRover = board.querySelector('.rover-overlay');
    const oldRect = oldRover ? oldRover.getBoundingClientRect() : null;
    board.innerHTML = '';
    board.style.gridTemplateColumns = `repeat(${lv.size}, minmax(0, 1fr))`;
    board.setAttribute('role', 'group');
    board.setAttribute('aria-label', `${lv.name} board, ${lv.size} by ${lv.size} squares`);
    boardWrap.classList.toggle('is-bumped', sim.status === 'bumped');
    // Board auto-size inputs (CSS): square ratio, ~120px max tiles.
    boardWrap.style.setProperty('--board-ratio', '1');
    boardWrap.style.setProperty('--board-max', `${lv.size * 220}px`);
    const bumpOffBoard = sim.status === 'bumped' &&
      (sim.bumpX < 0 || sim.bumpY < 0 || sim.bumpX >= lv.size || sim.bumpY >= lv.size);

    for (let y = 0; y < lv.size; y++) for (let x = 0; x < lv.size; x++) {
      const c = document.createElement('div');
      c.className = 'cell ' + ((x + y) % 2 ? 'tile-b' : 'tile-a');
      const layers = [], desc = [];
      if ((lv.walls || []).some(w => w[0] === x && w[1] === y)) {
        c.classList.add('wall'); layers.push(wallSVG()); desc.push('wall block');
      }
      if (hintLevel >= 2) (lv.checkpoints || []).forEach(p => {
        if (p[0] === x && p[1] === y) {
          c.classList.add('check'); layers.push(checkpointSVG()); desc.push('checkpoint marker');
        }
      });
      if (lv.pad && lv.pad.x === x && lv.pad.y === y) {
        c.classList.add('pad'); layers.push(padSVG(sim.cargoDelivered));
        desc.push(sim.cargoDelivered ? 'delivery pad, cargo delivered' : 'delivery pad');
      }
      if (lv.switch && lv.switch.x === x && lv.switch.y === y) {
        c.classList.add('switch'); if (sim.doorOpen) c.classList.add('active');
        layers.push(switchSVG(sim.doorOpen));
        desc.push(sim.doorOpen ? 'switch, pressed, door open' : 'switch, drive over it to open the door');
      }
      if (lv.door && lv.door.x === x && lv.door.y === y) {
        c.classList.add('gate'); if (sim.doorOpen) c.classList.add('open');
        layers.push(gateSVG(null, sim.doorOpen, true));
        desc.push(sim.doorOpen ? 'door, open' : 'door, locked');
      }
      (lv.terminals || []).forEach(tm => {
        if (tm.x === x && tm.y === y) {
          c.classList.add('term'); layers.push(terminalSVG(tm.value));
          desc.push(`terminal showing code ${tm.value}`);
        }
      });
      (lv.gates || []).forEach((g, gi) => {
        if (g.x === x && g.y === y) {
          const open = sim.openGates.includes(gi);
          c.classList.add('gate'); if (open) c.classList.add('open');
          layers.push(gateSVG(g.code, open, false));
          desc.push(`gate with code ${g.code}, ${open ? 'open' : 'closed'}`);
        }
      });
      if (lv.stars) lv.stars.forEach((st, i) => {
        if (st[0] === x && st[1] === y) {
          const got = sim.collected.includes(i);
          c.classList.add('goal'); if (got) c.classList.add('got');
          layers.push(starSVG()); desc.push(got ? 'star, collected' : 'star to collect');
        }
      });
      if (lv.goal && lv.goal.x === x && lv.goal.y === y) {
        c.classList.add('goal'); layers.push(starSVG()); desc.push('goal star');
      }
      if (sim.cargoPos && sim.cargoPos.x === x && sim.cargoPos.y === y) {
        c.classList.add('cargo'); layers.push(crateSVG()); desc.push('cargo crate');
      }
      if (sim.status === 'bumped' && sim.bumpX === x && sim.bumpY === y) {
        c.classList.add('bump-target'); layers.push(bumpSVG());
        desc.push('bump target: the rover drove into this square');
      }
      if (sim.x === x && sim.y === y) {
        c.classList.add('bot');
        if (bumpOffBoard) {
          c.classList.add('bump-target'); layers.push(bumpSVG());
          desc.push('the rover bumped the edge of the board here');
        }
        layers.push(
          `<span class="rover-overlay" aria-hidden="true">` +
          `<span class="rover-rot" style="transform: rotate(${roverAngle}deg)">` +
          roverSVG(sim.carrying) + `</span></span>`);
        desc.push(`rover facing ${DIR_NAME[sim.dir]}${sim.carrying ? ', carrying cargo' : ''}`);
      }
      c.innerHTML = layers.join('');
      const label = `Row ${y + 1}, column ${x + 1}: ${desc.length ? desc.join('; ') : 'empty square'}`;
      c.setAttribute('role', 'img');
      c.setAttribute('aria-label', label);
      c.title = label;
      board.appendChild(c);
    }

    // Movement / turn / bump animation (WAAPI; new nodes each render)
    const newRover = board.querySelector('.rover-overlay');
    const newRot = board.querySelector('.rover-rot');
    if (!reducedMotion() && isStep && newRover) {
      let moved = false;
      if (oldRect) {
        const r = newRover.getBoundingClientRect();
        const dx = oldRect.left - r.left, dy = oldRect.top - r.top;
        if (dx || dy) {
          moved = true;
          newRover.classList.add('is-moving');
          const anim = newRover.animate(
            [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0, 0)' }],
            { duration: 300, easing: 'cubic-bezier(.3,.7,.3,1)' });
          anim.onfinish = () => newRover.classList.remove('is-moving');
        }
      }
      if (newRot && roverAngle !== prevAngle) {
        newRot.animate(
          [{ transform: `rotate(${prevAngle}deg)` }, { transform: `rotate(${roverAngle}deg)` }],
          { duration: 280, easing: 'ease-in-out' });
      } else if (!moved && sim.status !== 'bumped') {
        // Grab / drop / read / use: a small action pop.
        newRover.animate(
          [{ transform: 'scale(1)' }, { transform: 'scale(1.1)' }, { transform: 'scale(1)' }],
          { duration: 260, easing: 'ease-out' });
      }
      if (sim.status === 'bumped' && (!lastRender || lastRender.status !== 'bumped')) {
        board.animate(
          [{ transform: 'translateX(0)' }, { transform: 'translateX(-7px)' },
           { transform: 'translateX(6px)' }, { transform: 'translateX(-4px)' },
           { transform: 'translateX(0)' }],
          { duration: 340, easing: 'ease-out' });
        newRover.animate(
          [{ transform: 'translate(0,0)' },
           { transform: `translate(${DX[sim.dir] * 7}px, ${DY[sim.dir] * 7}px)` },
           { transform: 'translate(0,0)' }],
          { duration: 300, easing: 'ease-out' });
      }
    }

    // Win celebration overlay (render-driven; kept while won so the
    // confetti does not restart on unrelated re-renders)
    let overlay = boardWrap.querySelector('.win-overlay');
    if (sim.status === 'won') {
      const stars = starCount();
      if (!overlay || overlay.dataset.stars !== String(stars)) {
        if (overlay) overlay.remove();
        overlay = document.createElement('div');
        overlay.className = 'win-overlay';
        overlay.dataset.stars = String(stars);
        overlay.setAttribute('aria-hidden', 'true');
        const colors = ['#ff2e9a', '#00d5ff', '#ffd83d', '#00e5b0', '#ff8a2a', '#d61cda'];
        let confetti = '';
        for (let i = 0; i < 30; i++) {
          const left = (i * 37 + 5) % 100;
          const delay = ((i % 10) * 0.13).toFixed(2);
          const dur = (2.1 + (i % 5) * 0.35).toFixed(2);
          const drift = ((i * 53) % 81) - 40;
          const spin = 360 + (i % 4) * 180;
          const size = 7 + (i % 3) * 3;
          confetti += `<span class="confetti" style="left:${left}%;width:${size}px;` +
            `height:${i % 3 ? size : size * 2}px;background:${colors[i % colors.length]};` +
            `border-radius:${i % 4 ? '2px' : '50%'};animation-delay:${delay}s;` +
            `animation-duration:${dur}s;--drift:${drift}px;--spin:${spin}deg"></span>`;
        }
        overlay.innerHTML =
          `<div class="win-stars">` +
          [0, 1, 2].map(i =>
            `<span class="win-star${i < stars ? ' earned' : ''}" style="--d:${i * 0.18}s">${i < stars ? '★' : '☆'}</span>`).join('') +
          `</div><div class="win-title">Mission complete!</div>` + confetti;
        boardWrap.appendChild(overlay);
      }
    } else if (overlay) overlay.remove();

    // Queue
    $('.queue-label').textContent = queue.length === 0
      ? 'Your program is empty — tap commands below to build it.'
      : (inLoop ? 'INSIDE LOOP — your program: ' : 'Your program: ') +
        `${queue.length} / ${lv.limit} chips` +
        (steps.length ? ` · runs ${steps.length} commands` : '');
    const q = $('.queue');
    q.innerHTML = '';
    q.className = 'queue' + (inLoop ? ' in-loop' : '');
    if (!queue.length) q.innerHTML = '<span class="empty">No commands yet. Tap a command below.</span>';
    const next = steps[sim.tick];
    queue.forEach((item, top) => {
      const chip = document.createElement('span');
      const isBump = top === sim.bumpTop && sim.status === 'bumped';
      if (typeof item === 'string') {
        const si = steps.findIndex(s => s.top === top);
        chip.className = 'chip cat-' + CAT[item] + (isBump ? ' bump' : si < sim.tick ? ' done'
          : next && next.top === top && sim.status !== 'won' ? ' next' : '');
        chip.innerHTML =
          `<span class="led" aria-hidden="true"></span>` +
          `<span class="chip-icon" aria-hidden="true">${ICON[item]}</span>` +
          `<span>${top + 1}. ${labelText(item)}${isBump ? ' ✕' : ''}</span>`;
      } else {
        const mine = steps.map((s, i) => ({ s, i })).filter(o => o.s.top === top);
        const loopDone = mine.length && mine.every(o => o.i < sim.tick);
        chip.className = 'chip loop' + (isBump ? ' bump'
          : loopDone ? ' done'
          : next && next.top === top && sim.status !== 'won' ? ' next' : '');
        let html = `<span class="led" aria-hidden="true"></span>` +
          `<span class="chip-icon" aria-hidden="true">↻</span><span>Repeat ×${item.count}</span> `;
        if (!item.body.length) html += '<span class="inner">tap commands…</span>';
        item.body.forEach((cmd, inner) => {
          let cls = 'inner cat-' + CAT[cmd];
          const occ = mine.filter(o => o.s.inner === inner);
          if (isBump && inner === sim.bumpInner) cls += ' bump';
          else if (next && next.top === top && next.inner === inner && sim.status !== 'won') cls += ' next';
          else if (occ.length && occ.every(o => o.i < sim.tick)) cls += ' done';
          html += `<span class="${cls}"><span class="inner-icon" aria-hidden="true">${ICON[cmd]}</span>${labelText(cmd)}</span>`;
        });
        chip.innerHTML = html;
      }
      q.appendChild(chip);
    });

    // Command palette (only tools this level teaches/uses)
    const cmds = $('.cmds'); cmds.innerHTML = '';
    const atLimit = queue.length >= lv.limit && !inLoop;
    lv.tools.filter(t => t !== 'LOOP').forEach(cmd => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'cmd ' + CAT[cmd];
      b.innerHTML = `<span class="btn-icon" aria-hidden="true">${ICON[cmd]}</span><span>${labelText(cmd)}</span>`;
      b.setAttribute('aria-label', labelText(cmd));
      b.title = cmd === 'S' ? 'Wall ahead? Turn instead of moving. Clear ahead? Move forward.' : LABEL[cmd];
      b.disabled = atLimit;
      b.onclick = () => add(cmd);
      cmds.appendChild(b);
    });

    // Loop row
    const loopRow = $('.loop-row'); loopRow.innerHTML = '';
    if (lv.tools.includes('LOOP')) {
      const label = document.createElement('span');
      label.className = 'loop-label'; label.textContent = 'Repeat:';
      loopRow.appendChild(label);
      [2, 3, 4, 6].forEach(n => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'count-btn' + (n === repeatCount ? ' active' : '');
        b.textContent = '×' + n; b.disabled = inLoop;
        b.setAttribute('aria-label', `Repeat ${n} times`);
        b.onclick = () => { repeatCount = n; render(); };
        loopRow.appendChild(b);
      });
      const open = document.createElement('button');
      open.type = 'button'; open.className = 'cmd loop-btn';
      open.innerHTML = `<span class="btn-icon" aria-hidden="true">↻</span><span>Open Repeat ×${repeatCount}</span>`;
      open.disabled = inLoop || atLimit;
      open.onclick = openLoop;
      loopRow.appendChild(open);
      const close = document.createElement('button');
      close.type = 'button'; close.className = 'cmd loop-btn';
      close.innerHTML = `<span class="btn-icon" aria-hidden="true">✔</span><span>Close loop</span>`;
      close.disabled = !inLoop;
      close.onclick = closeLoop;
      loopRow.appendChild(close);
    }

    const terminal = ['won', 'bumped', 'finished'].includes(sim.status);
    const btn = act => root.querySelector(`[data-act="${act}"]`);
    btn('step').disabled = !!timer || terminal || !steps.length || inLoop;
    btn('run').innerHTML = timer
      ? '<span aria-hidden="true">❚❚</span> Pause'
      : '<span aria-hidden="true">▶</span> Run';
    btn('run').disabled = !timer && (terminal || !steps.length || inLoop);
    btn('hint').innerHTML = hintLevel >= 3
      ? 'Hints used' : `<span aria-hidden="true">✦</span> Hint ${hintLevel + 1} of 3`;
    btn('hint').disabled = hintLevel >= 3;
    btn('undo').disabled = !queue.length;

    lastRender = { level: levelIndex, tick: sim.tick, status: sim.status };
  }

  function add(cmd) {
    stopAuto(); winInfo = null;
    if (sim.status !== 'ready') resetWorld();
    clearBump();
    if (inLoop) queue[queue.length - 1].body.push(cmd);
    else {
      if (queue.length >= level().limit) return;
      queue.push(cmd);
    }
    hooks.beep('tap');
    render();
  }
  function openLoop() {
    stopAuto(); winInfo = null;
    if (sim.status !== 'ready') resetWorld();
    clearBump();
    if (inLoop || queue.length >= level().limit) return;
    queue.push(rep(repeatCount, []));
    inLoop = true;
    render();
  }
  function closeLoop() {
    if (!inLoop) return;
    if (!queue[queue.length - 1].body.length) queue.pop();
    inLoop = false;
    render();
  }
  function doStep() {
    const steps = flatten(queue);
    const cont = stepOnce(level(), sim, steps);
    if (sim.status === 'won' && !winInfo) {
      const result = { stars: starCount(), chips: queue.length, bumps: sim.bumps };
      const prevBest = record()?.best || null;
      winInfo = { result, prevBest, playerKey: (hooks.playerKey && hooks.playerKey()) || 'guest', newBest: isBetterRover(result, prevBest) };
      const session = sessionRecords[sessionKey()] || {};
      session.last = result;
      if (isBetterRover(result, session.best)) session.best = result;
      sessionRecords[sessionKey()] = session;
      if (hooks.saveResult) hooks.saveResult(level().id, result, isBetterRover);
      hooks.beep('win');
    }
    if (sim.status === 'bumped') hooks.beep('bump');
    render();
    return cont;
  }

  root.querySelector('[data-act="step"]').onclick = () => { if (!timer) doStep(); };
  root.querySelector('[data-act="run"]').onclick = () => {
    if (timer) { stopAuto(); render(); return; }
    if (['won', 'bumped', 'finished'].includes(sim.status)) return;
    timer = setInterval(() => { if (!doStep()) { stopAuto(); render(); } }, 450);
    render();
  };
  root.querySelector('[data-act="reset"]').onclick = () => { stopAuto(); winInfo = null; resetWorld(); render(); };
  root.querySelector('[data-act="hint"]').onclick = () => {
    if (hintLevel < 3) { hintLevel++; hooks.beep('tap'); render(); }
  };
  root.querySelector('[data-act="undo"]').onclick = () => {
    stopAuto(); winInfo = null;
    if (sim.status !== 'ready') resetWorld();
    clearBump();
    if (inLoop) {
      const loop = queue[queue.length - 1];
      if (loop.body.length) loop.body.pop();
      else { queue.pop(); inLoop = false; }
    } else queue.pop();
    render();
  };

  render();
  return {
    refresh: () => { lastTabLevel = -1; render(); },
    // Shell pauses auto-run when the who's-playing picker opens or
    // the window closes, so a mission never runs behind the picker.
    pause: () => { stopAuto(); render(); },
  };
}
