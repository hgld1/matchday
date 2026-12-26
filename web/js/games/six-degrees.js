import { rng, take, esc, PL_ONLY } from '../lib.js';
import { season } from '../facts.js';
import { chain } from '../pixels.js';
import { search } from '../search.js';

// Links allowed, wrong guesses allowed, links in the shortest route. Saved games and points count links, but people are only ever shown
// the number of players they named, which is one fewer.
const MAX = 6, STRIKES = 3, PAR = 3;
const NOW = 9999;

/* Two players were teammates if both were at a club in the same Premier League season. A season is known by the year it began.
   seasonsAt gives the seasons a spell covers: true if certain, false if the records only allow for it. */
const known = new WeakMap();
const seasonsAt = s => {
  if (known.has(s)) return known.get(s);
  const m = new Map(), [club, from, to, , , , list] = s, last = to ?? new Date().getFullYear();
  if (list && Array.isArray(list[0])) {
    for (let y = from; y < last; y++) m.set(y, false); // no games that season: hurt, on the bench or out on loan
    for (const [y] of list) m.set(y, true);
  } else {
    m.set(from - 1, false); if (to != null) m.set(to, false); // only years are known, so they may have arrived or left midway
    if (list) list.forEach(y => m.set(y, true)); else for (let y = from; y < last; y++) m.set(y, s.length > 3); // three items: a club they only may have played for
  }
  known.set(s, m);
  return m;
};
// Someone who left in the year the other arrived may have missed them, even in the same season.
const crossed = (s, t) => (s[2] != null && s[2] <= t[1]) || (t[2] != null && t[2] <= s[1]);
const meet = (s, t) => { // the seasons two spells share, and whether that's certain
  if (s[0] !== t[0] || s[3] === 0 || t[3] === 0) return null;
  const a = seasonsAt(s), b = seasonsAt(t), sure = [], maybe = [], close = crossed(s, t);
  for (const [y, x] of a) if (b.has(y)) (x && b.get(y) && !close ? sure : maybe).push(y);
  return sure.length ? { club: s[0], from: Math.min(...sure), to: Math.max(...sure), sure: true } : maybe.length ? { club: s[0], sure: false } : null;
};
const link2 = (a, b) => { // the best link between two players: certain, possible or none
  let best = null;
  for (const s of [...a.s, ...(a.m || [])]) for (const t of [...b.s, ...(b.m || [])]) { const l = meet(s, t); if (l && (!best || (l.sure && (!best.sure || l.to - l.from > best.to - best.from)))) best = l; }
  return best;
};
const shared = (a, b) => { const l = link2(a, b); return l?.sure ? l : null; };
const years = (from, to) => `${from} to ${to == null || to === NOW ? 'now' : to}`;
const when = l => l.from === l.to ? season(l.from) : `${l.from} to ${l.to + 1}`;
const spells = p => p.s.filter(s => s[3]).map(s => `${s[0]} (${s[1] === s[2] ? s[1] : years(s[1], s[2])})`).join(', ');

