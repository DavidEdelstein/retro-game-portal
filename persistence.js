// Game Portal persistence safety: schema migration + backup export/import.
//
// Progress lives in localStorage on one device/browser. It survives
// normal reloads and app updates; it is erased only when the user
// clears site data (or switches browser/device). These helpers make
// sure (a) adding a game never touches existing progress, and
// (b) a family can back progress up to a file/code and restore it.
//
// Pure functions only — no DOM, no localStorage — so tests can import
// this module directly.

export const SCHEMA_VERSION = 2;
export const KNOWN_GAMES = ['rover', 'lights', 'runner', 'dungeon', 'kingdom', 'breaker', 'missile'];
export const BACKUP_KIND = 'game-portal-backup';
const CODE_PREFIX = 'GP1.';
const MAX_BACKUP_BYTES = 1024 * 1024;
const MAX_PROFILES = 100;

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}
function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

// Bring any older store shape up to the current schema WITHOUT losing
// anything: unknown top-level fields, unknown profile fields, and
// star/best slices for games this build doesn't know about are all
// preserved verbatim. Known games get their slice initialized if
// missing — that is the whole "adding a game" migration.
export function migrateStore(raw) {
  const store = isPlainObject(raw) ? clone(raw) : {};
  if (!Array.isArray(store.profiles)) store.profiles = [];
  store.profiles = store.profiles
    .filter(p => isPlainObject(p) && typeof p.name === 'string' && p.name.trim())
    .slice(0, MAX_PROFILES)
    .map((p, i) => {
      if (typeof p.id !== 'string' || !p.id) p.id = `p-imported-${i + 1}`;
      if (typeof p.color !== 'string' || !p.color) p.color = '#2471a3';
      if (!isPlainObject(p.stars)) p.stars = {};
      if (!isPlainObject(p.bests)) p.bests = {};
      for (const game of KNOWN_GAMES) {
        if (!isPlainObject(p.stars[game])) p.stars[game] = {};
        if (!isPlainObject(p.bests[game])) p.bests[game] = {};
      }
      return p;
    });
  // De-duplicate ids (keep the first) so currentId stays unambiguous.
  const seen = new Set();
  for (const p of store.profiles) {
    if (seen.has(p.id)) p.id = `${p.id}-${seen.size + 1}`;
    seen.add(p.id);
  }
  if (!store.profiles.some(p => p.id === store.currentId))
    store.currentId = null;
  if (typeof store.muted !== 'boolean') store.muted = true;
  store.schemaVersion = SCHEMA_VERSION;
  return store;
}

export function freshStore() {
  return migrateStore({ profiles: [], currentId: null, muted: true });
}

// ---------- Backup envelope ----------
export function makeBackup(store, now = new Date()) {
  return {
    app: 'Game Portal',
    kind: BACKUP_KIND,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: now.toISOString(),
    store: migrateStore(store),
  };
}
export function backupFilename(now = new Date(), ext = 'json') {
  const day = now.toISOString().slice(0, 10);
  return `game-portal-backup-${day}.${ext}`;
}
// Android share-sheet labels, most share-friendly first (Hasmada
// lesson Dec 23: .json commonly fails; .txt/text/plain goes through,
// and canShare saying yes does not guarantee share() succeeds, so
// the caller cascades at the share() level). Import accepts every
// label here because it validates content, not the filename.
export function backupShareCandidates(now = new Date()) {
  return [
    { name: backupFilename(now, 'txt'), type: 'text/plain' },
    { name: backupFilename(now, 'json'), type: 'text/plain' },
    { name: backupFilename(now, 'json'), type: 'application/json' },
  ];
}
// Weekly reminder: due when players exist and the last backup is
// missing or 7+ days old, unless snoozed (dismiss = 3 days).
export const BACKUP_REMINDER_DAYS = 7;
export const BACKUP_SNOOZE_DAYS = 3;
export function backupReminderDue(store, now = new Date()) {
  if (!isPlainObject(store) || !Array.isArray(store.profiles) ||
      !store.profiles.length) return false;
  const t = now.getTime();
  const snoozed = Date.parse(store.backupSnoozedUntil || '');
  if (Number.isFinite(snoozed) && snoozed > t) return false;
  const last = Date.parse(store.lastBackupAt || '');
  if (!Number.isFinite(last)) return true;
  return t - last >= BACKUP_REMINDER_DAYS * 24 * 60 * 60 * 1000;
}
export function backupToCode(backup) {
  const bytes = new TextEncoder().encode(JSON.stringify(backup));
  let binary = '';
  bytes.forEach(b => { binary += String.fromCharCode(b); });
  const b64 = btoa(binary).replace(/\+/g, '-').replace(/\//g, '_')
    .replace(/=+$/, '');
  return CODE_PREFIX + b64;
}
function codeToBackup(code) {
  const b64 = code.slice(CODE_PREFIX.length)
    .replace(/-/g, '+').replace(/_/g, '/');
  const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, c => c.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes));
}

// Accept a backup file's text, a pasted GP1. code, or (forgivingly) a
// raw store JSON. Returns { backup, store } with the store migrated,
// or throws an Error with a plain-language message.
export function parseBackup(text) {
  if (typeof text !== 'string' || !text.trim())
    throw new Error('Nothing to import — the file/code was empty.');
  if (text.length > MAX_BACKUP_BYTES)
    throw new Error('That backup is too large to be a Game Portal backup.');
  const trimmed = text.trim();
  let parsed;
  try {
    parsed = trimmed.startsWith(CODE_PREFIX)
      ? codeToBackup(trimmed.replace(/\s+/g, ''))
      : JSON.parse(trimmed);
  } catch (e) {
    throw new Error('That does not look like a Game Portal backup file or code.');
  }
  const rawStore = isPlainObject(parsed) && parsed.kind === BACKUP_KIND
    ? parsed.store
    : parsed;
  if (!isPlainObject(rawStore) || !Array.isArray(rawStore.profiles))
    throw new Error('That backup has no players in it — nothing was changed.');
  const store = migrateStore(rawStore);
  return {
    backup: isPlainObject(parsed) && parsed.kind === BACKUP_KIND ? parsed : null,
    store,
    summary: summarizeStore(store),
  };
}

