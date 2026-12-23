import { rng, take, esc } from '../lib.js';
import { chain } from '../pixels.js';
import { search } from '../search.js';

const MAX = 6, STRIKES = 3, PAR = 3; // links allowed, wrong guesses allowed, links in the shortest route
const NOW = 9999;

// Two players count as teammates if both were at a club over the same New Year. Years are all the data has, and
// this avoids linking someone who left in summer with someone who arrived the same summer.
const shared = (a, b) => {
  for (const s of a.s) for (const t of b.s) {
    if (s[0] !== t[0] || !s[3] || !t[3]) continue;
    const from = Math.max(s[1], t[1]), to = Math.min(s[2] ?? NOW, t[2] ?? NOW);
    if (to > from) return { club: s[0], from, to };
  }
};
const years = (from, to) => `${from} to ${to == null || to === NOW ? 'now' : to}`;
const spells = p => p.s.filter(s => s[3]).map(s => `${s[0]} (${years(s[1], s[2])})`).join(', ');

// Everyone's teammates, worked out once per player list. Players are sorted most famous first.
const graphs = new WeakMap();
const graphOf = players => {
  if (graphs.has(players)) return graphs.get(players);
  const at = {}, mates = new Map(players.map(p => [p, new Set()]));
  players.forEach(p => new Set(p.s.map(s => s[0])).forEach(c => (at[c] ??= []).push(p)));
  for (const list of Object.values(at)) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++)
    if (shared(list[i], list[j])) { mates.get(list[i]).add(list[j]); mates.get(list[j]).add(list[i]); }
  graphs.set(players, mates);
  return mates;
};
const distance = (mates, a, b) => {
  let seen = new Set([a]), edge = [a];
  for (let d = 0; edge.length; d++) {
    if (edge.includes(b)) return d;
    const next = [];
    for (const p of edge) for (const q of mates.get(p)) if (!seen.has(q)) { seen.add(q); next.push(q); }
    edge = next;
  }
  return Infinity;
};
const points = g => g.won ? Math.max(10, 100 - 15 * (g.links - PAR) - 10 * g.wrong) : 0;

