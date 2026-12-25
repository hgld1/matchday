// Practice rounds: a finished game again, with other questions. Nothing about them is saved or sent.
// A puzzle is made from a date, so a practice one uses a random date from before the site launched. That way it can never
// give away the questions of a day still to come, or repeat today's.
const FIRST = Date.UTC(2001, 0, 1), DAYS = 9000; // up to August 2025
export const pastDay = (n = Math.floor(Math.random() * DAYS)) => new Date(FIRST + n * 864e5).toISOString().slice(0, 10);

// The day's puzzles are all checked before release, but these aren't, so any that fails its own check is swapped for another.
export function fresh(game, players, trivia) {
  for (let i = 0; ; i++) {
    const puzzle = game.make(pastDay(), players, trivia);
    try { game.check(puzzle, players, trivia); return puzzle; } catch (e) { if (i > 20) throw e; }
  }
}