// Everyone's teammates, worked out when needed. "all" includes the ones the records only allow for.
const clubLists = new WeakMap(), found = new WeakMap();
const mates = (players, p) => {
  if (found.has(p)) return found.get(p);
  if (!clubLists.has(players)) { const at = {}; players.forEach(q => new Set([...q.s, ...(q.m || [])].map(s => s[0])).forEach(c => (at[c] ??= []).push(q))); clubLists.set(players, at); }
  const at = clubLists.get(players), sure = new Set(), all = new Set();
  for (const c of new Set([...p.s, ...(p.m || [])].map(s => s[0]))) for (const q of at[c]) if (q !== p && !sure.has(q)) { const l = link2(p, q); if (l) { all.add(q); if (l.sure) sure.add(q); } }
  found.set(p, { sure, all });
  return found.get(p);
};
// True only if no route shorter than PAR is even possible, so "it takes three" is never wrong.
const apart = (players, a, b) => { const x = mates(players, a).all, y = mates(players, b).all; if (x.has(b)) return false; for (const p of x) if (y.has(p)) return false; return true; };
// The puzzle for these two, or nothing if they don't make a good one.
const pair = (players, a, b) => {
  if (a === b || mates(players, a).sure.size < 15 || mates(players, b).sure.size < 15 || !apart(players, a, b)) return null;
  // every shortest route that only uses well-known players; there must be a choice of them
  const top = new Set(players.slice(0, 350)), routes = [], ends = [...mates(players, b).sure].filter(p => top.has(p));
  for (const x of mates(players, a).sure) if (top.has(x)) for (const y of ends) if (shared(x, y)) routes.push([a, x, y, b]);
  if (routes.length < 8) return null;
  const rank = p => players.indexOf(p);
  return { a, b, best: routes.sort((p, q) => rank(p[1]) + rank(p[2]) - rank(q[1]) - rank(q[2]))[0], routes: routes.length };
};
/* Left to chance, someone comes back within a fortnight on most days. So since RESTED, the well-known players are split into two
   halves that take turns, TURN days each, and nobody is used twice in one turn: at least TURN days pass before anyone is back.
   Nothing is stored: the earlier days of the turn are worked out again. Players are put in order by name and date, not by their
   place in the list, so new data hardly changes the days already played. */