export function summarizeStore(store) {
  const players = store.profiles.length;
  let stars = 0;
  for (const p of store.profiles)
    for (const slice of Object.values(p.stars || {}))
      if (isPlainObject(slice))
        for (const v of Object.values(slice))
          if (typeof v === 'number' && Number.isFinite(v)) stars += v;
  return { players, stars };
}

// ---------- Merge ----------
// Merge an imported store into the current one without ever lowering
// progress: players match by id, then by name (case-insensitive);
// stars keep the higher value per level/lane/board; bests keep the
// better record; settings/icon layout only fill gaps so the device
// you are standing at keeps its look. Unknown fields ride along.
function betterBest(a, b) {
  // a = current, b = imported; return the one to keep.
  if (a === undefined) return b;
  if (b === undefined) return a;
  if (typeof a === 'number' && typeof b === 'number') return Math.max(a, b);
  if (isPlainObject(a) && isPlainObject(b)) {
    const out = { ...b, ...a }; // unknown fields from both, current wins ties
    if ('best' in a || 'best' in b) out.best = betterRecord(a.best, b.best);
    if ('last' in b) out.last = b.last; // imported last is the newer story
    return out;
  }
  return a;
}
function betterRecord(a, b) {
  if (!isPlainObject(a)) return b;
  if (!isPlainObject(b)) return a;
  if (typeof a.stars === 'number' && typeof b.stars === 'number' &&
      a.stars !== b.stars) return a.stars > b.stars ? a : b;
  if (typeof a.moves === 'number' && typeof b.moves === 'number' &&
      a.moves !== b.moves) return a.moves < b.moves ? a : b;
  if (typeof a.turns === 'number' && typeof b.turns === 'number' &&
      a.turns !== b.turns) return a.turns < b.turns ? a : b;
  if (typeof a.waveSurvived === 'number' && typeof b.waveSurvived === 'number' &&
      a.waveSurvived !== b.waveSurvived) return a.waveSurvived > b.waveSurvived ? a : b;
  if (typeof a.score === 'number' && typeof b.score === 'number' &&
      a.score !== b.score) return a.score > b.score ? a : b;
  if (typeof a.cities === 'number' && typeof b.cities === 'number' &&
      a.cities !== b.cities) return a.cities > b.cities ? a : b;
  if (typeof a.lives === 'number' && typeof b.lives === 'number' &&
      a.lives !== b.lives) return a.lives > b.lives ? a : b;
  if (typeof a.surplus === 'number' && typeof b.surplus === 'number' &&
      a.surplus !== b.surplus) return a.surplus > b.surplus ? a : b;
  if (typeof a.gold === 'number' && typeof b.gold === 'number' &&
      a.gold !== b.gold) return a.gold > b.gold ? a : b;
  if (typeof a.damage === 'number' && typeof b.damage === 'number' &&
      a.damage !== b.damage) return a.damage < b.damage ? a : b;
  if (typeof a.chips === 'number' && typeof b.chips === 'number' &&
      a.chips !== b.chips) return a.chips < b.chips ? a : b;
  if (typeof a.bumps === 'number' && typeof b.bumps === 'number' &&
      a.bumps !== b.bumps) return a.bumps < b.bumps ? a : b;
  return a;
}
function mergeSlice(current, imported, combine) {
  const out = { ...(isPlainObject(current) ? current : {}) };
  if (isPlainObject(imported))
    for (const [game, entries] of Object.entries(imported)) {
      if (!isPlainObject(entries)) { if (!(game in out)) out[game] = entries; continue; }
      const merged = { ...(isPlainObject(out[game]) ? out[game] : {}) };
      for (const [key, value] of Object.entries(entries))
        merged[key] = combine(merged[key], value);
      out[game] = merged;
    }
  return out;
}
export function mergeStores(currentRaw, importedRaw) {
  const current = migrateStore(currentRaw);
  const imported = migrateStore(importedRaw);
  const byId = new Map(current.profiles.map(p => [p.id, p]));
  const byName = new Map(
    current.profiles.map(p => [p.name.trim().toLowerCase(), p]));
  for (const incoming of imported.profiles) {
    const match = byId.get(incoming.id) ||
      byName.get(incoming.name.trim().toLowerCase());
    if (!match) {
      current.profiles.push(incoming);
      byId.set(incoming.id, incoming);
      byName.set(incoming.name.trim().toLowerCase(), incoming);
      continue;
    }
    match.stars = mergeSlice(match.stars, incoming.stars,
      (a, b) => (typeof a === 'number' && typeof b === 'number'
        ? Math.max(a, b) : (a === undefined ? b : a)));
    match.bests = mergeSlice(match.bests, incoming.bests, betterBest);
    for (const [key, value] of Object.entries(incoming))
      if (!(key in match)) match[key] = value;
  }
  // Settings fill gaps only; this device keeps its theme/music/icons.
  for (const [key, value] of Object.entries(imported))
    if (!(key in current) && key !== 'profiles') current[key] = value;
  if (!current.currentId && imported.currentId &&
      current.profiles.some(p => p.id === imported.currentId))
    current.currentId = imported.currentId;
  return migrateStore(current);
}
