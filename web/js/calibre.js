// How good each player was in the Premier League, for the five-a-side. World class and above rests on honours, not fame.
import { sum, apps, main } from './lib.js';

/* Points for a career:
   - each season in the PFA Team of the Year, voted for by the players: 2
   - Player of the Season 3, Golden Boot 2, Golden Glove 1
   - each title won as a regular for the champions: 0.5, up to 2
   - playing time: up to 0.35 for each full season's worth of games, more for clubs that finish higher
   - goals: 1 for every 100
   - being widely known: up to 0.9. It only helps to separate the bottom three grades. */
const FULL = 38, REGULAR = 12; // games in a season, and games a season that make someone a regular
export function career(p, t) {
  const h = t.honours[p.n] || {}, won = k => (t.lists[k][p.n] || []).length;
  const own = 2 * (h.toty || []).length + 3 * won('season') + 2 * won('boot') + won('glove');
  const titles = new Set();
  let time = 0, goals = 0;
  for (const [club, from, to, games, scored, sure] of p.s) {
    if (!games) continue;
    const ys = Object.keys(t.tables).map(Number).filter(y => y >= from && y < (to ?? 9999)), at = ys.map(y => t.tables[y].indexOf(club) + 1).filter(Boolean);
    const count = sure ? games : Math.min(games, at.length * 30); // an unsure spell can include games in lower divisions
    time += count / FULL * (at.length ? (21 - sum(at) / at.length) / 20 : .4);
    if (sure) goals += scored || 0;
    if (count / ys.length >= REGULAR) ys.filter(y => t.tables[y][0] === club).forEach(y => titles.add(y));
  }
  const known = Math.max(0, Math.min(1, (p.k - 40) / 60)) * .9;
  return { own, hof: !!h.hof, score: own + Math.min(2, .5 * titles.size) + .35 * time + (p.G ?? goals) / 100 + (own ? 0 : known) };
}

// Grades run from 0 (Free agent) to 5 (Legendary). The Hall of Fame is always Legendary, and nobody gets past Solid
// without an honour of their own.
const CUTS = [1.1, 1.7, 4, 7, 12];
export const gradeOf = c => {
  if (c.hof) return 5;
  const g = CUTS.filter(x => c.score >= x).length;
  return c.own ? Math.max(g, 2) : Math.min(g, 2);
};

// Players who can be signed, by position and grade. The bottom two grades keep to better-known names.
export function signings(players, t) {
  const pools = {};
  for (const p of players) if (apps(p) >= 30) ((pools[p.p[0]] ??= [[], [], [], [], [], []])[gradeOf(career(p, t))]).push(p);
  for (const l of Object.values(pools)) for (const g of [0, 1]) l[g].length = Math.min(l[g].length, 60);
  return pools;
}

// Why a player has their grade, in a few words.
export function because(p, t) {
  const h = t.honours[p.n] || {}, n = (k, one) => { const c = (t.lists[k][p.n] || []).length; return c ? [c > 1 ? `${c} × ${one}` : one] : []; };
  const l = [...(h.hof ? ['Hall of Fame'] : []), ...(h.toty ? [`${h.toty.length > 1 ? `${h.toty.length} × ` : ''}PFA Team of the Year`] : []), ...n('season', 'Player of the Season'), ...n('boot', 'Golden Boot'), ...n('glove', 'Golden Glove')];
  return l.length ? l.slice(0, 2).join(', ') : `Most games for ${main(p)}`;
}
