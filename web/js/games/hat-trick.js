import { rng, take, sum, esc, appsFor, maybeAt } from '../lib.js';
import { hat, shots } from '../pixels.js';
import { search } from '../search.js';
import { isFrom } from '../nations.js';
import { RESTED, inTurn, shuffle } from '../rest.js';

const posName = { GK: 'Goalkeeper', DF: 'Defender', MF: 'Midfielder', FW: 'Forward' };
// One line per clue set: pick from players ranked [from, to] by fame, with at most [n] people matching all three clues.
const LEVEL = [[0, 250, 8], [0, 250, 8], [0, 450, 6], [150, 600, 5], [300, 850, 4]], EASY = 2;
// The easy sets need a long server, or a regular in recent seasons.
const gentle = s => s[3] >= 150 || ((s[2] == null || s[2] >= 2023) && s[3] >= 80);
const CALL = ['No goals', 'One goal', 'Brace', 'Hat-trick!'], COLOUR = ['skied', 'tapin', 'topbins', 'worldie'];
const marks = (p, q) => [isFrom(p, q.nat), p.p.includes(q.pos), appsFor(p, q.club) > 0].map(Number);
const fits = (p, q) => marks(p, q).every(Boolean);

// Everyone who matches a clue set, those with most games first. Kept, and looked up by club, because a turn's earlier days are worked out too.
const lists = new WeakMap();
const everyone = (players, q) => {
  if (!lists.has(players)) {
    const at = {}; players.forEach(p => new Set(p.s.map(s => s[0])).forEach(c => (at[c] ??= []).push(p)));
    lists.set(players, { at, done: new Map() });
  }
  const { at, done } = lists.get(players), k = clue(q);
  if (!done.has(k)) done.set(k, at[q.club].filter(x => fits(x, q)).sort((a, b) => appsFor(b, q.club) - appsFor(a, q.club)));
  return done.get(k);
};
const clue = q => [q.nat, q.pos, q.club].join();
/* No clue set comes back for TURN days. There are only about 100 easy ones, so a longer rest would use them all up. SPLIT and
   the hat15 below were picked so that no clue set of the launch week comes back too soon either. */
const TURN = 14, SPLIT = 'hat67314 ';
const rested = (day, players) => inTurn(day, TURN, SPLIT, (d, free, use) => {
  const out = [];
  LEVEL.forEach(([lo, hi, max], i) => {
    const find = open => {
      for (const p of shuffle(players.slice(lo, hi), `${d} hat15 ${i} `, p => p.n)) if (p.c) for (const s of shuffle(p.s, `${d} ${p.n} `, s => s[0] + s[1])) {
        const q = { nat: p.c, pos: p.p[0], club: s[0], p };
        if (!(i < EASY ? gentle(s) : s[3] >= 30) || out.some(o => o.club === q.club || o.nat === q.nat) || !open(clue(q))) continue;
        q.all = everyone(players, q);
        if (q.all.length <= max) return q;
      }
    };
    const q = find(free) || find(() => true); // better a repeat than no puzzle
    use(clue(q)); out.push(q);
  });
  return out;
});

