// Tiny Kingdom — a tiny engine-building strategy game.
// The satisfaction is the tableau: workers on tiles, buildings rising
// on the island, every turn compounding. The spine is absolute
// win/lose (David Dec 21): reach the scenario goal before the clock
// runs out, and never let the village starve. Stars reward winning
// early with a surplus; they are the garnish, not the meal.
//
// Pure logic is exported for tests; tests/kingdom.mjs simulates
// greedy play to prove every scenario is winnable on Cozy/Normal,
// plus starvation/clock losses and economy invariants.

export const MAP = [
  '~~FPPH~',
  '~FPPPF~',
  'FPHPFPH',
  'PPPVPPP',
  'HFPPFPM',
  '~PPHF P'.replace(' ', 'P'),
  '~~PFPP~',
];
export const WIDTH = 7;
export const HEIGHT = 7;

export const TERRAIN = {
  '~': { id: 'water', name: 'River', icon: '🌊' },
  F: { id: 'forest', name: 'Forest', icon: '🌲', job: 'wood' },
  P: { id: 'plains', name: 'Plains', icon: '🌾', job: 'food' },
  H: { id: 'hills', name: 'Hills', icon: '⛰️', job: 'stone' },
  M: { id: 'mountain', name: 'Mountain', icon: '🏔️' },
  V: { id: 'village', name: 'Village', icon: '🏰' },
};
export const JOBS = {
  food: { name: 'Farmers', icon: '🌾', yield: 2, terrain: 'P' },
  wood: { name: 'Woodcutters', icon: '🪓', yield: 2, terrain: 'F' },
  stone: { name: 'Miners', icon: '⛏️', yield: 2, terrain: 'H' },
};
// Resources always carry a word label next to the icon (David
// Dec 22: the bare stone icon was unrecognizable).
export const RESOURCES = {
  food: { name: 'Food', icon: '🍞' },
  wood: { name: 'Wood', icon: '🪵' },
  stone: { name: 'Stone', icon: '🧱' },
};
export const BUILDINGS = {
  house: { name: 'House', icon: '🏠', cost: { wood: 8, stone: 3 },
    blurb: '+3 population capacity' },
  workshop: { name: 'Workshop', icon: '🔨', cost: { wood: 10, stone: 5 },
    blurb: 'Every worker gathers +1 (max +2)' },
  market: { name: 'Market', icon: '⚖️', cost: { wood: 7, stone: 4 },
    blurb: 'Trade 3 of one resource for 5 of another' },
  granary: { name: 'Granary', icon: '🏺', cost: { wood: 8, stone: 5 },
    blurb: '+30 food storage' },
  wonder: { name: 'Wonder', icon: '🗼', cost: { wood: 16, stone: 12, food: 10 },
    blurb: 'A monument for the ages' },
};

export const SCENARIOS = [
  { id: 'first-village', name: '1 · First Village', goalType: 'population',
    goal: 12, turns: 20, parTurn: 15,
    blurb: 'Grow your village to 12 people before turn 20 ends.',
    goalLabel: 'Reach 12 people' },
  { id: 'winter-stores', name: '2 · Winter Stores', goalType: 'food',
    goal: 45, turns: 16, parTurn: 12,
    blurb: 'Winter is coming. Stockpile 45 food before turn 16 ends — you will need a granary to hold it.',
    goalLabel: 'Stockpile 45 food' },
  { id: 'the-wonder', name: '3 · The Wonder', goalType: 'wonder',
    goal: 1, turns: 20, parTurn: 14,
    blurb: 'Raise the Wonder — 16 wood, 12 stone, 10 food — before turn 20 ends.',
    goalLabel: 'Build the Wonder' },
];

export const DIFFICULTIES = [
  { id: 'cozy', name: 'Cozy', sub: 'gentle clock · kind events',
    turnDelta: 4, startFood: 14, startWood: 8, startStone: 4,
    foodPerPerson: 0.45, harsh: false },
  { id: 'normal', name: 'Normal', sub: 'the intended challenge',
    turnDelta: 0, startFood: 10, startWood: 6, startStone: 2,
    foodPerPerson: 0.6, harsh: true },
  { id: 'hard', name: 'Hard', sub: 'tight clock · hungry village',
    turnDelta: -3, startFood: 8, startWood: 4, startStone: 0,
    foodPerPerson: 0.75, harsh: true },
];

export const boardKey = (scenarioId, difficultyId) =>
  `${scenarioId}:${difficultyId}`;
export const scenarioById = id =>
  SCENARIOS.find(s => s.id === id) || SCENARIOS[0];
export const difficultyById = id =>
  DIFFICULTIES.find(d => d.id === id) || DIFFICULTIES[1];

export function terrainAt(x, y) {
  if (x < 0 || y < 0 || x >= WIDTH || y >= HEIGHT) return null;
  return MAP[y][x];
}
export function tileCapacity(job) {
  let n = 0;
  for (const row of MAP) for (const c of row)
    if (c === JOBS[job].terrain) n += 2; // two workers per tile
  return n;
}

export function createState(scenarioId = 'first-village',
                            difficultyId = 'normal') {
  const scenario = scenarioById(scenarioId);
  const diff = difficultyById(difficultyId);
  return {
    scenarioId: scenario.id,
    difficultyId: diff.id,
    turn: 1,
    maxTurns: scenario.turns + diff.turnDelta,
    ap: 3,
    population: 4,
    resources: { food: diff.startFood, wood: diff.startWood,
                 stone: diff.startStone },
    assignments: { food: 0, wood: 0, stone: 0 },
    buildings: [], // { type, x, y }
    pendingEvent: null,
    eventCount: 0,
    status: 'playing', // playing | won | lost
    loseReason: null, // starved | clock
    log: [],
    lastEvents: [],
  };
}

export const buildingCount = (state, type) =>
  state.buildings.filter(b => b.type === type).length;
export const capacity = state =>
  6 + buildingCount(state, 'house') * 3;
export const foodCap = state =>
  35 + buildingCount(state, 'granary') * 30;
export const yieldBonus = state =>
  Math.min(2, buildingCount(state, 'workshop'));
export const assignedWorkers = state =>
  state.assignments.food + state.assignments.wood + state.assignments.stone;
export const idleWorkers = state =>
  state.population - assignedWorkers(state);
