// Trivia questions for Hidden gems, with an estimate of how many of 1,000 Premier League fans would name each answer.
import { take, sum, fold, apps, appsFor, main, sureOf, maybeAt } from './lib.js';
import { kit } from './shirts.js';
import * as say from './facts.js';
import { isFrom } from './nations.js';

const FULL = { 'Man United': 'Manchester United', 'Man City': 'Manchester City', "Nott'm Forest": 'Nottingham Forest', Wolves: 'Wolverhampton Wanderers', QPR: 'Queens Park Rangers', 'Sheff United': 'Sheffield United', 'Sheff Wed': 'Sheffield Wednesday', Tottenham: 'Spurs', 'West Brom': 'West Bromwich Albion' };

const closeness = a => a / (a + 45);

export const prepareTrivia = (raw, players) => ({
  ...raw,
  // page views show who English readers look up now, language editions show lasting fame, and appearances keep brief visitors down
  fame: new Map(players.map(p => [p, Math.pow((raw.views[p.n] || 200) * p.k, .8) * closeness(apps(p))])),
  // what can be typed for each kind of answer
  pools: {
    player: players,
    club: Object.keys(kit).map(n => ({ n, f: fold(FULL[n] ? `${n} ${FULL[n]}` : n) })).sort((a, b) => a.n.localeCompare(b.n)),
    manager: raw.managers.map(m => ({ n: m.n, f: fold(m.n) })),
  },
});

const UNSURE = 150; // our records can't rule these answers out, so they count, but never as a hidden gem

/* The estimate. Each answer has a strength (how well known it is, and how closely tied to the question). The average fan
   can name a handful, so the strengths are scaled until the expected number named per fan is that handful. */
export function survey(list, named) {
  const top = Math.max(...list.map(a => a.x)), w = list.map(a => Math.pow(a.x / top, 1.25));
  let lo = 0, hi = 1e6;
  for (let i = 0; i < 60; i++) { const m = Math.sqrt((lo + 1e-9) * hi); if (sum(w.map(v => .8 * (1 - Math.exp(-m * v)))) > named) hi = m; else lo = m; }
  return list.map((a, i) => ({ n: a.n, fact: a.fact, sure: a.sure !== false, fans: Math.max(a.sure === false ? UNSURE : 0, Math.round(800 * (1 - Math.exp(-hi * w[i])))) }));
}

const PL = 'Premier League';
const permanent = m => m.s.filter(s => !s[3]);
const nats = (list, min) => { const c = {}; for (const x of list) if (x.c) c[x.c] = (c[x.c] || 0) + 1; return Object.keys(c).filter(n => c[n] >= min).sort(); };

// Each maker returns [question, kind of answer, answers, maybes] or nothing if it doesn't work out today. Maybes are names the
// records can't settle. Naming one costs nothing: the player is asked for another.
// fact(x) writes the line shown beside an answer. It only runs when that answer is on screen.
const player = (t, ask, list, fact, x = () => 1, sure = () => true, maybe = []) => [ask, 'player', list.map(p => ({ n: p.n, fact: () => fact(p), x: t.fame.get(p) * x(p), sure: sure(p) })), maybe.map(p => p.n)];
const manager = (ask, list, fact, x = () => 1) => [ask, 'manager', list.map(m => ({ n: m.n, fact: () => fact(m), x: Math.pow(m.v + 300, .7) * x(m) }))];
const club = (ask, list, fact) => [ask, 'club', list.map(c => ({ n: c.n, fact: () => fact(c), x: Math.pow(c.v, .8) * (c.now ? 1.4 : 1) }))];
const winners = (t, players, key, ask) => player(t, ask, Object.keys(t.lists[key]).map(n => players.find(p => p.n === n)).filter(Boolean), p => say.award(t.lists[key][p.n]));

