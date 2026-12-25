// Friends' tables: invite codes, and who ranks where. No page or browser dependencies, so the tests can use it.
import { standings } from './standings.js';

export const MAX_TABLES = 10, MAX_PLAYERS = 50; // MAX_PLAYERS is also in firebase/firestore.rules
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0, O, 1, I or L, which are easy to mix up

export const newCode = () => [...crypto.getRandomValues(new Uint32Array(8))].map(n => LETTERS[n % LETTERS.length]).join('');

// The code from whatever someone pastes: the code itself, an invite link, or a message ending in one. Null if there isn't one.
export const readCode = text => {
  const c = text.split('=').pop().toUpperCase().replace(/[\s-]/g, '');
  return c.length === 8 && [...c].every(x => LETTERS.includes(x)) ? c : null;
};

// One friends' table, ranking only the people in it. For a day, people have finished every game and have a place, and rest are still playing or haven't started.
// If long, scores are totals over many days, and rest are those without one.
export function friendTable(table, scores, ids, uid, long = false) {
  const all = Object.entries(table.people).map(([id, p]) => ({ ...scores.find(s => s.uid === id), uid: id, name: p.name, club: p.club }));
  const full = all.filter(p => long ? p.days : p.games && ids.every(id => id in p.games)), ranked = standings(full, uid, long);
  return { ...ranked, rest: all.filter(p => !full.includes(p)).sort((a, b) => (b.total || 0) - (a.total || 0) || a.name.localeCompare(b.name)) };
}
