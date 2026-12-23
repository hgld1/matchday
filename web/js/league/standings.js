// Turns the day's results into rankings. No page or browser dependencies, so the tests can use it.
import { sum } from '../lib.js';

const mean = a => a.length ? sum(a) / a.length : 0;


// Adds newly finished games to a saved day. Scores, name and club already saved for the day never change.
export function merge(saved, fresh) {
  if (!saved) return fresh;
  const added = fresh.order.filter(id => !(id in saved.games));
  if (!added.length) return null;
  const games = { ...saved.games };
  for (const id of added) games[id] = fresh.games[id];
  return { name: saved.name, club: saved.club, games, order: [...saved.order, ...added], total: sum(Object.values(games)) };
}

// How one game went against everyone who has finished it today.
export function gameRank(scores, uid, id) {
  const played = scores.filter(s => id in s.games), me = played.find(s => s.uid === uid);
  if (!me) return null;
  const others = played.length - 1, fans = played.filter(s => s.club === me.club), better = l => l.filter(s => s.games[id] > me.games[id]).length;
  return {
    others, club: me.club, fans: fans.length, place: better(fans) + 1,
    beaten: others ? Math.round(played.filter(s => s.games[id] < me.games[id]).length / others * 100) : null,
  };
}

// Where someone stands so far, however many games they've finished. They are compared with each other player on the
// games both have finished, so someone who has played less isn't ahead or behind for it.
export function soFar(scores, uid) {
  const me = scores.find(s => s.uid === uid);
  if (!me) return null;
  const gaps = scores.filter(s => s !== me).map(s => { const both = Object.keys(me.games).filter(id => id in s.games); return both.length ? sum(both.map(id => s.games[id] - me.games[id])) : null; }).filter(x => x !== null);
  return { place: 1 + gaps.filter(x => x > 0).length, of: gaps.length + 1 };
}

// Runs of days played, from dates like "2026-12-23" in any order. Today only adds to a streak: not having played yet doesn't end it.
export function streaks(days, today) {
  const set = new Set(days), step = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);
  const back = d => { let n = 0; while (set.has(d)) { n++; d = step(d, -1); } return n; };
  return { now: back(set.has(today) ? today : step(today, -1)), best: Math.max(0, ...[...set].filter(d => !set.has(step(d, 1))).map(back)), days: set.size };
}

// The table for people who have finished every game.
export function standings(scores, uid) {
  const sorted = [...scores].sort((a, b) => b.total - a.total);
  // equal totals share a place: 1, 2, 2, 4
  const people = sorted.map(s => ({ ...s, place: 1 + sorted.filter(o => o.total > s.total).length }));
  const me = people.find(p => p.uid === uid) || null;
  const by = {};
  for (const p of people) (by[p.club] ??= []).push(p.total);
  const ranked = Object.entries(by).filter(([club]) => club !== 'Neutral').map(([club, t]) => ({ club, fans: t.length, average: mean(t) })).sort((a, b) => b.average - a.average);
  const clubs = ranked.map(c => ({ ...c, place: 1 + ranked.filter(o => o.average > c.average).length }));
  const mine = me && clubs.find(c => c.club === me.club) || null;
  const others = me ? people.filter(p => p.club !== me.club).map(p => p.total) : [];
  return { people, me, clubs, mine, others: others.length ? mean(others) : null, beaten: me ? people.filter(p => p.total < me.total).length : 0 };
}

// The line at the top of the club table.
export function verdict({ me, mine, others }) {
  if (!mine) return null;
  if (others == null) return `Only ${me.club} fans have finished so far.`;
  const gap = Math.round(mine.average) - Math.round(others), who = mine.fans === 1 ? `You're the only ${me.club} fan so far, and you have` : `${me.club} fans have`;
  return gap === 0 ? `${who} exactly as much ball knowledge as everyone else today.` : `${who} ${gap > 0 ? 'more' : 'less'} ball knowledge than everyone else today.`;
}