const RESTED = '2026-12-29', TURN = 28, STARS = 220;
const SPLIT = 'six11143 '; // with this one, everyone used in the launch week starts in the half that waits
const dayNo = day => Math.round(Date.parse(day) / 864e5);
const rested = (day, players) => {
  const turn = Math.floor((day - dayNo(RESTED)) / TURN), used = new Set();
  const half = players.slice(0, STARS).filter(p => (rng(SPLIT + p.n)() < .5) === (turn % 2 === 0));
  for (let d = dayNo(RESTED) + turn * TURN; ; d++) {
    const line = half.filter(p => !used.has(p.n)).map(p => [rng(`${d} six2 ${p.n}`)(), p]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
    let z = null;
    for (let j = 1; !z && j < line.length; j++) for (let i = 0; !z && i < j; i++) z = pair(players, line[i], line[j]);
    if (d === day) return z;
    used.add(z.a.n).add(z.b.n);
  }
};
const points = g => g.won ? Math.max(10, Math.min(100, 100 - 15 * (g.links - PAR) - 10 * g.wrong)) : 0;

export default {
  id: 'six-degrees', version: 1, name: 'Six degrees',
  blurb: 'Link two players through their Premier League teammates.',
  art: chain,

  make(day, players) {
    if (day >= RESTED) return rested(dayNo(day), players);
    const r = rng(day + 'six1'), stars = players.slice(0, STARS);
    for (;;) { const z = pair(players, take(r, stars), take(r, stars)); if (z) return z; }
  },
  check(z, players) {
    if (z.best.length !== PAR + 1 || z.best[0] !== z.a || z.best.at(-1) !== z.b) throw Error('the example route is wrong');
    if (z.best.some((p, i) => i && !shared(z.best[i - 1], p))) throw Error('the example route has players who never met');
    if (!apart(players, z.a, z.b)) throw Error('there may be a shorter route');
  },

  start: () => ({ path: [], wrong: 0 }),
  result: g => g.won ? `Linked with ${g.links - 1} players` : 'Not linked',
  share: g => g.won ? `${g.links - 1} players ✅` : 'not linked ❌',
  points,

  play({ puzzle: z, state: g, players, ui }) {
    const path = [z.a, ...g.path.map(n => players.find(p => p.n === n)).filter(Boolean)], end = path.at(-1);
    const stats = [['Players', `${path.length - 1}/${MAX - 1}`], ['Misses', `${g.wrong}/${STRIKES}`]];
    const link = (p, q) => { const s = shared(p, q); return `<li class="link">${ui.shirt(s.club)}<span><b>${esc(s.club)}</b> ${when(s)}</span></li>`; };
    const node = (p, cls = '', sub = '') => `<li class="node ${cls}"><h3>${esc(p.n)}</h3>${sub ? `<p>${esc(sub)}</p>` : ''}</li>`;
    const route = l => `<ol class="route">${l.map((p, i) => (i ? link(l[i - 1], p) : '') + node(p, !i ? 'from' : p === z.b ? 'to' : '')).join('')}</ol>`;
    if (g.end) {
      const full = g.won ? [...path, z.b] : path, best = g.won && g.links <= PAR;
      ui.screen(stats, `<h2 class="result">${g.won ? (best ? 'Shortest route' : `Linked with ${g.links - 1} players`) : 'Not linked'}</h2>
        <p>${g.won ? `${esc(z.a.n)} to ${esc(z.b.n)}${best ? ` with ${PAR - 1} players. Nobody can do it with fewer.` : `. The shortest route takes ${PAR - 1} players.`}` : `${esc(z.a.n)} and ${esc(z.b.n)} can be linked with ${PAR - 1} players.`} ${points(g)} points.</p>
        ${full.length > 1 ? `<h3>Your route</h3>${route(full)}` : ''}
        ${best ? '' : `<h3>A shortest route</h3>${route(z.best)}`}${ui.ending()}`);
      return;
    }
    const left = MAX - path.length; // players they can still name
    ui.screen(stats, `<p class="rule">Get from ${esc(z.a.n)} to ${esc(z.b.n)}. Each player you name must have been at the same club as the one before, in the same Premier League season. The shortest route takes ${PAR - 1} players in between.</p>${PL_ONLY}
      <ol class="route">${path.map((p, i) => (i ? link(path[i - 1], p) : '') + node(p, (i ? '' : 'from') + (i === path.length - 1 ? ' here' : ''), i === path.length - 1 ? spells(p) : '')).join('')}
        <li class="gap">${left ? `Up to ${left} more player${left > 1 ? 's' : ''} in between` : 'No players left. Undo one to try another way.'}</li>${node(z.b, 'to', spells(z.b))}</ol>
      ${left ? `<div class="find"><label for="guess">Who played with ${esc(end.n)}?</label><input id="guess" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="false" aria-controls="opts" placeholder="Start typing a name"><ul id="opts" role="listbox" hidden></ul></div>` : ''}
      <p id="say" aria-live="assertive" class="wrong">${esc(g.say || '')}</p>
      <div class="acts">${left ? '<button id="ok" disabled>Add player</button>' : ''}${path.length > 1 ? '<button class="alt" id="undo">Undo last player</button>' : ''}<button class="alt" id="quit">Give up</button></div>`);
    const again = () => { ui.save(); ui.redraw(); ui.type(true); };
    const finish = won => { g.end = 1; g.won = won ? 1 : 0; g.links = path.length; delete g.say; ui.save(); ui.redraw(); ui.top();
      const r = ui.$('.route');
      if (won) { // the ball is passed down the chain, player to player
        r.classList.add('passed'); [...r.children].forEach((li, i) => li.style.setProperty('--i', i)); ui.after(r.children.length * 260 + 200, ui.confetti);
      } else ui.$('.panel').classList.add('snapped');
    };
    if (left) search(ui, players, p => {
      if (p === z.b || path.includes(p)) { g.say = p === z.b ? `${p.n} is where you're heading. Name someone in between.` : `${p.n} is already in your route.`; return again(); }
      const l = link2(end, p);
      if (l && !l.sure) { g.say = `Our records can't settle whether ${p.n} and ${end.n} were at ${l.club} together, so that's not a miss. Try another.`; return again(); }
      if (!l) {
        g.wrong++; g.say = `${p.n} and ${end.n} weren't at the same club in the same Premier League season, so that's a miss.`;
        if (g.wrong >= STRIKES) return finish(false);
        again(); ui.$('.find').classList.add('missed'); ui.$('.bug div:last-child').classList.add('missed');
        return;
      }
      g.path.push(p.n); path.push(p); delete g.say;
      if (shared(p, z.b)) finish(true); else { again(); ui.$('.route').classList.add('linked'); }
    });
    if (ui.$('#undo')) ui.$('#undo').onclick = () => { g.path.pop(); delete g.say; again(); };
    const quit = ui.$('#quit');
    quit.onclick = () => { if (quit.dataset.sure) finish(false); else { quit.dataset.sure = 1; quit.textContent = 'Tap again to give up'; } };
  },
};