const from = nat => (/^(Netherlands|Republic|Czech Republic|United|Democratic|Gambia)/.test(nat) ? 'the ' : '') + nat;
const goals = (p, sure) => p.G ?? sum(p.s.filter(s => !sure || s[5]).map(s => s[4] || 0)); // sure: only what is certainly in the Premier League
const clubCount = (p, sure) => new Set(p.s.filter(s => s[3] && (!sure || sureOf(p, s[0]))).map(s => s[0])).size;
// Data from before 25 December 2026 has no seasons to go by, so its clubs are taken as given.
const proven = (p, club) => p.s[0].length < 7 || sureOf(p, club);
const mostClubs = p => new Set([...p.s, ...(p.m || [])].map(s => s[0])).size;
const spellsAt = (p, c) => p.s.filter(s => s[0] === c);
// "20 or more goals for Leeds". A total is certain if every game at the club was in the Premier League.
const forClub = (t, ps, c, min, col, what) => {
  const at = (p, sure) => sum(spellsAt(p, c).filter(s => !sure || s[5]).map(s => s[col] || 0));
  return player(t, `Name a player with ${min} or more ${PL} ${what} for ${c}.`, ps.filter(p => at(p) >= min), p => say.record(p, c), p => Math.sqrt(at(p)), p => at(p, true) >= min);
};

/* Each round has open questions, which change with a random club or country, and fixed ones, which always have the same
   answers. Fixed ones come round every `every` days, in turn, so nobody can learn them. */
