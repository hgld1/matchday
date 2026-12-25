// Turns the day's results into rankings. No page or browser dependencies, so the tests can use it.
import { sum, num, ordinal } from '../lib.js';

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

// The parts of a table, named after the league's. With 20 people: 1 champion, 2nd to 4th title contenders, 5th to 7th in Europe,
// 8th to 14th mid-table, 15th to 17th safe and 3 going down.
export const ZONES = { champions: 'Champions', contenders: 'Title contenders', europe: 'European football', midtable: 'Mid-table', safety: 'Safety', relegation: 'Relegation zone' };
// How many people get each tag, not counting the champion. Whoever is left is mid-table, and there's always someone if anyone is safe.
export const bands = n => {
  const few = Math.max(1, Math.round(n * .15)), title = n < 3 ? 0 : few, europe = n < 4 ? 0 : Math.max(1, Math.round(n * .3) - few), down = n < 2 ? 0 : few;
  return { title, europe, safe: Math.max(0, Math.min(few, Math.floor((n - 1 - title - europe - down) / 2))), down };
};
export function zone(place, n) {
  if (n < 2) return null;
  const { title, europe, safe, down } = bands(n);
  return place === 1 ? 'champions' : place > n - down ? 'relegation' : place <= 1 + title ? 'contenders' : place <= 1 + title + europe ? 'europe' : place > n - down - safe ? 'safety' : 'midtable';
}

// The first day of a table that isn't just today's: weeks start on Sunday and months on the 1st.
export const PERIODS = { day: 'today', week: 'this week', month: 'this month', all: '' };
export const since = (period, today) => {
  if (period === 'month') return today.slice(0, 8) + '01';
  const d = new Date(today + 'T00:00Z'); // read as UTC throughout, so clocks changing can't shift it
  return new Date(d - (period === 'week' ? d.getUTCDay() * 864e5 : 0)).toISOString().slice(0, 10);
};
// Adds up saved days into {uid, name, club, total, days} for each person. The nickname and club are from their latest day.
export function addUp(scores) {
  const by = {};
  for (const s of [...scores].sort((a, b) => a.day < b.day ? -1 : 1)) { const p = by[s.uid]; by[s.uid] = { uid: s.uid, name: s.name, club: s.club, total: (p?.total || 0) + s.total, days: (p?.days || 0) + 1 }; }
  return Object.values(by);
}
// The all-time totals, put right by the days we've seen: anyone missing from them, or behind their own days, gets those instead.
export function catchUp(totals, recent) {
  const by = Object.fromEntries(totals.map(t => [t.uid, t]));
  for (const p of recent) if (!by[p.uid] || by[p.uid].total < p.total) by[p.uid] = p;
  return Object.values(by);
}

// Who is ahead when two people are level, so there is only ever one champion. For a day: the best single game, then the next
// best, and so on. For anything longer: fewer days played. If even that is level, nicknames in alphabetical order.
const countBack = (a, b) => { const [x, y] = [a, b].map(s => Object.values(s.games || {}).sort((p, q) => q - p)), i = x.findIndex((v, i) => v !== y[i]); return i < 0 ? 0 : (y[i] || 0) - x[i]; };
const byName = (a, b) => (a.name || '').localeCompare(b.name || '') || (a.uid < b.uid ? -1 : 1);
const ofDay = (a, b) => b.total - a.total || countBack(a, b) || byName(a, b);
const ofMany = (a, b) => b.total - a.total || a.days - b.days || byName(a, b);

// A table. For a day, scores are the people who have finished every game. If long, they are {total, days} for each person,
// and clubs are ranked by points per day played.
export function standings(scores, uid, long = false) {
  const people = [...scores].sort(long ? ofMany : ofDay).map((s, i, l) => ({ ...s, place: i + 1, zone: zone(i + 1, l.length) }));
  const me = people.find(p => p.uid === uid) || null, average = l => sum(l.map(p => p.total)) / sum(l.map(p => long ? p.days : 1));
  const by = {};
  for (const p of people) (by[p.club] ??= []).push(p);
  const ranked = Object.entries(by).filter(([club]) => club !== 'Neutral').map(([club, l]) => ({ club, fans: l.length, average: average(l) })).sort((a, b) => b.average - a.average);
  const clubs = ranked.map(c => ({ ...c, place: 1 + ranked.filter(o => o.average > c.average).length }));
  const mine = me && clubs.find(c => c.club === me.club) || null;
  return { people, me, clubs, mine, beaten: me ? people.length - me.place : 0 };
}

// The lines at the top of the club table: where your club is, and which club has the best average. period is one of PERIODS.
export function clubLines({ me, mine, clubs }, period = 'day', club = me?.club) {
  if (!clubs.length) return null;
  const when = PERIODS[period] && ' ' + PERIODS[period], n = clubs.length, top = clubs.filter(c => c.place === 1).map(c => c.club), points = `${Math.round(clubs[0].average)} points${period === 'day' ? '' : ' a day'}`;
  const you = !club || club === 'Neutral' ? '' : !mine ? `${club} don't have a place${when || ' yet'}.` : n === 1 ? `${club} are the only club with a place${when} so far.` : `${club} are ${ordinal(mine.place)} of ${n} clubs${when}.`;
  const names = top.length > 1 ? top.slice(0, -1).join(', ') + ' and ' + top.at(-1) : top[0];
  return { you, best: n === 1 && mine ? `Their fans average ${points}.` : `${names} ${top.length > 1 ? 'are level on' : 'have'} the highest average, with ${points}.` };
}

// One person's place in a few words, for the home page: where they are, and who to catch or stay ahead of.
export function summary({ people, me }) {
  if (!me) return null;
  const n = people.length, gap = o => { const g = Math.abs(o.total - me.total); return `${num(g)} point${g === 1 ? '' : 's'}`; };
  const other = people[me.place === 1 ? 1 : me.place - 2];
  return { place: n === 1 ? '1st so far' : `${ordinal(me.place)} of ${num(n)}`, chase: !other ? 'Nobody else has played yet.' : other.total === me.total ? `Level on points with ${other.name}.` : me.place === 1 ? `${gap(other)} ahead of ${other.name}.` : `${gap(other)} behind ${other.name} in ${ordinal(other.place)}.` };
}