export function consumption(state) {
  const diff = difficultyById(state.difficultyId);
  return Math.ceil(state.population * diff.foodPerPerson);
}
export function projectedGather(state) {
  const bonus = yieldBonus(state);
  return {
    food: state.assignments.food * (JOBS.food.yield + bonus),
    wood: state.assignments.wood * (JOBS.wood.yield + bonus),
    stone: state.assignments.stone * (JOBS.stone.yield + bonus),
  };
}
export function goalProgress(state) {
  const scenario = scenarioById(state.scenarioId);
  if (scenario.goalType === 'population')
    return { value: state.population, goal: scenario.goal };
  if (scenario.goalType === 'food')
    return { value: state.resources.food, goal: scenario.goal };
  return { value: buildingCount(state, 'wonder'), goal: 1 };
}
export function surplusScore(state) {
  return state.resources.food + state.resources.wood +
    state.resources.stone + state.buildings.length * 5 +
    state.population * 2;
}

function cloneState(state) {
  return {
    ...state,
    resources: { ...state.resources },
    assignments: { ...state.assignments },
    buildings: state.buildings.map(b => ({ ...b })),
    pendingEvent: state.pendingEvent
      ? { ...state.pendingEvent,
          choices: state.pendingEvent.choices.map(c => ({ ...c })) }
      : null,
    log: [...state.log],
    lastEvents: [],
  };
}

function clampResources(state) {
  state.resources.food = Math.max(0,
    Math.min(foodCap(state), state.resources.food));
  state.resources.wood = Math.max(0, Math.min(60, state.resources.wood));
  state.resources.stone = Math.max(0, Math.min(60, state.resources.stone));
}

function checkWin(state, events) {
  if (state.status !== 'playing') return;
  const { value, goal } = goalProgress(state);
  if (value >= goal) {
    state.status = 'won';
    events.push('won');
    state.log.push(`Turn ${state.turn}: goal reached — the kingdom thrives!`);
  }
}

// ---------- Event cards ----------
// Deterministic deck: the same scenario/difficulty always deals the
// same events in the same order, so a loss teaches a replayable
// lesson. One tap chooses; the choice is the whole interaction.
const EVENT_DECK = [
  { id: 'harvest', icon: '🌻', title: 'A fine harvest',
    text: 'The fields outdid themselves this season.',
    choices: [
      { label: 'Store the grain (+6 food)', effect: { food: 6 } },
      { label: 'Trade it for timber (+5 wood)', effect: { wood: 5 } },
    ] },
  { id: 'wolves', icon: '🐺', title: 'Wolves near the forest',
    text: 'The pack is bold this year. Something must be done.',
    choices: [
      { label: 'Build a fence (−4 wood)', effect: { wood: -4 } },
      { label: 'Give up stored food (−5 food)', effect: { food: -5 } },
    ] },
  { id: 'merchant', icon: '🧳', title: 'A traveling merchant',
    text: 'She offers a fair trade, today only.',
    choices: [
      { label: 'Buy stone (−4 food, +6 stone)', effect: { food: -4, stone: 6 } },
      { label: 'Buy timber (−4 food, +6 wood)', effect: { food: -4, wood: 6 } },
      { label: 'Wave her on', effect: {} },
    ] },
  { id: 'rain', icon: '🌧️', title: 'Long rains',
    text: 'The river swells and the paths turn to mud.',
    choices: [
      { label: 'The crops love it (+5 food)', effect: { food: 5 } },
      { label: 'Salvage driftwood (+4 wood, −2 food)',
        effect: { wood: 4, food: -2 } },
    ] },
  { id: 'festival', icon: '🎉', title: 'Festival day',
    text: 'The village wants to celebrate. A feast might draw new families.',
    choices: [
      { label: 'Hold a feast (−6 food, +1 person if housed)',
        effect: { food: -6 }, grow: true },
      { label: 'Keep it quiet', effect: {} },
    ] },
  { id: 'stonefall', icon: '🪨', title: 'A hillside slips',
    text: 'Loose stone tumbles down — free for the taking, mostly.',
    choices: [
      { label: 'Gather it (+6 stone)', effect: { stone: 6 } },
      { label: 'Clear the road instead (+3 food)', effect: { food: 3 } },
    ] },
];

function dealEvent(state) {
  const diff = difficultyById(state.difficultyId);
  const seed = state.scenarioId.length + state.difficultyId.length;
  let card = EVENT_DECK[(state.eventCount + seed) % EVENT_DECK.length];
  if (!diff.harsh && card.id === 'wolves')
    card = EVENT_DECK[(state.eventCount + seed + 1) % EVENT_DECK.length];
  state.eventCount += 1;
  state.pendingEvent = {
    id: card.id, icon: card.icon, title: card.title, text: card.text,
    choices: card.choices.map(c => ({ ...c, effect: { ...c.effect } })),
  };
}

