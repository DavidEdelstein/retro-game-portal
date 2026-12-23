// Persistence-safety checks: schema migration preserves progress and
// unknown fields, backup export/import round-trips (file JSON + GP1.
// code), merge never lowers stars/bests, and the update toast / backup
// UI are wired without anything clearing localStorage.
import { readFileSync } from 'node:fs';
import {
  SCHEMA_VERSION, migrateStore, freshStore, makeBackup, backupFilename,
  backupToCode, parseBackup, mergeStores, summarizeStore,
  backupShareCandidates, backupReminderDue,
} from '../persistence.js';

const root = new URL('../', import.meta.url);
const read = rel => readFileSync(new URL(rel, root), 'utf8');
const app = read('app.js');
const html = read('index.html');
const sw = read('sw.js');
const css = read('styles.css');

// An old-shape store: no schemaVersion, a profile missing newer game
// slices, plus unknown fields from a hypothetical future build.
const oldStore = {
  profiles: [{
    id: 'p1', name: 'David', color: '#c0392b',
    stars: { rover: { 'first-drive': 3 }, dungeon: { floor1: 2 } },
    bests: { rover: { 'first-drive': { best: { stars: 3, chips: 4, bumps: 0 } } } },
    futureField: { keep: 'me' },
  }],
  currentId: 'p1',
  theme: 'cyberdeck',
  musicMode: 'pinned', musicTrack: 'pixel', muted: false,
  iconPos: { rover: { x: 10, y: 20 } },
  futureTopLevel: [1, 2, 3],
};
const migrated = migrateStore(oldStore);
const mp = migrated.profiles[0];

const backup = makeBackup(oldStore, new Date('2026-12-21T12:00:00Z'));
const fromFile = parseBackup(JSON.stringify(backup));
const code = backupToCode(backup);
const fromCode = parseBackup(code);
const fromRaw = parseBackup(JSON.stringify(oldStore));

const current = {
  profiles: [{
    id: 'p1', name: 'David', color: '#c0392b',
    stars: { rover: { 'first-drive': 1, corridor: 2 }, lights: {}, runner: {} },
    bests: { rover: {}, lights: { starter: { best: { moves: 2, hints: 0, stars: 3 } } },
             runner: { 'flip-chill': 300 } },
  }],
  currentId: 'p1', theme: 'retro', muted: true,
};
const imported = {
  profiles: [
    { id: 'other-device-id', name: 'david', color: '#2471a3',
      stars: { rover: { 'first-drive': 3 }, lights: { starter: 3 }, runner: {} },
      bests: { rover: {}, lights: { starter: { best: { moves: 1, hints: 0, stars: 3 } } },
               runner: { 'flip-chill': 120 } } },
    { id: 'p2', name: 'Hannah', color: '#1e8449',
      stars: { rover: {}, lights: {}, runner: { 'jump-turbo': 2 } },
      bests: { rover: {}, lights: {}, runner: {} } },
  ],
  currentId: 'p2', theme: 'pixel', muted: false,
  iconPosPhone: { lights: { x: 5, y: 6 } },
};
const merged = mergeStores(current, imported);
const md = merged.profiles.find(p => p.name === 'David');

let threw = 0;
for (const bad of ['', 'not json', '{"profiles":"nope"}', 'GP1.@@@']) {
  try { parseBackup(bad); } catch (e) { threw++; }
}

