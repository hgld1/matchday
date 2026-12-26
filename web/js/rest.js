// Keeps a game from bringing something back too soon. Left to chance, the same players and clues return within days.
import { rng } from './lib.js';

// Days before this were drawn without a rest, and stay as they were.
export const RESTED = '2026-12-29';
const dayNo = day => Math.round(Date.parse(day) / 864e5), START = dayNo(RESTED);

/* Everything is split into two halves that take turns, so many days each, and nothing is used twice in one turn: at least a whole
   turn passes before it's back. Nothing is stored: the earlier days of the turn are worked out again. pick gets the day's number,
   a test for names in the half whose turn it is and not used yet, and a function to call with each name it uses. */
export const inTurn = (day, days, split, pick) => {
  const today = dayNo(day), turn = Math.floor((today - START) / days), used = new Set();
  const free = name => !used.has(name) && (rng(split + name)() < .5) === (turn % 2 === 0);
  for (let d = START + turn * days; ; d++) { const z = pick(d, free, name => used.add(name)); if (d === today) return z; }
};
// A day's order goes by name, not by place in the list, so new data hardly changes the days already played.
export const shuffle = (list, seed, name) => list.map(x => [rng(seed + name(x))(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