// Apply one action. Returns a NEW state; illegal actions return an
// unchanged clone (callers detect the no-op by AP/turn/status).
// action: {type:'assign', job, delta} | {type:'build', building, x, y}
//       | {type:'trade', give, get} | {type:'event-choice', index}
//       | {type:'end-turn'}
export function applyAction(state, action) {
  const next = cloneState(state);
  const events = [];
  if (state.status !== 'playing') return next;

  if (action.type === 'event-choice') {
    if (!state.pendingEvent) return next;
    const choice = state.pendingEvent.choices[action.index];
    if (!choice) return next;
    for (const [res, delta] of Object.entries(choice.effect || {}))
      next.resources[res] += delta;
    clampResources(next);
    if (choice.grow && next.population < capacity(next) &&
        next.resources.food >= 0) {
      next.population += 1;
      events.push('grew');
    }
    next.log.push(`Turn ${next.turn}: ${state.pendingEvent.title} — ${choice.label}.`);
    next.pendingEvent = null;
    events.push('event');
    checkWin(next, events);
    next.lastEvents = events;
    return next;
  }
  if (state.pendingEvent) return next; // choose first

  if (action.type === 'assign') {
    const job = action.job;
    if (!JOBS[job]) return next;
    if (action.delta > 0) {
      if (next.ap <= 0 || idleWorkers(next) <= 0) return next;
      if (next.assignments[job] >= tileCapacity(job)) return next;
      next.assignments[job] += 1;
      next.ap -= 1;
    } else if (action.delta < 0) {
      if (next.assignments[job] <= 0) return next;
      next.assignments[job] -= 1; // recalling a worker is free
    } else return next;
    events.push('assign');
    next.lastEvents = events;
    return next;
  }

  if (action.type === 'build') {
    const def = BUILDINGS[action.building];
    if (!def || next.ap <= 0) return next;
    if (terrainAt(action.x, action.y) !== 'P') return next;
    if (next.buildings.some(b => b.x === action.x && b.y === action.y))
      return next;
    for (const [res, cost] of Object.entries(def.cost))
      if (next.resources[res] < cost) return next;
    for (const [res, cost] of Object.entries(def.cost))
      next.resources[res] -= cost;
    next.buildings.push({ type: action.building, x: action.x, y: action.y });
    next.ap -= 1;
    events.push('built');
    next.log.push(`Turn ${next.turn}: built a ${def.name}.`);
    clampResources(next);
    checkWin(next, events);
    next.lastEvents = events;
    return next;
  }

  if (action.type === 'trade') {
    if (next.ap <= 0 || buildingCount(next, 'market') < 1) return next;
    if (!JOBS[action.give] || !JOBS[action.get] ||
        action.give === action.get) return next;
    if (next.resources[action.give] < 3) return next;
    next.resources[action.give] -= 3;
    next.resources[action.get] += 5;
    next.ap -= 1;
    clampResources(next);
    events.push('trade');
    checkWin(next, events);
    next.lastEvents = events;
    return next;
  }

  if (action.type === 'end-turn') {
    const gather = projectedGather(next);
    const eat = consumption(next);
    // Starvation is absolute: if the village cannot eat, it falls.
    if (next.resources.food + gather.food < eat) {
      next.resources.food = 0;
      next.status = 'lost';
      next.loseReason = 'starved';
      events.push('starved');
      next.log.push(`Turn ${next.turn}: the stores ran empty. The village starved.`);
      next.lastEvents = events;
      return next;
    }
    next.resources.food += gather.food - eat;
    next.resources.wood += gather.wood;
    next.resources.stone += gather.stone;
    clampResources(next);
    events.push('gathered');
    // Growth: a fed village with room grows by one, eating stores.
    if (next.population < capacity(next) && next.resources.food >= 12) {
      next.resources.food -= 7;
      next.population += 1;
      events.push('grew');
      next.log.push(`Turn ${next.turn}: a new family arrived (${next.population} people).`);
    }
    checkWin(next, events);
    if (next.status === 'playing') {
      if (next.turn >= next.maxTurns) {
        next.status = 'lost';
        next.loseReason = 'clock';
        events.push('clock');
        next.log.push(`Turn ${next.turn}: time ran out.`);
      } else {
        next.turn += 1;
        next.ap = 3;
        if (next.turn % 4 === 0) {
          dealEvent(next);
          events.push('event-dealt');
        }
      }
    }
    next.lastEvents = events;
    return next;
  }

  return next;
}

// Stars: win ★ · win by par turn ★★ · early + surplus ★★★.
export function starCount(state) {
  if (state.status !== 'won') return 0;
  const scenario = scenarioById(state.scenarioId);
  const diff = difficultyById(state.difficultyId);
  const par = scenario.parTurn + diff.turnDelta;
  if (state.turn <= par - 3 && surplusScore(state) >= 40) return 3;
  if (state.turn <= par) return 2;
  return 1;
}

// Beat-your-best: fewer turns wins; tie -> bigger surplus.
export function isBetterKingdom(result, best) {
  if (!best) return true;
  if (result.turns !== best.turns) return result.turns < best.turns;
  return (result.surplus || 0) > (best.surplus || 0);
}

// ---------- Tutorial ----------
// Stonemaier-style scripted first game (David Dec 22): one idea at
// a time, do it yourself, see the result, next idea. Steps with an
// `until` wait for the player's own action; the rest advance with
// the Next button. Skippable any time, replayable from ⓘ.
export const TUTORIAL_STEPS = [
  { id: 'welcome', title: 'Welcome to Tiny Kingdom',
    text: 'Your goal is at the top: grow this village. The clock is ' +
      'turns — reach the goal before the last turn ends. This short ' +
      'tutorial walks one idea at a time. Skip it any time.',
    target: '.kingdom-head' },
  { id: 'farmers', title: '1 · People gather food',
    text: 'You have 4 people and 3 actions (⚡). Tap <b>+</b> next to ' +
      '<b>Farmers</b> twice — or tap two 🌾 plains tiles. Each farmer ' +
      'gathers 2 Food every turn.',
    target: '[data-job-row="food"]', until: 'farmers' },
  { id: 'woodcutter', title: '2 · Wood builds things',
    text: 'Now tap <b>+</b> next to <b>Woodcutters</b> once. Forest 🌲 ' +
      'gives Wood, hills ⛰️ give Stone. Notice the worker faces: ' +
      'each face is one person, standing on one tile.',
    target: '[data-job-row="wood"]', until: 'woodcutter' },
  { id: 'end-turn', title: '3 · End the turn',
    text: 'Actions spent. Tap <b>End turn</b> and watch: workers ' +
      'gather, then the village eats. Food first, always — an empty ' +
      'store means the village starves.',
    target: '[data-act="end-turn"]', until: 'turn-2' },
  { id: 'read-counters', title: '4 · Reading your stores',
    text: 'The counters now read plainly: <b>Food</b> you have, and ' +
      'what changes each turn. Farmers brought +4, the village ate ' +
      '3, so Food rose by 1. Wood rose by 2. That is the whole ' +
      'engine: workers → resources, every turn.',
    target: '.kingdom-hud' },
  { id: 'build-house', title: '5 · Houses hold people',
    text: 'Your village holds 6 people. To grow past that you need ' +
      'houses. Tap the <b>House</b> card (costs 8 Wood, 3 Stone), ' +
      'then tap a glowing plains tile to build it.',
    target: '[data-build="house"]', until: 'house' },
  { id: 'more-food', title: '6 · Growth needs food',
    text: 'Room for 9 now. A new family arrives when 12+ Food is ' +
      'stored after eating. Add one more <b>Farmer</b> so the ' +
      'stores climb faster.',
    target: '[data-job-row="food"]', until: 'farmers-3' },
  { id: 'grow', title: '7 · Watch it grow',
    text: 'Tap <b>End turn</b>. Three farmers gather 6 Food, the ' +
      'village eats 3, stores pass 12 — a new family should arrive.',
    target: '[data-act="end-turn"]', until: 'grew' },
  { id: 'finish', title: 'You know the loop',
    text: 'Workers gather → village eats → surplus grows people → ' +
      'buildings raise the ceiling. Beat the goal before the clock, ' +
      'never let Food hit zero. Workshops, markets, granaries and ' +
      'event cards layer on top. Ready for First Village?',
    target: '.kingdom-head', finish: true },
];

