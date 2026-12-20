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
const ARROWS = ['▲', '▶', '▼', '◀'];

export function mountRover(root, hooks) {
  // hooks: { getStars(levelId), saveStars(levelId, stars), beep(kind) }
  let levelIndex = 0;
  let queue = [], inLoop = false, repeatCount = 3, hintLevel = 0;
  let sim = initialState(LEVELS[0]);
  let timer = null;

  root.innerHTML = `
    <div class="rover">
      <div class="rover-levels" role="tablist" aria-label="Levels"></div>
      <div class="coach" aria-live="polite"></div>
      <div class="rover-main">
        <div class="board-wrap"><div class="board"></div>
          <div class="hud"></div></div>
        <div class="rover-side">
          <div class="queue-label"></div>
          <div class="queue"></div>
          <div class="cmds"></div>
          <div class="loop-row"></div>
          <div class="debug-row">
            <button type="button" data-act="undo">Undo</button>
            <button type="button" data-act="step" class="primary">Step ▸</button>
            <button type="button" data-act="run">▶ Run</button>
            <button type="button" data-act="reset">Reset</button>
            <button type="button" data-act="hint">Hint</button>
          </div>
          <p class="rover-note">Reset keeps your program. The red chip is the command that bumped.</p>
        </div>
      </div>
    </div>`;

  const $ = sel => root.querySelector(sel);
  const level = () => LEVELS[levelIndex];

  function stopAuto() { if (timer) { clearInterval(timer); timer = null; } }
  function resetWorld() { sim = initialState(level()); }
  function clearBump() { sim.bumpTop = -1; sim.bumpInner = -1; sim.bumpX = -1; sim.bumpY = -1; }

  function coachText() {
    const lv = level(), steps = flatten(queue);
    if (sim.status === 'won') {
      const stars = starCount();
      return `<b>Mission complete</b> with ${queue.length} chips (par ${lv.par}) — ${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}${hintLevel ? `, using ${hintLevel} hint${hintLevel > 1 ? 's' : ''}` : ''}. ${stars < 3 ? 'Try for par with no bumps for 3 stars.' : 'Clean program.'}`;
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
    const lv = level(), steps = flatten(queue);
    // Level tabs
    const tabs = $('.rover-levels'); tabs.innerHTML = '';
    LEVELS.forEach((l, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'level-tab' + (i === levelIndex ? ' active' : '');
      const st = hooks.getStars(l.id);
      b.textContent = `${i + 1}. ${l.name}${st ? ' ' + '★'.repeat(st) : ''}`;
      b.title = l.tier;
      b.onclick = () => { stopAuto(); levelIndex = i; queue = []; inLoop = false; hintLevel = 0; resetWorld(); render(); };
      tabs.appendChild(b);
    });
    $('.coach').innerHTML = coachText();
    $('.hud').textContent =
      `Chips ${queue.length}/${lv.limit} · Par ${lv.par}` +
      (lv.terminals ? ` · ▣ Memory: ${sim.memory === null ? 'empty' : sim.memory}` : '') +
      (lv.cargo ? ` · Cargo: ${sim.cargoDelivered ? 'delivered' : sim.carrying ? 'carried' : 'waiting'}` : '');

    // Board
    const board = $('.board');
    board.innerHTML = '';
    board.style.gridTemplateColumns = `repeat(${lv.size}, 1fr)`;
    for (let y = 0; y < lv.size; y++) for (let x = 0; x < lv.size; x++) {
      const c = document.createElement('div');
      c.className = 'cell'; let t = '';
      if ((lv.walls || []).some(w => w[0] === x && w[1] === y)) { c.classList.add('wall'); t = '■'; }
      if (hintLevel >= 2) (lv.checkpoints || []).forEach(p => {
        if (p[0] === x && p[1] === y) { c.classList.add('check'); t = '◇'; }
      });
      if (lv.pad && lv.pad.x === x && lv.pad.y === y) { c.classList.add('pad'); t = '▦'; }
      if (sim.cargoPos && sim.cargoPos.x === x && sim.cargoPos.y === y) t = '📦';
      if (lv.switch && lv.switch.x === x && lv.switch.y === y) { c.classList.add('switch'); t = '⚡'; }
      if (lv.door && lv.door.x === x && lv.door.y === y) {
        c.classList.add('gate'); if (sim.doorOpen) c.classList.add('open');
        t = sim.doorOpen ? '○' : '🚪';
      }
      (lv.terminals || []).forEach(tm => {
        if (tm.x === x && tm.y === y) { c.classList.add('term'); t = '▣' + tm.value; }
      });
      (lv.gates || []).forEach((g, gi) => {
        if (g.x === x && g.y === y) {
          c.classList.add('gate'); if (sim.openGates.includes(gi)) c.classList.add('open');
          t = (sim.openGates.includes(gi) ? '○' : '🔒') + g.code;
        }
      });
      if (lv.stars) lv.stars.forEach((st, i) => {
        if (st[0] === x && st[1] === y) {
          c.classList.add('goal'); if (sim.collected.includes(i)) c.classList.add('got');
          t = '★';
        }
      });
      if (lv.goal && lv.goal.x === x && lv.goal.y === y) { c.classList.add('goal'); t = '★'; }
      if (sim.x === x && sim.y === y) { c.classList.add('bot'); t = ARROWS[sim.dir]; }
      if (sim.bumpX === x && sim.bumpY === y) c.classList.add('bump-target');
      c.textContent = t;
      board.appendChild(c);
    }

    // Queue
    $('.queue-label').textContent =
      (inLoop ? 'INSIDE LOOP — your program: ' : 'Your program: ') +
      `${queue.length} / ${lv.limit} chips` +
      (steps.length ? ` · runs ${steps.length} commands` : '');
    const q = $('.queue');
    q.innerHTML = '';
    q.className = 'queue' + (inLoop ? ' in-loop' : '');
    if (!queue.length) q.innerHTML = '<span class="empty">No commands yet. Tap a command below.</span>';
    const next = steps[sim.tick];
    queue.forEach((item, top) => {
      const chip = document.createElement('span');
      const isBump = top === sim.bumpTop;
      if (typeof item === 'string') {
        const si = steps.findIndex(s => s.top === top);
        chip.className = 'chip' + (isBump ? ' bump' : si < sim.tick ? ' done'
          : next && next.top === top && sim.status !== 'won' ? ' next' : '');
        chip.textContent = `${top + 1}. ${LABEL[item]}${isBump ? ' ✕' : ''}`;
      } else {
        chip.className = 'chip loop' + (isBump ? ' bump' : '');
        let html = `↻ Repeat ×${item.count} `;
        if (!item.body.length) html += '<span class="inner">tap commands…</span>';
        item.body.forEach((cmd, inner) => {
          let cls = 'inner';
          if (isBump && inner === sim.bumpInner) cls += ' bump';
          else if (next && next.top === top && next.inner === inner && sim.status !== 'won') cls += ' next';
          html += `<span class="${cls}">${LABEL[cmd]}</span>`;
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
      b.className = 'cmd' + (cmd === 'S' ? ' sensor' : (cmd === 'D' || cmd === 'U') ? ' memory' : '');
      b.textContent = cmd === 'S' ? '◉ Sensor step' : LABEL[cmd];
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
        b.onclick = () => { repeatCount = n; render(); };
        loopRow.appendChild(b);
      });
      const open = document.createElement('button');
      open.type = 'button'; open.className = 'cmd loop-btn';
      open.textContent = `↻ Open Repeat ×${repeatCount}`;
      open.disabled = inLoop || atLimit;
      open.onclick = openLoop;
      loopRow.appendChild(open);
      const close = document.createElement('button');
      close.type = 'button'; close.className = 'cmd loop-btn';
      close.textContent = 'Close loop'; close.disabled = !inLoop;
      close.onclick = closeLoop;
      loopRow.appendChild(close);
    }

    const terminal = ['won', 'bumped', 'finished'].includes(sim.status);
    const btn = act => root.querySelector(`[data-act="${act}"]`);
    btn('step').disabled = !!timer || terminal || !steps.length || inLoop;
    btn('run').textContent = timer ? '❚❚ Pause' : '▶ Run';
    btn('run').disabled = !timer && (terminal || !steps.length || inLoop);
    btn('hint').textContent = hintLevel >= 3 ? 'Hints used' : `Hint ${hintLevel + 1} of 3`;
    btn('hint').disabled = hintLevel >= 3;
    btn('undo').disabled = !queue.length;
  }

  function add(cmd) {
    stopAuto();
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
    stopAuto();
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
    if (sim.status === 'won') { hooks.saveStars(level().id, starCount()); hooks.beep('win'); }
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
  root.querySelector('[data-act="reset"]').onclick = () => { stopAuto(); resetWorld(); render(); };
  root.querySelector('[data-act="hint"]').onclick = () => {
    if (hintLevel < 3) { hintLevel++; hooks.beep('tap'); render(); }
  };
  root.querySelector('[data-act="undo"]').onclick = () => {
    stopAuto();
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
  return { refresh: render };
}
