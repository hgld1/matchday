// Turns the day's results into rankings. No page or browser dependencies, so the tests can use it.
import { sum } from '../lib.js';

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
  const on = (s, ids) => ({ games: Object.fromEntries(ids.map(id => [id, s.games[id]])) });
  const gaps = scores.filter(s => s !== me).map(s => { const both = Object.keys(me.games).filter(id => id in s.games); return both.length ? sum(both.map(id => s.games[id] - me.games[id])) || countBack(on(me, both), on(s, both)) : null; }).filter(x => x !== null);
  return { place: 1 + gaps.filter(x => x > 0).length, of: gaps.length + 1 };
}

// Runs of days played, from dates like "2026-12-23" in any order. Today only adds to a streak: not having played yet doesn't end it.
export function streaks(days, today) {
  const set = new Set(days), step = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);
  const back = d => { let n = 0; while (set.has(d)) { n++; d = step(d, -1); } return n; };
  return { now: back(set.has(today) ? today : step(today, -1)), best: Math.max(0, ...[...set].filter(d => !set.has(step(d, 1))).map(back)), days: set.size };
}

// The parts of a table, named after the league's. With 20 people: 1 champion, 2nd to 4th title contenders, 5th to 7th in Europe, 3 going down.
export const ZONES = { champions: 'Champions', contenders: 'Title contenders', europe: 'European football', midtable: 'Mid-table', relegation: 'Relegation zone' };
// How many people get each tag, not counting the champion. Whoever is left is mid-table.
export const bands = n => {
  const few = Math.max(1, Math.round(n * .15));
  return { title: n < 3 ? 0 : few, europe: n < 4 ? 0 : Math.max(1, Math.round(n * .3) - few), down: n < 2 ? 0 : few };
};
export function zone(place, n) {
  if (n < 2) return null;
  const { title, europe, down } = bands(n);
  return place === 1 ? 'champions' : place > n - down ? 'relegation' : place <= 1 + title ? 'contenders' : place <= 1 + title + europe ? 'europe' : 'midtable';
}

// Who is ahead when two people are level, so there is only ever one champion. For a day: the best single game, then the next
// best, and so on. For all time: fewer days played. If even that is level, nicknames in alphabetical order.
const countBack = (a, b) => { const [x, y] = [a, b].map(s => Object.values(s.games || {}).sort((p, q) => q - p)), i = x.findIndex((v, i) => v !== y[i]); return i < 0 ? 0 : (y[i] || 0) - x[i]; };
const byName = (a, b) => (a.name || '').localeCompare(b.name || '') || (a.uid < b.uid ? -1 : 1);
const ofDay = (a, b) => b.total - a.total || countBack(a, b) || byName(a, b);
const ofAllTime = (a, b) => b.total - a.total || a.days - b.days || byName(a, b);

// A table. For a day, scores are the people who have finished every game. For all time, they are {total, days} for each person,
// and clubs are ranked by points per day played.
export function standings(scores, uid, allTime = false) {
  const people = [...scores].sort(allTime ? ofAllTime : ofDay).map((s, i, l) => ({ ...s, place: i + 1, zone: zone(i + 1, l.length) }));
  const me = people.find(p => p.uid === uid) || null, average = l => sum(l.map(p => p.total)) / sum(l.map(p => allTime ? p.days : 1));
  const by = {};
  for (const p of people) (by[p.club] ??= []).push(p);
  const ranked = Object.entries(by).filter(([club]) => club !== 'Neutral').map(([club, l]) => ({ club, fans: l.length, average: average(l) })).sort((a, b) => b.average - a.average);
  const clubs = ranked.map(c => ({ ...c, place: 1 + ranked.filter(o => o.average > c.average).length }));
  const mine = me && clubs.find(c => c.club === me.club) || null, others = me ? people.filter(p => p.club !== me.club) : [];
  return { people, me, clubs, mine, others: others.length ? average(others) : null, beaten: me ? people.length - me.place : 0 };
}

// The line at the top of the club table.
export function verdict({ me, mine, others }, allTime = false) {
  if (!mine) return null;
  if (others == null) return allTime ? `Only ${me.club} fans have played so far.` : `Only ${me.club} fans have finished so far.`;
  const gap = Math.round(mine.average) - Math.round(others), who = mine.fans === 1 ? `You're the only ${me.club} fan so far, and you have` : `${me.club} fans have`, when = allTime ? '' : ' today';
  return gap === 0 ? `${who} exactly as much ball knowledge as everyone else${when}.` : `${who} ${gap > 0 ? 'more' : 'less'} ball knowledge than everyone else${when}.`;
}
