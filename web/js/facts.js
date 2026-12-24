// One-line facts shown beside answers in Hidden gems: when someone played or managed, where a club finished, who was in charge.
// Every line comes from the data. If something isn't certain, the line leaves it out.
import { sum, num, ordinal } from './lib.js';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const season = y => y === 1999 ? '1999–2000' : `${y}–${String((y + 1) % 100).padStart(2, '0')}`;
const and = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1);
const uniq = a => [...new Set(a)];
const count = (n, one) => `${num(n)} ${one}${n === 1 ? '' : 's'}`;
const seasons = ys => and(ys.map(season));
const byClub = pairs => and(uniq(pairs.map(x => x[1])).map(c => `${c} in ${seasons(pairs.filter(x => x[1] === c).map(x => x[0]))}`));

/* ---------- players ---------- */
const at = (p, c) => p.s.filter(s => s[0] === c);
const years = list => and(list.map(s => s[2] == null ? `since ${s[1]}` : s[1] === s[2] ? `in ${s[1]}` : `from ${s[1]} to ${s[2]}`));
const known = list => list.every(s => s[5]); // every game was in the Premier League, so the numbers can be shown
const total = (list, col) => sum(list.map(s => s[col] || 0));

export const atClub = (p, c) => { const l = at(p, c); return `At ${c} ${years(l)}${known(l) ? `, with ${count(total(l, 3), 'Premier League game')}` : ''}.`; };
export const atClubs = (p, list) => and([...list].sort((a, b) => at(p, a)[0][1] - at(p, b)[0][1]).map(c => `${c} ${years(at(p, c))}`)) + '.';
export const career = p => `Played for ${and(uniq(p.s.filter(s => s[3]).map(s => s[0])))}.`;
export const record = (p, c) => { const l = at(p, c); return known(l) ? `${total(l, 4) ? `${count(total(l, 4), 'goal')} in ` : ''}${count(total(l, 3), 'game')}, ${years(l)}.` : `At ${c} ${years(l)}.`; };
export const goalsBy = p => {
  const l = p.s.filter(s => s[5]), n = p.G ?? total(l, 4), clubs = uniq(l.map(s => s[0])), of = c => total(at(p, c).filter(s => s[5]), 4);
  const top = clubs.sort((a, b) => of(b) - of(a))[0];
  if (!top || !of(top)) return career(p);
  return `${p.G == null ? 'At least ' : ''}${count(n, 'Premier League goal')}, ${of(top) >= n ? 'all' : of(top)} for ${top}.`;
};
export const award = list => `Won it with ${byClub(list)}.`;

/* ---------- managers ---------- */
const when = (y, m) => `${MONTHS[m - 1]} ${y}`, stamp = (y, m) => y * 12 + m;
const spell = s => s[2] == null ? `since ${when(s[1], s[4])}` : s[1] === s[2] && s[4] === s[5] ? `in ${when(s[1], s[4])}` : `from ${when(s[1], s[4])} to ${when(s[2], s[5])}`;
const place = (t, c, y) => (t.tables[y] || []).indexOf(c) + 1;
// Who was in charge of a club when a season ended, if that's certain.
export const boss = (t, c, y) => {
  const end = stamp(y + 1, 5), l = t.managers.flatMap(m => m.s.map(s => [m, s])).filter(([, s]) => s[0] === c && stamp(s[1], s[4]) <= end && (s[2] == null || stamp(s[2], s[5]) >= end));
  return l.length === 1 ? { n: l[0][0].n, all: stamp(l[0][1][1], l[0][1][4]) <= stamp(y, 8) } : null;
};
const under = (t, c, y) => { const b = boss(t, c, y); return !b ? '' : b.all ? ` under ${b.n}` : `, with ${b.n} in charge by the end`; };
const best = (t, c, ok) => {
  const ys = Object.keys(t.tables).map(Number).filter(y => place(t, c, y) && ok(y)), top = Math.min(...ys.map(y => place(t, c, y)));
  return ys.length ? { top, ys: ys.filter(y => place(t, c, y) === top) } : null;
};
export const inCharge = (t, m, c) => {
  const b = best(t, c, y => boss(t, c, y)?.n === m.n), l = m.s.filter(s => s[0] === c && !s[3]).sort((x, y) => x[1] - y[1]);
  return `In charge ${and(l.map(spell))}.${!b ? '' : b.top === 1 ? (b.ys.length > 3 ? ` Champions ${b.ys.length} times.` : ` Champions in ${seasons(b.ys)}.`) : ` Best finish: ${ordinal(b.top)} in ${b.ys.length > 2 ? `${b.ys.length} seasons` : seasons(b.ys)}.`}`;
};
export const managed = (t, m) => {
  const l = m.s.filter(s => !s[3]).sort((x, y) => x[1] - y[1]), c = uniq(l.map(s => s[0]));
  return c.length === 1 ? `Managed ${c[0]}. ${inCharge(t, m, c[0])}` : `Managed ${and(c)}.`;
};
const reigns = (t, ok) => Object.keys(t.titles).map(Number).filter(ok).map(y => [y, t.tables[y][0]]);
export const wonAs = (t, m) => { const l = reigns(t, y => t.titles[y] === m.n), c = uniq(l.map(x => x[1])); return c.length === 1 && l.length > 4 ? `Won it ${l.length} times with ${c[0]}, first in ${season(l[0][0])}.` : `Won it with ${byClub(l)}.`; };

/* ---------- clubs ---------- */
export const champions = (t, c) => {
  const ys = reigns(t, () => true).filter(x => x[1] === c).map(x => x[0]);
  return ys.length > 2 ? `Champions ${ys.length} times, most recently in ${season(ys.at(-1))} under ${t.titles[ys.at(-1)]}.` : `Champions in ${and(ys.map(y => `${season(y)} under ${t.titles[y]}`))}.`;
};
export const finish = (t, c) => {
  const b = best(t, c.n, () => true);
  if (!b) return 'In its first Premier League season.';
  if (b.top === 1) return champions(t, c.n);
  return b.ys.length === 1 ? `Finished ${ordinal(b.top)} in ${season(b.ys[0])}${under(t, c.n, b.ys[0])}.` : `Best finish: ${ordinal(b.top)}, ${b.ys.length > 3 ? `${b.ys.length} times` : `in ${seasons(b.ys)}`}.`;
};
export const stays = (t, c) => {
  const ys = Object.keys(t.tables).map(Number).filter(y => place(t, c.n, y));
  return `In it for ${and([...ys.map(y => `${season(y)} (${ordinal(place(t, c.n, y))})`), ...(c.now ? ['this season'] : [])])}.`;
};
export const history = (t, c) => `${count(c.seasons, 'season')}. ${finish(t, c)}`;