const checks = [
  ['migration stamps schema version', migrated.schemaVersion === SCHEMA_VERSION],
  ['migration initializes missing game slices',
    mp.stars.lights && mp.stars.runner && mp.bests.lights && mp.bests.runner &&
    mp.stars.dungeon && mp.bests.dungeon &&
    mp.stars.kingdom && mp.bests.kingdom &&
    mp.stars.breaker && mp.bests.breaker &&
    mp.stars.missile && mp.bests.missile],
  ['migration preserves existing stars/bests',
    mp.stars.rover['first-drive'] === 3 &&
    mp.bests.rover['first-drive'].best.chips === 4],
  ['migration preserves unknown game slice + fields',
    mp.stars.dungeon.floor1 === 2 && mp.futureField.keep === 'me' &&
    migrated.futureTopLevel.length === 3],
  ['migration preserves theme/music/icons/current player',
    migrated.theme === 'cyberdeck' && migrated.musicTrack === 'pixel' &&
    migrated.iconPos.rover.x === 10 && migrated.currentId === 'p1'],
  ['migration does not mutate its input', !('schemaVersion' in oldStore)],
  ['fresh store is migrated + empty',
    freshStore().schemaVersion === SCHEMA_VERSION &&
    freshStore().profiles.length === 0],
  ['backup envelope carries kind, version, date',
    backup.kind === 'game-portal-backup' &&
    backup.schemaVersion === SCHEMA_VERSION &&
    backup.exportedAt.startsWith('2026-12-21')],
  ['backup filename carries the date',
    backupFilename(new Date('2026-12-21T12:00:00Z')) ===
      'game-portal-backup-2026-12-21.json'],
  ['file roundtrip preserves progress + unknown fields',
    fromFile.store.profiles[0].stars.rover['first-drive'] === 3 &&
    fromFile.store.profiles[0].futureField.keep === 'me' &&
    fromFile.summary.players === 1 && fromFile.summary.stars === 5],
  ['code roundtrip preserves progress (unicode-safe)',
    code.startsWith('GP1.') &&
    fromCode.store.profiles[0].name === 'David' &&
    fromCode.summary.stars === 5],
  ['raw store JSON also imports', fromRaw.summary.players === 1],
  ['invalid backups are rejected with an error', threw === 4],
  ['summarize counts players and stars',
    summarizeStore(migrated).players === 1 &&
    summarizeStore(migrated).stars === 5],
  ['merge matches by name and keeps higher stars',
    merged.profiles.length === 2 &&
    md.stars.rover['first-drive'] === 3 && md.stars.rover.corridor === 2 &&
    md.stars.lights.starter === 3],
  ['merge keeps better bests, never lowers runner distance',
    md.bests.lights.starter.best.moves === 1 &&
    md.bests.runner['flip-chill'] === 300],
  ['merge adds new players with their stars',
    merged.profiles.some(p => p.name === 'Hannah' &&
      p.stars.runner['jump-turbo'] === 2)],
  ['merge keeps this device theme, fills missing icon layout',
    merged.theme === 'retro' && merged.iconPosPhone.lights.x === 5],
  ['app loads through migration and saves it back',
    app.includes('migrateStore(parsed)') && app.includes('freshStore()')],
  ['backup UI: two plain sections, code demoted to Other ways',
    app.includes('>Save a copy</h4>') && app.includes('>Restore</h4>') &&
    app.includes('Download backup file') &&
    app.includes('Share it to a safe folder') &&
    app.includes('Choose backup file…') &&
    app.includes('Check the player and star counts, then confirm.') &&
    app.includes('<details class="backup-other-ways">') &&
    !app.includes('<details class="backup-other-ways" open') &&
    app.includes('Other ways <span>backup code</span>') &&
    app.includes('backup-copy') && app.includes('backup-import-code') &&
    app.indexOf('backup-other-ways') > app.indexOf('backup-import-file') &&
    !app.includes('Back up or restore') &&
    !app.includes('Download a backup file, copy a backup code, or import one')],
  ['restore defaults to Merge, both choices explained in one line',
    app.includes('value="merge" checked') &&
    app.includes('Keep the higher stars and bests. Nobody loses progress.') &&
    app.includes('Use only the backup. What is on this device now is overwritten.') &&
    app.includes("input[name=\"backup-mode\"]:checked") &&
    app.includes('window.confirm')],
  ['Backup is its own desktop icon, Start entry, and window',
    html.includes('class="icon" data-open="backup"') &&
    html.includes('<span>Backup</span>') &&
    html.includes('id="win-backup"') && html.includes('id="backup-root"') &&
    html.includes('<button type="button" data-open="backup">💾 Backup</button>') &&
    !html.includes('data-open="players">💾')],
  ['backup controls render in Backup window, not Who\'s Playing',
    app.includes('function renderBackup()') &&
    app.includes("document.getElementById('backup-root')") &&
    app.includes("if (id === 'backup' && wasHidden) renderBackup();") &&
    (() => {
      const players = app.slice(app.indexOf('function renderPlayers'),
        app.indexOf('function escapeHtml'));
      return !players.includes('backup-download') &&
        !players.includes('backup-import-file') &&
        players.includes('backup-pointer') &&
        players.includes("openWindow('backup')");
    })()],
  ['Backup window: current summary up top, one plain safety line',
    app.includes('backup-summary') &&
    app.indexOf('backup-summary') < app.indexOf('Save a copy') &&
    app.includes('Saved in this browser on this device. Updates keep it; clearing site data can erase it.') &&
    !app.includes('Where it lives') && !app.includes('Other devices')],
  ['Who\'s Playing stack has real gaps; no glow overlap',
    css.includes('#players-root {\n  display: grid; align-content: start; gap: 16px;') &&
    css.includes('#players-root { gap: 18px; }') &&
    css.includes('.backup-pointer {\n  position: relative; z-index: 0;') &&
    !css.includes('0 0 12px rgba(0,229,176,.5)') &&
    app.includes('body.scrollHeight + 16')],
  ['update toast offers reload and flushes save first',
    app.includes('New version ready.') && app.includes('showUpdateToast') &&
    app.includes('controllerchange') && app.includes('updatefound') &&
    app.includes('window.location.reload()')],
  ['nothing clears localStorage anywhere',
    !app.includes('localStorage.clear') && !app.includes('localStorage.removeItem') &&
    !sw.includes('localStorage.')],
  ['SW precaches persistence module',
    sw.includes('./persistence.js?v=${ASSET_VERSION}')],
  ['plain-language progress note in README window',
    html.includes('clearing site data erases') ||
    html.includes("Clearing this site's data")],
  ['share candidates: txt first, then json labels, dated names',
    (() => { const c = backupShareCandidates(new Date('2026-12-23T12:00:00Z'));
      return c.length === 3 &&
        c[0].name === 'game-portal-backup-2026-12-23.txt' && c[0].type === 'text/plain' &&
        c[1].name.endsWith('.json') && c[1].type === 'text/plain' &&
        c[2].name.endsWith('.json') && c[2].type === 'application/json'; })()],
  ['import accepts .txt-labelled backup by content validation',
    parseBackup(JSON.stringify(backup)).summary.players === 1 &&
    app.includes('accept=".json,.txt,application/json,text/plain"')],
  ['weekly reminder due logic: players, 7 days, snooze',
    backupReminderDue({ profiles: [] }, new Date('2026-12-23')) === false &&
    backupReminderDue({ profiles: [{}] }, new Date('2026-12-23')) === true &&
    backupReminderDue({ profiles: [{}], lastBackupAt: '2026-12-20T00:00:00Z' },
      new Date('2026-12-23T00:00:00Z')) === false &&
    backupReminderDue({ profiles: [{}], lastBackupAt: '2026-12-16T00:00:00Z' },
      new Date('2026-12-23T00:00:00Z')) === true &&
    backupReminderDue({ profiles: [{}], backupSnoozedUntil: '2026-12-26T00:00:00Z' },
      new Date('2026-12-23T00:00:00Z')) === false],
  ['share cascade wiring: abort stops, errors named, download fallback',
    app.includes('backup-share') && app.includes('Share backup') &&
    app.includes("e.name === 'AbortError'") &&
    app.includes('Share cancelled — no backup was saved') &&
    app.includes('Sharing failed (${(lastError && lastError.name)') &&
    app.includes('Sharing is not available here, so ') &&
    app.includes('navigator.share({ files: [file] })') &&
    !app.includes("navigator.share({ title")],
  ['last backup tracked only on success/download; reminder banner wired',
    app.includes('store.lastBackupAt = new Date().toISOString()') &&
    app.includes('backupSnoozedUntil') && app.includes('maybeShowBackupReminder') &&
    app.includes('Back up now') && css.includes('.backup-reminder')],
  ['visible build number in Backup + README, decimal scheme noted',
    app.includes("const BUILD_NUMBER = 'v1.1'") &&
    app.includes('Game Portal build ${BUILD_NUMBER}') &&
    html.includes('build v1.1') &&
    app.includes('small fixes take a decimal')],
  ['simple backup + toast styles exist',
    css.includes('.backup-simple') && css.includes('.backup-section') &&
    css.includes('.backup-steps') && css.includes('.backup-mode-choice') &&
    css.includes('.backup-other-ways') && css.includes('.update-toast')],
];

let failed = 0;
for (const [name, ok] of checks) {
  if (!ok) { console.error(`FAIL: ${name}`); failed++; }
}
if (failed) {
  console.error(`${failed} persistence check(s) failed.`);
  process.exit(1);
}
console.log(`All persistence checks passed (${checks.length}).`);
