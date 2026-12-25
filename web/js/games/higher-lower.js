import { rng, take, esc, main, clubs, surname } from '../lib.js';
import { arrows, redCard, upArrow } from '../pixels.js';

const CALLS = 30, WIDE = .6, TIGHT = .04; // the gap aimed for shrinks from WIDE to TIGHT over the run, with some wobble
const STATS = [ // title, unit, career figure, or the position of the figure in a club spell
  ['Premier League career goals', 'goals', p => p.G],
  ['Premier League career appearances', 'appearances', p => p.A],
  ['Premier League goals for one club', 'goals', null, 4],
  ['Premier League appearances for one club', 'appearances', null, 3],
];
const gap = (a, b) => Math.abs(a - b) / Math.max(a, b);
const right = g => g.calls.filter(Boolean).length;

export default {
  id: 'higher-lower', version: 2, name: 'Higher or lower',
  blurb: 'Thirty calls that keep getting tighter.',
  art: arrows,

  make(day, players) {
    const r = rng(day + 'hl2'), [title, unit, career, col] = take(r, STATS);
    const pool = players.slice(0, 900).flatMap(p => career
      ? (career(p) != null ? [{ p, v: career(p), c: main(p) }] : [])
      : p.s.filter(s => s[5] && p.s.filter(o => o[0] === s[0]).length === 1).map(s => ({ p, v: s[col], c: s[0] })))
      .filter(x => x.v >= (unit === 'goals' ? 8 : 30));
    const run = [take(r, pool)];
    for (let i = 0; i < CALLS; i++) {
      const l = run.at(-1), aim = WIDE * Math.pow(TIGHT / WIDE, i / (CALLS - 1)) * (.65 + r() * .7), up = r() < .5;
      const near = pool.filter(x => x.v !== l.v && !run.some(y => y.p === x.p))
        .map(x => [Math.abs(gap(x.v, l.v) - aim) + ((x.v > l.v) === up ? 0 : .03) + r() * .02, x]).sort((a, b) => a[0] - b[0]);
      run.push(take(r, near.slice(0, 4))[1]);
    }
    return { title, unit, one: !career, run };
  },
  check(z) {
    if (z.run.length !== CALLS + 1 || new Set(z.run.map(x => x.p.n)).size !== CALLS + 1) throw Error('repeated or missing player');
    if (z.run.some((x, i) => i && x.v === z.run[i - 1].v)) throw Error('a tie cannot be called');
  },

  start: () => ({ calls: [] }),
  result: g => `A run of ${right(g)}`,
  share: g => right(g) + '/' + CALLS,
  points: g => Math.sqrt(right(g) / CALLS) * 100, // early calls count most, because few runs last long

  play({ puzzle: z, state: g, ui }) {
    const n = g.calls.length, k = right(g), stats = [['Run', `${k}/${CALLS}`]];
    const pips = `<div class="pips" role="img" aria-label="${k} of ${CALLS} calls right">${Array.from({ length: CALLS }, (_, i) => `<i class="${i < n ? (g.calls[i] ? 'y' : 'n') : ''}"></i>`).join('')}</div>`;
    if (g.end) {
      const seen = z.run.slice(0, n + 1), a = seen.at(-2), b = seen.at(-1);
      ui.screen(stats, `<h2 class="result">${k === CALLS ? 'All 30. Unbeaten.' : `A run of ${k}`}</h2>${pips}
        ${k < CALLS ? `<p>${esc(b.p.n)} ended it: ${b.v} ${z.unit}, against ${a.v} for ${esc(a.p.n)}.</p>` : ''}<h3>${z.title}</h3>
        <div class="rows reveal">${seen.map((x, i) => ui.row(x.c, x.p.n, z.one ? x.c : clubs(x.p), `<div class="num ${i ? (g.calls[i - 1] ? 'y' : 'n') : ''}">${x.v}<small>${i ? (g.calls[i - 1] ? 'Right' : 'Wrong') : 'Start'}</small></div>`)).reverse().join('')}</div>${ui.ending()}`);
      return;
    }
    const side = (x, v) => `<div class="side">${ui.shirt(x.c)}<h3>${esc(x.p.n)}</h3><p>${z.one ? 'for ' + esc(x.c) : esc(clubs(x.p))}</p><div class="v${v === '?' ? ' q' : ''}">${v}</div></div>`;
    const a = z.run[n], b = z.run[n + 1], who = esc(surname(b.p));
    ui.screen(stats, `<div><h2>${z.title}</h2><p aria-live="polite" class="soft" style="margin-top:6px">${n ? `<b class="good">Right.</b> ${esc(a.p.n)} has ${a.v}. Call ${n + 1} of ${CALLS}.` : 'One wrong call ends your run. The numbers get closer as you go.'}</p></div>${pips}
      <div class="duel${n ? " slide" : ""}">${side(a, a.v)}${side(b, '?')}</div>
      <p class="asks" id="asks">Is <b>${esc(b.p.n)}</b> higher or lower than ${a.v}?</p>
      <div class="two" role="group" aria-labelledby="asks"><button data-h="0">Lower<small>${who} has fewer</small></button><button data-h="1">Higher<small>${who} has more</small></button></div>`);
    ui.$$('[data-h]').forEach(x => x.onclick = () => {
      const h = x.dataset.h, ok = (b.v > a.v) === (h === '1'), box = ui.$('.v.q');
      if (box.dataset.done) return;
      box.dataset.done = 1;
      g.calls.push(ok ? 1 : 0);
      if (!ok || g.calls.length === CALLS) g.end = 1;
      ui.save();
      ui.$$('[data-h]').forEach(o => { if (o !== x) o.disabled = true; });
      ui.count(box, b.v, 550);
      const run = right(g), big = ok && run % 5 === 0;
      ui.after(550, () => {
        box.classList.add(ok ? 'yes' : 'no');
        ui.$('.duel').insertAdjacentHTML('beforeend', ok ? `<div class="verdict ${b.v > a.v ? 'up' : 'down'}">${upArrow}</div>${big ? `<p class="streak">${run} in a row!</p>` : ''}` : `<div class="verdict card">${redCard}</div>`);
        if (!ok) ui.$('.duel').classList.add('over');
        const pip = ui.$$('.pips i')[n]; pip.className = `${ok ? 'y' : 'n'} now`;
      });
      ui.after(ok ? (big ? 1900 : 1350) : 2100, () => {
        ui.redraw();
        if (g.end) { ui.top(); if (g.calls.length === CALLS && ok) ui.confetti(); } else ui.$(`[data-h="${h}"]`)?.focus();
      });
    });
  },
};