// ---------- UI ----------
const TERRAIN_ART = {
  '~': '🌊', F: '🌲', P: '🌾', H: '⛰️', M: '🏔️', V: '🏰',
};

export function mountKingdom(root, hooks) {
  // hooks: { getStars(key), getBest(key), saveResult(key, result, isBetter),
  //          playerKey(), beep(kind) }
  let scenarioIndex = 0;
  let difficultyId = 'normal';
  let state = createState(SCENARIOS[0].id, difficultyId);
  let selectedBuilding = null;
  let winInfo = null;
  let tutorial = false;
  let tutorialStep = 0;
  let lastTabScenario = -1;
  const sessionRecords = {};
  const scenario = () => SCENARIOS[scenarioIndex];
  const key = () => boardKey(scenario().id, difficultyId);
  const isGuest = () => !hooks.playerKey || hooks.playerKey() === 'guest';
  const sessionKey = () =>
    `${(hooks.playerKey && hooks.playerKey()) || 'guest'}|${key()}`;
  function record() {
    const saved = hooks.getBest ? hooks.getBest(key()) : null;
    return saved || sessionRecords[sessionKey()] || null;
  }
  const bestLabel = () => isGuest() ? 'Session best' : 'Your best';

  root.innerHTML = `
    <div class="kingdom board-game">
      <div class="game-toolbar">
        <div class="kingdom-scenarios" role="tablist" aria-label="Scenarios"></div>
        <div class="kingdom-lanes" role="tablist" aria-label="Difficulty"></div>
        <header class="kingdom-head" aria-label="Current scenario"></header>
        <div class="coach" aria-live="polite"></div>
        <button type="button" class="info-btn" aria-haspopup="dialog" aria-label="How to play, stars and tips" title="How to play, stars and tips">ⓘ</button>
        <button type="button" class="side-toggle" aria-expanded="true">Hide side panel</button>
      </div>
      <div class="kingdom-main board-main">
        <div class="board-wrap kingdom-board-wrap">
          <div class="board kingdom-board"></div>
          <div class="hud kingdom-hud"></div>
        </div>
        <div class="split-divider" role="separator" tabindex="0" aria-orientation="vertical" aria-label="Resize game view and side panel" aria-valuemin="32" aria-valuemax="82" aria-valuenow="70" title="Drag to resize panels · double-click to reset"><span class="split-grip" aria-hidden="true"></span></div>
        <div class="kingdom-side board-side">
          <div class="kingdom-event" hidden></div>
          <section class="kingdom-panel" aria-label="Workers">
            <h4>👥 Workers <span class="kingdom-idle"></span></h4>
            <div class="kingdom-jobs"></div>
            <p class="kingdom-note kingdom-projection"></p>
          </section>
          <section class="kingdom-panel" aria-label="Build">
            <h4>🏗️ Build <span class="kingdom-note">(pick one, tap a plains tile)</span></h4>
            <div class="kingdom-builds"></div>
          </section>
          <section class="kingdom-panel kingdom-trade" aria-label="Market trade" hidden>
            <h4>⚖️ Market — trade 3 for 5</h4>
            <div class="kingdom-trades"></div>
          </section>
          <div class="debug-row kingdom-actions">
            <button type="button" data-act="end-turn">▶ End turn</button>
            <button type="button" data-act="restart">↺ Restart</button>
            <button type="button" data-act="next" hidden>▶ Next scenario</button>
            <button type="button" data-act="replay" hidden>↺ Play again</button>
          </div>
        </div>
      </div>
      <div class="info-modal" hidden role="dialog" aria-modal="true" aria-label="Tiny Kingdom help">
        <div class="info-backdrop" data-info-close></div>
        <div class="info-card">
          <div class="info-head"><strong>Tiny Kingdom</strong><button type="button" class="info-close" data-info-close aria-label="Close help">✕</button></div>
          <p class="info-stats" aria-live="polite"></p>
              <section class="rule-card" aria-label="Tiny Kingdom rules">
                <h4><span class="rule-card-icon" aria-hidden="true">👑</span>How it works</h4>
                <div class="info-row"><span class="info-key">Workers</span><span>Assign people to farms 🌾 (Food 🍞), forest 🌲 (Wood 🪵), hills ⛰️ (Stone 🧱). Each worker face stands on one tile and gathers every turn. Assigning costs 1 action; you get 3 per turn.</span></div>
                <div class="info-row"><span class="info-key">Eat</span><span>The village eats food each turn. If the stores run empty, the village starves and you lose.</span></div>
                <div class="info-row"><span class="info-key">Grow</span><span>With 12+ food stored and room in houses, a new family arrives (+1 person, −7 food).</span></div>
                <div class="info-row"><span class="info-key">Build</span><span>Houses hold more people, workshops gather faster, markets trade, granaries store more food. Buildings rise on plains tiles.</span></div>
                <div class="info-row"><span class="info-key">Events</span><span>Every few turns a card appears. One tap chooses.</span></div>
                <div class="info-row"><span class="info-key">Win / lose</span><span>Reach the goal before the last turn — or the clock beats you. No score-chasing: win or fall.</span></div>
              </section>
              <section class="rule-card" aria-label="Tiny Kingdom stars">
                <h4><span class="rule-card-icon" aria-hidden="true">★</span>Stars</h4>
                <div class="star-row"><span class="star-mark">★</span><span>Reach the goal in time</span></div>
                <div class="star-row"><span class="star-mark">★★</span><span>Reach it by the par turn</span></div>
                <div class="star-row"><span class="star-mark">★★★</span><span>Well before par, with a rich surplus</span></div>
                <div class="info-row"><span class="info-key">🎯 Best</span><span>Fewest turns to win, per scenario and difficulty.</span></div>
              </section>
          <p><button type="button" class="kingdom-tutorial-replay">🎓 Play the tutorial</button></p>
          <p class="info-autosave">Progress saves automatically for named players. Guests chase a session best.</p>
        </div>
      </div>
    </div>`;

  const $ = sel => root.querySelector(sel);

  function startGame() {
    tutorial = false;
    state = createState(scenario().id, difficultyId);
    selectedBuilding = null;
    winInfo = null;
    render();
  }

  function startTutorial() {
    tutorial = true;
    tutorialStep = 0;
    scenarioIndex = 0;
    state = createState(SCENARIOS[0].id, 'normal');
    // Scripted stores so every tutorial step is affordable in order.
    state.resources = { food: 10, wood: 9, stone: 4 };
    selectedBuilding = null;
    winInfo = null;
    render();
  }

  function tutorialDone(step) {
    switch (step.until) {
      case 'farmers': return state.assignments.food >= 2;
      case 'woodcutter': return state.assignments.wood >= 1;
      case 'turn-2': return state.turn >= 2;
      case 'house': return buildingCount(state, 'house') >= 1;
      case 'farmers-3': return state.assignments.food >= 3;
      case 'grew': return state.population >= 5;
      default: return false;
    }
  }

  function advanceTutorial() {
    if (!tutorial) return;
    while (tutorialStep < TUTORIAL_STEPS.length - 1 &&
           TUTORIAL_STEPS[tutorialStep].until &&
           tutorialDone(TUTORIAL_STEPS[tutorialStep]))
      tutorialStep += 1;
  }

  function tutorialCoach() {
    const step = TUTORIAL_STEPS[tutorialStep];
    const last = tutorialStep === TUTORIAL_STEPS.length - 1;
    return `<span class="kingdom-tut-step">🎓 Tutorial ` +
      `${tutorialStep + 1}/${TUTORIAL_STEPS.length}</span> ` +
      `<b>${step.title}.</b> ${step.text} ` +
      `<span class="kingdom-tut-btns">` +
      (step.until
        ? ''
        : `<button type="button" data-tut="next">${last ? '▶ Start First Village' : 'Next ▸'}</button>`) +
      `<button type="button" data-tut="skip">Skip tutorial</button></span>`;
  }

  function coachText() {
    if (tutorial) return tutorialCoach();
    const sc = scenario();
    const prog = goalProgress(state);
    if (state.status === 'won') {
      const stars = starCount(state);
      const bestText = winInfo
        ? winInfo.newBest
          ? winInfo.prevBest
            ? ` <b>New best!</b> Beat your ${winInfo.prevBest.turns}-turn win` +
              (state.turn < winInfo.prevBest.turns
                ? ` by ${winInfo.prevBest.turns - state.turn}.` : '.')
            : ' <b>First win on the board!</b>'
          : winInfo.prevBest && state.turn === winInfo.prevBest.turns
            ? ` Tied your ${winInfo.prevBest.turns}-turn best.`
            : winInfo.prevBest
              ? ` ${state.turn - winInfo.prevBest.turns} turns over your ${winInfo.prevBest.turns}-turn best.`
              : ''
        : '';
      return `<b>The kingdom thrives!</b> ${sc.goalLabel} — done on turn ` +
        `${state.turn} of ${state.maxTurns}, ${state.population} people, ` +
        `${state.buildings.length} buildings — ` +
        `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}.${bestText}`;
    }
    if (state.status === 'lost') {
      return state.loseReason === 'starved'
        ? `<b>The village starved.</b> Food hit zero on turn ${state.turn}. ` +
          `More farmers earlier, or trade for food at a market. Restart and retry — the events deal the same way.`
        : `<b>Time ran out.</b> Turn ${state.maxTurns} ended at ` +
          `${prog.value}/${prog.goal}. Grow the engine faster: workshop early, ` +
          `houses before you need them.`;
    }
    if (state.pendingEvent)
      return `<b>${state.pendingEvent.icon} ${state.pendingEvent.title}.</b> ` +
        `${state.pendingEvent.text} Choose one — then the turn continues.`;
    const ev = state.lastEvents;
    if (ev.includes('built')) {
      const last = state.buildings[state.buildings.length - 1];
      return `<b>${BUILDINGS[last.type].icon} ${BUILDINGS[last.type].name} built!</b> ` +
        `${BUILDINGS[last.type].blurb}. ${state.ap} action${state.ap === 1 ? '' : 's'} left this turn.`;
    }
    if (ev.includes('grew'))
      return `<b>A new family arrived!</b> ${state.population} people now — ` +
        `assign the newcomer a job.`;
    if (ev.includes('event'))
      return `Decided. ${state.ap} action${state.ap === 1 ? '' : 's'} left — ` +
        `goal: ${sc.goalLabel} (${prog.value}/${prog.goal}) by turn ${state.maxTurns}.`;
    if (state.turn === 1 && assignedWorkers(state) === 0) {
      const rec = record();
      return `${sc.blurb} Assign workers with <b>+</b> or tap a 🌾🌲⛰️ tile, ` +
        `then <b>End turn</b>. New here? Tap <b>🎓 Tutorial</b> above.`;
    }
    const gather = projectedGather(state);
    const eat = consumption(state);
    const netFood = gather.food - eat;
    const foodWarn = state.resources.food + netFood < 5
      ? ` <b>Careful: food is running low</b> (${state.resources.food} stored, ` +
        `${netFood >= 0 ? '+' : ''}${netFood}/turn).`
      : '';
    const roomWarn = state.population >= capacity(state) &&
        sc.goalType === 'population'
      ? ` Houses are full (${state.population}/${capacity(state)}) — build a house to grow.`
      : '';
    return `${state.ap} action${state.ap === 1 ? '' : 's'} left, ${idleWorkers(state)} idle. ` +
      `End turn: Food +${gather.food} gathered, −${eat} eaten · Wood +${gather.wood} · Stone +${gather.stone}.` +
      `${foodWarn}${roomWarn}`;
  }

  function cellLabel(x, y) {
    const t = TERRAIN[terrainAt(x, y)];
    const bits = [`Row ${y + 1}, column ${x + 1}`, t.name];
    const b = state.buildings.find(bb => bb.x === x && bb.y === y);
    if (b) bits.push(BUILDINGS[b.type].name);
    if (t.job) bits.push(`${state.assignments[t.job]} ${JOBS[t.job].name.toLowerCase()} gathering ${RESOURCES[t.job].name.toLowerCase()}`);
    if (selectedBuilding && terrainAt(x, y) === 'P' && !b)
      bits.push(`tap to build ${BUILDINGS[selectedBuilding].name} here`);
    else if (t.job && !b) bits.push('tap to assign a worker');
    return bits.join(', ');
  }

  function render() {
    if (winInfo && winInfo.playerKey !== ((hooks.playerKey && hooks.playerKey()) || 'guest'))
      winInfo = null;
    const sc = scenario();
    const tabs = $('.kingdom-scenarios');
    tabs.innerHTML = '';
    const tutTab = document.createElement('button');
    tutTab.type = 'button';
    tutTab.className = 'level-tab' + (tutorial ? ' active' : '');
    tutTab.innerHTML = '<span class="lane-main">🎓 Tutorial</span>';
    tutTab.title = 'Learn the game one step at a time';
    tutTab.setAttribute('aria-label', 'Tutorial. Learn the game one step at a time');
    tutTab.onclick = () => { hooks.beep('tap'); startTutorial(); };
    tabs.appendChild(tutTab);
    SCENARIOS.forEach((s, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'level-tab' + (!tutorial && i === scenarioIndex ? ' active' : '');
      const st = hooks.getStars(boardKey(s.id, difficultyId));
      b.innerHTML = `<span class="lane-main">${s.name}${st ? ' ' + '★'.repeat(st) : ''}</span>`;
      b.title = s.blurb;
      b.setAttribute('aria-label', `${s.name}. ${s.blurb}`);
      b.onclick = () => { hooks.beep('tap'); scenarioIndex = i; startGame(); };
      tabs.appendChild(b);
    });
    if (scenarioIndex !== lastTabScenario) {
      lastTabScenario = scenarioIndex;
      const active = tabs.querySelector('.level-tab.active');
      if (active) tabs.scrollLeft = Math.max(0,
        active.offsetLeft - tabs.clientWidth / 2 + active.offsetWidth / 2);
    }
    const lanes = $('.kingdom-lanes');
    lanes.innerHTML = '';
    DIFFICULTIES.forEach(d => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'level-tab lane-tab' + (d.id === difficultyId ? ' active' : '');
      b.innerHTML = `<span class="lane-main">${d.name}</span>` +
        `<span class="lane-sub">${d.sub}</span>`;
      b.setAttribute('aria-label', `${d.name} difficulty: ${d.sub}`);
      b.onclick = () => { hooks.beep('tap'); difficultyId = d.id; startGame(); };
      lanes.appendChild(b);
    });

    const prog = goalProgress(state);
    const par = sc.parTurn + difficultyById(difficultyId).turnDelta;
    $('.kingdom-head').innerHTML =
      `<div class="kingdom-head-title">` +
      `<span class="kingdom-kicker">${tutorial ? '🎓 Tutorial' : sc.name + ' · ' + difficultyById(difficultyId).name}</span>` +
      `<strong class="kingdom-goal">👑 ${tutorial ? 'Learn the loop' : sc.goalLabel}</strong></div>` +
      `<span class="kingdom-head-meta" title="Goal progress · win by par turn for two stars · win before the last turn ends">` +
      `Goal ${prog.value}/${prog.goal} · Par turn ${par} · Last turn ${state.maxTurns}</span>`;
    $('.coach').innerHTML = coachText();

    const rec = record();
    const hudGather = projectedGather(state);
    const netFood = hudGather.food - consumption(state);
    const signed = n => (n >= 0 ? '+' : '') + n;
    $('.kingdom-hud').innerHTML =
      `<span class="hud-chip">📅 Turn ${state.turn}/${state.maxTurns}</span>` +
      `<span class="hud-chip">⚡ ${state.ap} actions</span>` +
      `<span class="hud-chip" title="People / house room">👥 People ${state.population}/${capacity(state)}</span>` +
      `<span class="hud-chip" title="Food stored / storage cap · change each turn after eating">🍞 Food ${state.resources.food}/${foodCap(state)} <em>${signed(netFood)}/turn</em></span>` +
      `<span class="hud-chip" title="Wood stored · gathered each turn">🪵 Wood ${state.resources.wood} <em>+${hudGather.wood}/turn</em></span>` +
      `<span class="hud-chip" title="Stone stored · gathered each turn">🧱 Stone ${state.resources.stone} <em>+${hudGather.stone}/turn</em></span>`;
    $('.info-stats').innerHTML =
      `<b>${sc.name} · ${difficultyById(difficultyId).name}</b> · ` +
      `${bestLabel()} ${rec?.best ? 'won in ' + rec.best.turns + ' turns' : '—'} · ` +
      `Last ${rec?.last ? (rec.last.won ? 'won in ' + rec.last.turns : 'fell turn ' + rec.last.turns) : '—'}`;

    const boardEl = $('.kingdom-board');
    boardEl.innerHTML = '';
    boardEl.style.gridTemplateColumns = `repeat(${WIDTH}, minmax(0, 1fr))`;
    boardEl.setAttribute('role', 'group');
    boardEl.setAttribute('aria-label',
      `Tiny Kingdom island, ${WIDTH} by ${HEIGHT}. Turn ${state.turn} of ` +
      `${state.maxTurns}, ${state.population} people, goal ${prog.value} of ${prog.goal}.`);
    // Worker faces are distributed across tiles of their type —
    // one face = one person on one tile (never every tile at once).
    const pips = {};
    for (const [job, def] of Object.entries(JOBS)) {
      const tiles = [];
      for (let ty = 0; ty < HEIGHT; ty++)
        for (let tx = 0; tx < WIDTH; tx++)
          if (terrainAt(tx, ty) === def.terrain &&
              !state.buildings.some(b => b.x === tx && b.y === ty))
            tiles.push(`${tx},${ty}`);
      for (let i = 0; i < state.assignments[job] && tiles.length; i++) {
        const k = tiles[i % tiles.length];
        pips[k] = (pips[k] || 0) + 1;
      }
    }
    for (let y = 0; y < HEIGHT; y++) {
      for (let x = 0; x < WIDTH; x++) {
        const t = terrainAt(x, y);
        const building = state.buildings.find(b => b.x === x && b.y === y);
        const b = document.createElement('button');
        b.type = 'button';
        const buildable = selectedBuilding && t === 'P' && !building &&
          state.status === 'playing' && !state.pendingEvent;
        b.className = `kingdom-cell terrain-${TERRAIN[t].id}` +
          ((x + y) % 2 ? ' tile-b' : ' tile-a') +
          (building ? ' has-building' : '') +
          (buildable ? ' buildable' : '');
        const workersHere = pips[`${x},${y}`] || 0;
        b.innerHTML =
          `<span class="kingdom-terrain">${TERRAIN_ART[t]}</span>` +
          (building
            ? `<span class="kingdom-building">${BUILDINGS[building.type].icon}</span>`
            : '') +
          (workersHere
            ? `<span class="kingdom-workers" title="${workersHere} worker${workersHere === 1 ? '' : 's'} on this tile">${'🧑'.repeat(Math.min(3, workersHere))}${workersHere > 3 ? '×' + workersHere : ''}</span>`
            : '');
        const canAssign = TERRAIN[t].job && !building &&
          state.status === 'playing' && !state.pendingEvent &&
          state.ap > 0 && idleWorkers(state) > 0;
        b.disabled = !(buildable || canAssign);
        b.setAttribute('aria-label', cellLabel(x, y));
        if (buildable) b.onclick = () =>
          doAction({ type: 'build', building: selectedBuilding, x, y });
        else if (canAssign) b.onclick = () =>
          doAction({ type: 'assign', job: TERRAIN[t].job, delta: 1 });
        boardEl.appendChild(b);
      }
    }
    const wrap = $('.kingdom-board-wrap');
    wrap.style.setProperty('--board-ratio', '1');
    wrap.style.setProperty('--board-max', `${WIDTH * 220}px`);
    let overlay = wrap.querySelector('.win-overlay');
    if (state.status === 'won') {
      const stars = starCount(state);
      if (!overlay || overlay.dataset.stars !== String(stars)) {
        if (overlay) overlay.remove();
        overlay = document.createElement('div');
        overlay.className = 'win-overlay';
        overlay.dataset.stars = String(stars);
        overlay.setAttribute('aria-hidden', 'true');
        const colors = ['#ffd83d', '#57e389', '#00d5ff', '#ff2e9a', '#fff3c9'];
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
          `</div><div class="win-title">Kingdom!</div>` + confetti;
        wrap.appendChild(overlay);
      }
    } else if (overlay) overlay.remove();

    // Event card
    const eventEl = $('.kingdom-event');
    if (state.pendingEvent) {
      eventEl.hidden = false;
      eventEl.innerHTML =
        `<b>${state.pendingEvent.icon} ${state.pendingEvent.title}</b>` +
        `<span>${state.pendingEvent.text}</span>` +
        `<div class="kingdom-event-btns">` +
        state.pendingEvent.choices.map((c, i) =>
          `<button type="button" data-choice="${i}">${c.label}</button>`).join('') +
        `</div>`;
      eventEl.querySelectorAll('[data-choice]').forEach(btn => {
        btn.onclick = () =>
          doAction({ type: 'event-choice', index: Number(btn.dataset.choice) });
      });
    } else {
      eventEl.hidden = true;
      eventEl.innerHTML = '';
    }

    // Workers panel
    $('.kingdom-idle').textContent =
      `· ${idleWorkers(state)} idle of ${state.population}`;
    const jobsEl = $('.kingdom-jobs');
    jobsEl.innerHTML = '';
    for (const [job, def] of Object.entries(JOBS)) {
      const row = document.createElement('div');
      row.className = 'kingdom-job-row';
      row.dataset.jobRow = job;
      const per = def.yield + yieldBonus(state);
      row.innerHTML =
        `<span class="kingdom-job-name">${def.icon} ${def.name} → ${RESOURCES[job].icon} ${RESOURCES[job].name}</span>` +
        `<span class="kingdom-job-yield">+${per} ${RESOURCES[job].name.toLowerCase()} each</span>` +
        `<button type="button" data-job="${job}" data-delta="-1" ` +
        `aria-label="Recall one ${def.name.slice(0, -1).toLowerCase()}">−</button>` +
        `<b class="kingdom-job-count">${state.assignments[job]}</b>` +
        `<button type="button" data-job="${job}" data-delta="1" ` +
        `aria-label="Assign one ${def.name.slice(0, -1).toLowerCase()}">+</button>`;
      row.querySelectorAll('button').forEach(btn => {
        const delta = Number(btn.dataset.delta);
        btn.disabled = state.status !== 'playing' || !!state.pendingEvent ||
          (delta > 0 && (state.ap <= 0 || idleWorkers(state) <= 0)) ||
          (delta < 0 && state.assignments[job] <= 0);
        btn.onclick = () => doAction({ type: 'assign', job, delta });
      });
      jobsEl.appendChild(row);
    }
    const gather = projectedGather(state);
    $('.kingdom-projection').textContent =
      `When you end the turn: Food +${gather.food} gathered − ${consumption(state)} eaten ` +
      `= ${gather.food - consumption(state) >= 0 ? '+' : ''}${gather.food - consumption(state)} · ` +
      `Wood +${gather.wood} · Stone +${gather.stone}` +
      (yieldBonus(state) ? ` · workshop bonus +${yieldBonus(state)}` : '');

    // Build panel
    const buildsEl = $('.kingdom-builds');
    buildsEl.innerHTML = '';
    for (const [type, def] of Object.entries(BUILDINGS)) {
      const afford = Object.entries(def.cost)
        .every(([res, cost]) => state.resources[res] >= cost);
      const costText = Object.entries(def.cost)
        .map(([res, cost]) =>
          `${RESOURCES[res].icon} ${cost} ${RESOURCES[res].name.toLowerCase()}`).join(' · ');
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.build = type;
      b.className = 'kingdom-build-card' +
        (selectedBuilding === type ? ' selected' : '') +
        (afford ? '' : ' cant-afford');
      b.innerHTML =
        `<span class="kingdom-build-icon">${def.icon}</span>` +
        `<span class="kingdom-build-name">${def.name}` +
        `${buildingCount(state, type) ? ` ×${buildingCount(state, type)}` : ''}</span>` +
        `<span class="kingdom-build-cost">${costText}</span>` +
        `<span class="kingdom-build-blurb">${def.blurb}</span>`;
      b.disabled = state.status !== 'playing' || !!state.pendingEvent ||
        state.ap <= 0 || !afford;
      b.setAttribute('aria-pressed', String(selectedBuilding === type));
      b.setAttribute('aria-label',
        `Build ${def.name}, costs ${costText}. ${def.blurb}`);
      b.onclick = () => {
        hooks.beep('tap');
        selectedBuilding = selectedBuilding === type ? null : type;
        render();
      };
      buildsEl.appendChild(b);
    }

    // Market trades
    const tradePanel = $('.kingdom-trade');
    tradePanel.hidden = buildingCount(state, 'market') < 1;
    if (!tradePanel.hidden) {
      const tradesEl = $('.kingdom-trades');
      tradesEl.innerHTML = '';
      const icons = { food: '🍞 Food', wood: '🪵 Wood', stone: '🧱 Stone' };
      for (const give of Object.keys(JOBS))
        for (const get of Object.keys(JOBS)) {
          if (give === get) continue;
          const b = document.createElement('button');
          b.type = 'button';
          b.textContent = `3${icons[give]} → 5${icons[get]}`;
          b.disabled = state.status !== 'playing' || !!state.pendingEvent ||
            state.ap <= 0 || state.resources[give] < 3;
          b.setAttribute('aria-label',
            `Trade 3 ${give} for 5 ${get}`);
          b.onclick = () => doAction({ type: 'trade', give, get });
          tradesEl.appendChild(b);
        }
    }

    const btn = act => root.querySelector(`[data-act="${act}"]`);
    const over = state.status !== 'playing';
    btn('end-turn').disabled = over || !!state.pendingEvent;
    btn('end-turn').textContent = over
      ? (state.status === 'won' ? '👑 Won!' : '💀 Fallen')
      : `▶ End turn ${state.turn}`;
    btn('next').hidden = !(state.status === 'won' &&
      scenarioIndex < SCENARIOS.length - 1);
    btn('replay').hidden = !over;

    // Tutorial: highlight the one thing to look at, wire coach buttons.
    root.querySelectorAll('.tut-highlight')
      .forEach(el => el.classList.remove('tut-highlight'));
    if (tutorial) {
      const step = TUTORIAL_STEPS[tutorialStep];
      let target = step.target ? root.querySelector(step.target) : null;
      if (step.id === 'build-house' && selectedBuilding === 'house')
        target = root.querySelector('.kingdom-cell.buildable') || target;
      if (target) target.classList.add('tut-highlight');
      root.querySelectorAll('[data-tut]').forEach(b => {
        b.onclick = () => {
          hooks.beep('tap');
          if (b.dataset.tut === 'skip') { startGame(); return; }
          if (tutorialStep >= TUTORIAL_STEPS.length - 1) {
            startGame();
            return;
          }
          tutorialStep += 1;
          advanceTutorial();
          render();
        };
      });
    }
  }

  function doAction(action) {
    if (state.status !== 'playing') return;
    const before = state;
    const next = applyAction(state, action);
    // No-op detection: nothing observable changed.
    if (next.ap === before.ap && next.turn === before.turn &&
        next.status === before.status &&
        next.population === before.population &&
        next.buildings.length === before.buildings.length &&
        JSON.stringify(next.resources) === JSON.stringify(before.resources) &&
        JSON.stringify(next.assignments) ===
          JSON.stringify(before.assignments) &&
        !!next.pendingEvent === !!before.pendingEvent) return;
    state = next;
    if (action.type === 'build') selectedBuilding = null;
    advanceTutorial();
    const ev = state.lastEvents;
    if (state.status === 'won') {
      const result = {
        turns: state.turn, surplus: surplusScore(state),
        population: state.population, buildings: state.buildings.length,
        stars: starCount(state), won: true,
      };
      const prevBest = record()?.best || null;
      winInfo = {
        result, prevBest,
        playerKey: (hooks.playerKey && hooks.playerKey()) || 'guest',
        newBest: isBetterKingdom(result, prevBest),
      };
      const session = sessionRecords[sessionKey()] || {};
      session.last = result;
      if (isBetterKingdom(result, session.best)) session.best = result;
      sessionRecords[sessionKey()] = session;
      if (!tutorial && hooks.saveResult) hooks.saveResult(key(), result, isBetterKingdom);
      hooks.beep('win');
    } else if (state.status === 'lost') {
      const result = {
        turns: state.turn, surplus: surplusScore(state),
        population: state.population, buildings: state.buildings.length,
        stars: 0, won: false,
      };
      const session = sessionRecords[sessionKey()] || {};
      session.last = result;
      sessionRecords[sessionKey()] = session;
      if (!tutorial && hooks.saveResult) hooks.saveResult(key(), result, isBetterKingdom);
      hooks.beep('bump');
    } else if (ev.includes('built') || ev.includes('grew')) hooks.beep('pop-on');
    else if (ev.includes('event-dealt')) hooks.beep('hint');
    else if (ev.includes('gathered')) hooks.beep('pop-off');
    else hooks.beep('tap');
    render();
  }

  root.querySelector('[data-act="end-turn"]').onclick = () =>
    doAction({ type: 'end-turn' });
  root.querySelector('[data-act="restart"]').onclick = () => {
    hooks.beep('tap');
    if (tutorial) startTutorial(); else startGame();
  };
  root.querySelector('.kingdom-tutorial-replay').onclick = e => {
    hooks.beep('tap');
    const modal = e.target.closest('.info-modal');
    if (modal) modal.hidden = true;
    startTutorial();
  };
  root.querySelector('[data-act="replay"]').onclick = () => {
    hooks.beep('tap');
    startGame();
  };
  root.querySelector('[data-act="next"]').onclick = () => {
    hooks.beep('tap');
    scenarioIndex = Math.min(SCENARIOS.length - 1, scenarioIndex + 1);
    startGame();
  };

  render();
  return { refresh: () => { lastTabScenario = -1; render(); } };
}