export default {
  id: 'hat-trick', version: 2, name: 'Hat-trick',
  blurb: 'Name one player who matches all three clues.',
  art: hat,

  make(day, players) {
    if (day >= RESTED) return rested(day, players);
    const r = rng(day + 'hat2'), out = [];
    LEVEL.forEach(([lo, hi, max], i) => {
      let q, ok;
      do {
        const p = take(r, players.slice(lo, hi)), s = take(r, p.s);
        q = { nat: p.c, pos: p.p[0], club: s[0], p };
        ok = p.c && (i < EASY ? gentle(s) : s[3] >= 30) && !out.some(o => o.club === q.club || o.nat === q.nat);
        if (ok) {
          q.all = players.filter(x => fits(x, q)).sort((a, b) => appsFor(b, q.club) - appsFor(a, q.club));
          ok = q.all.length <= max;
        }
      } while (!ok);
      out.push(q);
    });
    return out;
  },
  check(z) {
    if (z.length !== 5) throw Error('needs five clue sets');
    z.forEach((q, i) => {
      if (!q.all.length || !fits(q.p, q)) throw Error('nobody matches all three clues');
      if (i < EASY && !q.p.s.some(s => s[0] === q.club && gentle(s))) throw Error('an easy set is not easy');
    });
  },

  start: () => ({ got: [], seen: 0 }),
  result: g => `${g.pts} out of 15`,
  share: g => g.pts + '/15 ' + g.got.map(x => ['⬛', '🟥', '🟨', '🟩'][sum(x.m)]).join(''),
  points: g => g.pts / 15 * 100,

  play({ puzzle: z, state: g, players, ui }) {
    const i = g.seen, q = z[i], pts = sum(g.got.map(x => sum(x.m))), stats = [['Points', `${pts}/15`]];
    const who = o => { const l = o.all.slice(0, 4).map(p => p.n), more = o.all.length - l.length; return l.join(', ') + (more ? ` and ${more} more` : ''); };
    if (g.end) {
      ui.screen(stats, `<h2 class="result">${pts} out of 15</h2><div class="rows reveal">${z.map((o, j) => {
        const x = g.got[j], t = sum(x.m);
        return ui.row(o.club, x.n || 'Passed', `${o.nat}, ${posName[o.pos].toLowerCase()}, ${o.club}. All three: ${who(o)}`, `<div class="num ${t === 3 ? 'y' : t ? '' : 'n'}">${t}/3</div>`);
      }).join('')}</div>${ui.ending()}`);
      return;
    }
    const a = g.got[i], cell = (l, v, k) => `<div><dt>${l}</dt><dd>${esc(v)}</dd>${a ? `<em class="${a.m[k] ? 'y' : 'n'}" aria-label="${a.m[k] ? 'Right, one point' : 'No point'}">${a.m[k] ? '+1' : '0'}</em>` : ''}</div>`;
    ui.screen(stats, `<p class="rule">Clue set ${i + 1} of 5. You get one answer. Score a point for each clue your player matches, so a near miss still counts. Nationality means any country they've played a full international for.</p>
      <div class="clue ${a ? "marked" : "fresh"}">${ui.shirt(q.club)}<dl>${cell('Nationality', q.nat, 0)}${cell('Position', posName[q.pos], 1)}${cell('Played for', q.club, 2)}</dl></div>
      ${a ? `<div class="tower shots" aria-live="polite">${a.n ? shots(a.m) : ''}${sum(a.m) === 3 ? `<div class="hats">${hat}</div>` : ''}<p class="call ${COLOUR[sum(a.m)]}">${a.n ? CALL[sum(a.m)] : 'Passed'}</p>${a.n ? `<h2>${esc(a.n)}: ${sum(a.m)} point${sum(a.m) === 1 ? '' : 's'}</h2>` : ''}</div>
        <p class="soft">${sum(a.m) === 3 && q.all.length === 1 ? 'The only player who matches all three.' : 'These players match all three:'}</p>
        <div class="rows">${q.all.slice(0, 4).map(p => ui.row(q.club, p.n, `${appsFor(p, q.club)} league games for ${q.club}`, '<div></div>')).join('')}</div>${q.all.length > 4 ? `<p class="soft">And ${q.all.length - 4} more.</p>` : ''}
        <button id="on">${i < 4 ? 'Next clues' : 'See your score'}</button>`
      : `<div class="find"><label for="guess">Your player</label><input id="guess" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="false" aria-controls="opts" placeholder="Start typing a name"><ul id="opts" role="listbox" hidden></ul></div><p id="say" role="status" class="soft"></p>
        <div class="acts"><button id="ok" disabled>Submit answer</button><button class="alt" id="pass">Pass</button></div>`}`);
    if (a) {
      ui.$('#on').onclick = () => { g.seen++; if (g.seen === 5) { g.end = 1; g.pts = pts; } ui.save(); ui.redraw(); ui.top(); ui.type(); };
      return;
    }
    const send = p => { g.got.push(p ? { n: p.n, m: marks(p, q) } : { n: '', m: [0, 0, 0] }); ui.save(); ui.redraw(); ui.$('.tower').classList.add('new'); ui.$('.clue').classList.add('timed'); if (p && sum(marks(p, q)) === 3) ui.after(1900, ui.confetti); };
    search(ui, players, p => maybeAt(p, q.club) ? ui.unsure(`${p.n} played for ${q.club} in the Premier League`) : send(p));
    ui.$('#pass').onclick = () => send(null);
  },
};