export const ROUNDS = [
  { // records
    open: [
      (r, t, ps) => { const nat = take(r, nats(ps, 25)), min = take(r, [20, 30, 50]); return player(t, `Name a player from ${from(nat)} with ${min} or more ${PL} goals.`, ps.filter(p => isFrom(p, nat) && goals(p) >= min), say.goalsBy, p => Math.sqrt(goals(p)), p => goals(p, true) >= min); },
      (r, t, ps) => forClub(t, ps, take(r, t.clubs).n, take(r, [15, 20, 30, 40]), 4, 'goals'),
      (r, t, ps) => forClub(t, ps, take(r, t.clubs).n, take(r, [100, 150, 200]), 3, 'appearances'),
    ],
    every: 5,
    fixed: [
      (r, t, ps) => player(t, `Name a player with 100 or more ${PL} goals.`, ps.filter(p => p.G >= 100), say.goalsBy, p => p.G),
      (r, t, ps) => winners(t, ps, 'boot', `Name a winner of the ${PL} Golden Boot, for the season's top scorer.`),
      (r, t, ps) => player(t, `Name a player who has played for five or more ${PL} clubs.`, ps.filter(p => clubCount(p) >= 5), say.career, p => clubCount(p), p => clubCount(p, true) >= 5, ps.filter(p => clubCount(p) < 5 && mostClubs(p) >= 5)),
      (r, t, ps) => winners(t, ps, 'glove', `Name a winner of the ${PL} Golden Glove, for the most clean sheets.`),
      (r, t, ps) => winners(t, ps, 'season', `Name a winner of the ${PL} Player of the Season award.`),
    ],
  },
  { // squads
    open: [
      (r, t, ps) => { const nat = take(r, nats(ps, 20)), c = take(r, t.clubs).n; return player(t, `Name a player from ${from(nat)} who played for ${c} in the ${PL}.`, ps.filter(p => isFrom(p, nat) && appsFor(p, c)), p => say.atClub(p, c), p => closeness(appsFor(p, c)), p => proven(p, c), ps.filter(p => isFrom(p, nat) && maybeAt(p, c))); },
      (r, t, ps) => { const c = take(r, t.clubs).n; return player(t, `Name a goalkeeper who played for ${c} in the ${PL}.`, ps.filter(p => p.p[0] === 'GK' && appsFor(p, c)), p => say.atClub(p, c), p => closeness(appsFor(p, c)), p => proven(p, c), ps.filter(p => p.p[0] === 'GK' && maybeAt(p, c))); },
    ],
  },
  { // two clubs
    open: [(r, t, ps) => {
      const a = take(r, t.clubs).n, b = take(r, t.clubs).n;
      return a !== b && player(t, `Name a player who played for both ${a} and ${b} in the ${PL}.`, ps.filter(p => appsFor(p, a) && appsFor(p, b)), p => say.atClubs(p, [a, b]), p => closeness(Math.min(appsFor(p, a), appsFor(p, b))), p => proven(p, a) && proven(p, b),
        ps.filter(p => (maybeAt(p, a) && (maybeAt(p, b) || appsFor(p, b))) || (maybeAt(p, b) && appsFor(p, a))));
    }],
  },
  { // managers
    open: [
      ...Array(3).fill((r, t) => { const c = take(r, t.clubs).n, at = m => permanent(m).filter(s => s[0] === c); return manager(`Name a manager of ${c} in the ${PL}. Caretakers don't count.`, t.managers.filter(m => at(m).length), m => say.inCharge(t, m, c), m => closeness(20 + 40 * sum(at(m).map(s => (s[2] ?? s[1] + 2) - s[1])))); }),
      (r, t) => { const nat = take(r, nats(t.managers.filter(m => permanent(m).length), 5)); return manager(`Name a manager from ${from(nat)} who took charge of a ${PL} club. Caretakers don't count.`, t.managers.filter(m => m.c === nat && permanent(m).length), m => say.managed(t, m)); },
    ],
    every: 12,
    fixed: [
      (r, t) => { const n = m => new Set(permanent(m).map(s => s[0])).size; return manager(`Name someone who has managed three or more ${PL} clubs. Caretakers don't count.`, t.managers.filter(m => n(m) >= 3), m => say.managed(t, m), n); },
      (r, t) => manager(`Name a manager who has won the ${PL}.`, t.managers.filter(m => m.won), m => say.wonAs(t, m)),
    ],
  },
  { // clubs
    open: [(r, t, ps) => {
      const p = take(r, ps.slice(0, 700)), list = [...new Set(p.s.filter(s => s[3]).map(s => s[0]))];
      return list.length >= 4 && [`Name a ${PL} club that ${p.n} played for.`, 'club', list.map(c => ({ n: c, fact: () => say.record(p, c), x: Math.pow(appsFor(p, c), .7) * Math.pow(t.clubs.find(o => o.n === c).v, .3), sure: proven(p, c) })), (p.m || []).map(s => s[0]).filter(c => !list.includes(c))];
    }],
    every: 5,
    fixed: [
      (r, t) => club(`Name a club that has won the ${PL}.`, t.clubs.filter(c => c.won), c => say.champions(t, c.n)),
      (r, t) => club(`Name a club that has spent three seasons or fewer in the ${PL}.`, t.clubs.filter(c => c.seasons <= 3), c => say.stays(t, c)),
      (r, t) => club(`Name a club that has finished in the ${PL} top four but never won it.`, t.clubs.filter(c => !c.won && c.best <= 4), c => say.finish(t, c)),
      (r, t) => club(`Name a London club that has played in the ${PL}.`, t.clubs.filter(c => c.town === 'London'), c => say.history(t, c)),
      (r, t) => club(`Name a club that has never finished in the ${PL} top ten.`, t.clubs.filter(c => c.best > 10), c => say.finish(t, c)),
    ],
  },
];
export function question(r, round, dayNo, t, players) {
  const fixed = round.fixed && dayNo % round.every === 0 && round.fixed[dayNo / round.every % round.fixed.length];
  const pick = fixed || take(r, round.open);
  for (let i = 0; i < 3000; i++) {
    const made = (i < 1000 ? pick : take(r, round.open))(r, t, players);
    if (!made) continue;
    const [ask, kind, list, maybe = []] = made, sure = list.filter(a => a.sure !== false);
    if (sure.length < (kind === "club" ? 4 : 6) || (!fixed && list.length > sure.length * 1.5)) continue;
    const answers = survey(list, Math.max(1.4, Math.min(5, list.length * .3))).sort((a, b) => a.fans - b.fans);
    // open questions need a well-known answer to fall back on, and a player or manager worth digging for
    if (!fixed && (answers.at(-1).fans < 200 || (kind !== 'club' && answers.find(a => a.sure).fans > 100))) continue;
    return { ask, kind, answers, maybe };
  }
  throw Error('no question found');
}
export const clubOf = (q, name, players, t) => q.kind === 'club' ? name : q.kind === 'player' ? main(players.find(p => p.n === name)) : permanent(t.managers.find(m => m.n === name)).at(-1)?.[0];
