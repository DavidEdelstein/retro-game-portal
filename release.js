// Release tags + feedback (David Dec 22): new games carry a badge so
// returning players spot them, and a beta badge sets expectations
// while a game is still being polished and debugged.
//
// To launch a future game: set its `released` date (YYYY-MM-DD) and
// `beta: true`. It shows BETA while beta is on (beta wins over NEW);
// flip beta off when it settles and it shows NEW until 14 days after
// its release date, then no badge. Established games from before
// tagging keep `released: null` and never badge.

export const FEEDBACK_EMAIL = 'edelstein.ds@gmail.com';
export const NEW_BADGE_DAYS = 14;

export const GAME_RELEASES = {
  rover:   { name: 'Rover Commands',  released: null,         beta: false },
  lights:  { name: 'Lights Out',      released: null,         beta: false },
  runner:  { name: 'Runner',          released: null,         beta: false },
  dungeon: { name: 'Dungeon Crawler', released: null,         beta: false },
  kingdom: { name: 'Tiny Kingdom',    released: '2026-12-21', beta: true },
  breaker: { name: 'Brick Breaker',   released: '2026-12-21', beta: false },
  missile: { name: 'Missile Defense', released: '2026-12-21', beta: false },
};

export const BETA_NOTE =
  '🧪 Beta: this game is new and still being polished — rough edges ' +
  'and bugs are expected while it settles. Feedback welcome!';

// 'BETA' while beta (takes precedence), else 'NEW' for the first
// NEW_BADGE_DAYS days after release, else null.
export function releaseBadge(gameId, now = new Date()) {
  const rel = GAME_RELEASES[gameId];
  if (!rel) return null;
  if (rel.beta) return 'BETA';
  if (!rel.released) return null;
  const releasedAt = new Date(rel.released + 'T00:00:00');
  if (Number.isNaN(releasedAt.getTime())) return null;
  const ageMs = now.getTime() - releasedAt.getTime();
  if (ageMs < 0) return null; // not out yet
  return ageMs < NEW_BADGE_DAYS * 24 * 60 * 60 * 1000 ? 'NEW' : null;
}

// mailto: with a prefilled template so feedback arrives with the
// three things that make it actionable: which game, what happened,
// and what device. Opens the player's own mail app (Gmail etc.).
export function feedbackHref(gameName = null, device = '') {
  const subject = 'Game Portal feedback';
  const body = [
    `Game: ${gameName || ''}`,
    'What happened: ',
    `Device: ${device || ''}`,
    '',
    '(Anything else — what you expected, what you liked:)',
  ].join('\n');
  return `mailto:${FEEDBACK_EMAIL}` +
    `?subject=${encodeURIComponent(subject)}` +
    `&body=${encodeURIComponent(body)}`;
}
