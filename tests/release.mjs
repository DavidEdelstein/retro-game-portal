// Release tags + feedback: badge precedence/window and mailto shape.
import { GAME_RELEASES, NEW_BADGE_DAYS, BETA_NOTE,
  releaseBadge, feedbackHref, FEEDBACK_EMAIL } from '../release.js';

const checks = [];
const at = iso => new Date(iso + 'T12:00:00');

// Beta wins over NEW, and keeps showing past the NEW window.
checks.push(['beta games badge BETA on release week',
  releaseBadge('kingdom', at('2026-12-23')) === 'BETA' &&
  releaseBadge('breaker', at('2026-12-23')) === 'BETA' &&
  releaseBadge('missile', at('2026-12-23')) === 'BETA']);
checks.push(['beta badge persists past 14 days while beta is on',
  releaseBadge('breaker', at('2027-02-01')) === 'BETA']);
// Established (pre-tag) games never badge.
checks.push(['older games carry no badge',
  ['rover', 'lights', 'runner', 'dungeon']
    .every(id => releaseBadge(id, at('2026-12-23')) === null)]);
checks.push(['unknown game carries no badge',
  releaseBadge('nope', at('2026-12-23')) === null]);

// NEW window logic, exercised by temporarily flipping a beta game to
// settled (same data shape a future launch will use).
const saved = GAME_RELEASES.breaker.beta;
GAME_RELEASES.breaker.beta = false;
checks.push(['settled game badges NEW inside 14 days',
  releaseBadge('breaker', at('2026-12-21')) === 'NEW' &&
  releaseBadge('breaker', at('2027-01-03')) === 'NEW']);
checks.push(['NEW badge gone at/after 14 days',
  releaseBadge('breaker', at('2027-01-04')) === null &&
  releaseBadge('breaker', at('2027-03-01')) === null]);
checks.push(['no badge before release date',
  releaseBadge('breaker', at('2026-12-20')) === null]);
GAME_RELEASES.breaker.beta = saved;
checks.push(['NEW window is 14 days', NEW_BADGE_DAYS === 14]);

// Feedback mailto: right address, subject, and template fields.
const href = feedbackHref('Tiny Kingdom', 'Phone');
const decoded = decodeURIComponent(href);
checks.push(['feedback opens mail to David',
  href.startsWith(`mailto:${FEEDBACK_EMAIL}?`) &&
  FEEDBACK_EMAIL === 'edelstein.ds@gmail.com']);
checks.push(['feedback subject is Game Portal feedback',
  decoded.includes('subject=Game Portal feedback')]);
checks.push(['feedback body prefilled with game/what/device',
  decoded.includes('Game: Tiny Kingdom') &&
  decoded.includes('What happened:') &&
  decoded.includes('Device: Phone')]);
checks.push(['generic feedback leaves game blank to fill in',
  decodeURIComponent(feedbackHref()).includes('Game: \n')]);
checks.push(['beta disclaimer sets expectations + invites feedback',
  /still being polished/.test(BETA_NOTE) &&
  /Feedback welcome/.test(BETA_NOTE)]);

let failed = 0;
for (const [name, ok] of checks) {
  if (!ok) { failed++; console.error('FAIL:', name); }
}
if (failed) { console.error(`${failed} release checks failed`); process.exit(1); }
console.log(`All release checks passed (${checks.length}).`);