export default {
  id: 'six-degrees', version: 1, name: 'Six degrees',
  blurb: 'Link two players through their teammates.',
  art: chain,

  make(day, players) {
    const r = rng(day + 'six1'), mates = graphOf(players), stars = players.slice(0, 220), known = new Set(players.slice(0, 350));
    for (;;) {
      const a = take(r, stars), b = take(r, stars);
      if (a === b || mates.get(a).size < 15 || mates.get(b).size < 15 || distance(mates, a, b) !== PAR) continue;
      // every shortest route that only uses well-known players; there must be a choice of them
      const routes = [];
      for (const x of mates.get(a)) if (known.has(x)) for (const y of mates.get(x)) if (known.has(y) && mates.get(y).has(b)) routes.push([a, x, y, b]);
      if (routes.length < 8) continue;
      const rank = p => players.indexOf(p);
      return { a, b, best: routes.sort((p, q) => rank(p[1]) + rank(p[2]) - rank(q[1]) - rank(q[2]))[0], routes: routes.length };
    }
  },
  check(z) {
    if (z.best.length !== PAR + 1 || z.best[0] !== z.a || z.best.at(-1) !== z.b) throw Error('the example route is wrong');
    if (z.best.some((p, i) => i && !shared(z.best[i - 1], p))) throw Error('the example route has players who never met');
    if (shared(z.a, z.b)) throw Error('the two players were teammates');
  },

  start: () => ({ path: [], wrong: 0 }),
  result: g => g.won ? `Linked in ${g.links}` : 'Not linked',
  share: g => g.won ? `${'🔗'.repeat(g.links)} ${g.links} links` : '❌',
  points,

  play({ puzzle: z, state: g, players, ui }) {
    const path = [z.a, ...g.path.map(n => players.find(p => p.n === n)).filter(Boolean)], end = path.at(-1);
    const stats = [['Links', `${g.won ? g.links : path.length - 1}/${MAX}`], ['Misses', `${g.wrong}/${STRIKES}`]];
    const link = (p, q) => { const s = shared(p, q); return `<li class="link">${ui.shirt(s.club)}<span><b>${esc(s.club)}</b> ${years(s.from, s.to)}</span></li>`; };
    const node = (p, cls = '', sub = '') => `<li class="node ${cls}"><h3>${esc(p.n)}</h3>${sub ? `<p>${esc(sub)}</p>` : ''}</li>`;
    const route = l => `<ol class="route">${l.map((p, i) => (i ? link(l[i - 1], p) : '') + node(p, !i ? 'from' : p === z.b ? 'to' : '')).join('')}</ol>`;
    if (g.end) {
      const full = g.won ? [...path, z.b] : path, best = g.won && g.links === PAR;
      ui.screen(stats, `<h2 class="result">${g.won ? (best ? 'Shortest route' : `Linked in ${g.links}`) : 'Not linked'}</h2>
        <p>${g.won ? `${esc(z.a.n)} to ${esc(z.b.n)}${best ? `. Nobody can do it in fewer than ${PAR}.` : `. The shortest route takes ${PAR}.`}` : `${esc(z.a.n)} and ${esc(z.b.n)} can be linked in ${PAR}.`} ${points(g)} points.</p>
        ${full.length > 1 ? `<h3>Your route</h3>${route(full)}` : ''}
        ${best ? '' : `<h3>A shortest route</h3>${route(z.best)}`}${ui.ending()}`);
      return;
    }
    const left = MAX - path.length; // links still available after the next one
    ui.screen(stats, `<p class="rule">Get from ${esc(z.a.n)} to ${esc(z.b.n)}. Each player you name must have been a teammate of the one before, at a Premier League club. It can be done in ${PAR} links.</p>
      <ol class="route">${path.map((p, i) => (i ? link(path[i - 1], p) : '') + node(p, (i ? '' : 'from') + (i === path.length - 1 ? ' here' : ''), i === path.length - 1 ? spells(p) : '')).join('')}
        <li class="gap">${left ? `Up to ${left} more player${left > 1 ? 's' : ''} in between` : 'No links left. Undo a step to try another way.'}</li>${node(z.b, 'to', spells(z.b))}</ol>
      ${left ? `<div class="find"><label for="guess">Who played with ${esc(end.n)}?</label><input id="guess" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="false" aria-controls="opts" placeholder="Start typing a name"><ul id="opts" role="listbox" hidden></ul></div>` : ''}
      <p id="say" aria-live="assertive" class="wrong">${esc(g.say || '')}</p>
      <div class="acts">${left ? '<button id="ok" disabled>Add player</button>' : ''}${path.length > 1 ? '<button class="alt" id="undo">Undo last player</button>' : ''}<button class="alt" id="quit">Give up</button></div>`);
    const again = () => { ui.save(); ui.redraw(); ui.$('#guess')?.focus({ preventScroll: true }); };
    const finish = won => { g.end = 1; g.won = won ? 1 : 0; g.links = path.length; delete g.say; ui.save(); ui.redraw(); ui.top();
      const r = ui.$('.route');
      if (won) { // the ball is passed down the chain, player to player
        r.classList.add('passed'); [...r.children].forEach((li, i) => li.style.setProperty('--i', i)); ui.after(r.children.length * 260 + 200, ui.confetti);
      } else ui.$('.panel').classList.add('snapped');
    };
    if (left) search(ui, players, p => {
      if (p === z.b || path.includes(p)) { g.say = p === z.b ? `${p.n} is where you're heading. Name someone in between.` : `${p.n} is already in your route.`; return again(); }
      if (!shared(end, p)) {
        g.wrong++; g.say = `${p.n} and ${end.n} weren't at the same club over a New Year, so that's a miss.`;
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
