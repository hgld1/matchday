// Extra puzzles that aren't any day's. Not used by the site yet: practice rounds repeat the day's own questions. This is here for
// a future membership, and the tests keep it working.
// A puzzle is made from a date, so an extra one uses a random date from before the site launched. That way it can never be the
// same puzzle as a day still to come.
const FIRST = Date.UTC(2001, 0, 1), DAYS = 9000; // up to August 2025
export const pastDay = (n = Math.floor(Math.random() * DAYS)) => new Date(FIRST + n * 864e5).toISOString().slice(0, 10);

// The day's puzzles are all checked before release, but these aren't, so any that fails its own check is swapped for another.
export function fresh(game, players, trivia) {
  for (let i = 0; ; i++) {
    const puzzle = game.make(pastDay(), players, trivia);
    try { game.check(puzzle, players, trivia); return puzzle; } catch (e) { if (i > 20) throw e; }
  }
}
