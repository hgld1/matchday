import { rng, sum, num, esc, fold, PL_ONLY } from '../lib.js';
import { gem, goal } from '../pixels.js';
import { search } from '../search.js';
import { ROUNDS, question, clubOf } from '../trivia.js';

const OUT = 1000; // what a wrong answer or a pass costs
const NOUN = { player: 'player', club: 'club', manager: 'manager' };
// How good an answer is, named after how good the goal was. The best answer to a question is always a worldie.
const TIERS = {
  worldie: ['Worldie', '🚀', 'Hardly anyone would find that one.'],
  topbins: ['Top bins', '🎯', 'Very few fans would think of it.'],
  tidy: ['Tidy finish', '⚽', 'A good answer, but plenty would say it.'],
  tapin: ['Tap-in', '🥱', 'Right, but it was the obvious one.'],
  skied: ['Skied it', '☁️', `Over the bar. That costs you ${num(OUT)} points.`],
};
export const tier = (a, best) => !a.ok ? 'skied' : a.fans <= Math.max(10, best) ? 'worldie' : a.fans <= 100 ? 'topbins' : a.fans <= 350 ? 'tidy' : 'tapin';
const bestOf = q => q.answers.find(b => b.sure);
const total = g => sum(g.got.map(a => a.fans));

// Every answer to a question, best first, folded away until it's opened. Typing in the box narrows the list.
const everything = (q, j, mine) => `<details class="all" data-q="${j}"${mine ? ` data-mine="${esc(mine)}"` : ''}><summary>See all ${q.answers.length} answers</summary></details>`;
function openLists(ui, z) {
  ui.$$('.all').forEach(box => box.ontoggle = () => {
    if (!box.open || box.children.length > 1) return;
    const q = z[box.dataset.q], best = bestOf(q).fans, list = q.answers.map(a => ({ a, f: fold(a.n), k: a.sure ? tier({ ok: 1, fans: a.fans }, best) : 'tapin' }));
    box.insertAdjacentHTML('beforeend', `<input type="search" aria-label="Search the answers" placeholder="Search the answers" autocomplete="off" spellcheck="false"><ol tabindex="0" aria-label="All answers, best first"></ol>`);
    const inp = box.querySelector('input'), ol = box.querySelector('ol');
    const draw = () => {
      const t = fold(inp.value).trim(), hits = list.filter(x => !t || x.f.startsWith(t) || x.f.includes(' ' + t));
      ol.innerHTML = hits.map(({ a, k }) => `<li class="${k}${a.n === box.dataset.mine ? ' mine' : ''}"><b>${num(a.fans)}</b><span>${esc(a.n)}<small>${esc(a.fact())}</small></span></li>`).join('') || `<li class="none">No answer matches "${esc(inp.value)}".</li>`;
      ol.scrollTop = 0;
    };
    inp.oninput = draw; draw();
  });
}

export default {
  id: 'hidden-gems', version: 1, name: 'Hidden gems',
  blurb: 'Find Premier League answers nobody else would think of.',
  art: gem,

  make(day, players, trivia) {
    const r = rng(day + 'gems1'), dayNo = Math.round(Date.parse(day) / 864e5);
    return ROUNDS.map(round => question(r, round, dayNo, trivia, players));
  },
  check(z, players, trivia) {
    if (z.length !== ROUNDS.length) throw Error('needs one question per round');
    for (const q of z) {
      const names = q.answers.map(a => a.n);
      if (new Set(names).size !== names.length) throw Error(`repeated answer: ${q.ask}`);
      const missing = names.find(n => !trivia.pools[q.kind].some(p => p.n === n));
      if (missing) throw Error(`${missing} can't be typed: ${q.ask}`);
      if (q.maybe.some(n => names.includes(n))) throw Error(`an answer is both right and unsettled: ${q.ask}`);
      const odd = q.answers.find(a => !/^[A-Z\d].*\.$/.test(a.fact()) || /undefined|null|NaN|Infinity|  /.test(a.fact()));
      if (odd) throw Error(`bad fact for ${odd.n}: ${odd.fact()}`);
      if (q.answers.some(a => !(a.fans >= 0 && a.fans < OUT))) throw Error(`bad fan count: ${q.ask}`);
    }
  },

  start: () => ({ got: [], seen: 0 }),
  result: g => `${num(g.total)} points. Lower is better`,
  share: g => `${num(g.total)} ` + g.got.map(a => TIERS[a.tier || tier(a, 0)][1]).join(''),
  points: g => sum(g.got.map(a => 100 * (1 - Math.sqrt(a.fans / OUT)))) / g.got.length,

  play({ puzzle: z, state: g, players, trivia, ui }) {
    const i = g.seen, q = z[i], a = g.got[i], stats = [['Question', `${Math.min(i + 1, z.length)}/${z.length}`], ['Points', num(total(g))]];
    const fans = n => `${num(n)}<small>fan${n === 1 ? '' : 's'}</small>`;
    const badge = (o, name) => ui.shirt(clubOf(o, name, players, trivia));
    const row = (o, x) => `<div class="row">${badge(o, x.n)}<div><h3>${esc(x.n)}</h3><p>${esc(x.fact())}</p></div><div class="num">${fans(x.fans)}</div></div>`;
    if (g.end) {
      ui.screen([['Points', num(g.total)]], `<h2 class="result">${num(g.total)} points</h2><p>The lowest score wins. A perfect round is 0 and the worst is ${num(OUT * z.length)}.</p>
        <div class="rows reveal">${z.map((o, j) => {
          const x = g.got[j], best = bestOf(o), k = tier(x, best.fans);
          return `<div class="row"><b class="mark ${x.ok ? 'y' : 'n'}">${x.ok ? '✓' : '✗'}</b><div><h3>${esc(x.n || 'Passed')} <span class="tag ${k}">${TIERS[k][0]}</span></h3><p>${esc(o.ask)}</p><p>${x.n === best.n ? 'You found the best answer.' : `Best answer: ${esc(best.n)} (${best.fans}).`} ${esc(best.fact())}</p></div><div class="num ${x.ok ? '' : 'n'}">${num(x.fans)}</div></div>${everything(o, j, x.n)}`;
        }).join('')}</div>${ui.ending()}`);
      openLists(ui, z);
      return;
    }
    if (a) {
      const sure = q.answers.filter(x => x.sure), low = sure.slice(0, 3), high = sure.slice(-3).reverse().filter(x => !low.includes(x)), k = tier(a, bestOf(q).fans), hit = q.answers.find(x => a.ok && x.n === a.n);
      ui.screen(stats, `<h2>${esc(q.ask)}</h2>
        <div class="tower" aria-live="polite">${goal(k)}<p class="call ${k}">${TIERS[k][0]}</p><div class="track"><i style="width:${a.fans / 10}%"></i></div><h2>${a.ok ? `${esc(a.n)}: ${num(a.fans)}` : a.n ? `${esc(a.n)} is wrong` : 'Passed'}</h2>
        <p>${a.ok && a.fans <= bestOf(q).fans ? "There wasn't a better answer." : TIERS[k][2]}${hit ? ` ${esc(hit.fact())}` : a.n ? ' Only Premier League games since 1992 count.' : ''}</p></div>
        <h3>The best answers</h3><div class="rows reveal">${low.map(x => row(q, x)).join('')}</div>
        ${high.length ? `<h3>The obvious ones</h3><div class="rows">${high.map(x => row(q, x)).join('')}</div>` : ''}
        ${everything(q, i, a.n)}
        <button id="on">${i < z.length - 1 ? 'Next question' : 'See your score'}</button>`);
      openLists(ui, z);
      ui.$('#on').onclick = () => { g.seen++; if (g.seen === z.length) { g.end = 1; g.total = total(g); } ui.save(); ui.redraw(); ui.top(); ui.$('#guess')?.focus({ preventScroll: true }); };
      return;
    }
    ui.screen(stats, `<p class="rule">Your points are the number of fans in 1,000 who'd give the same answer, so go for one that's right but forgotten. A wrong answer costs ${num(OUT)}.</p>${PL_ONLY}
      <h2 class="ask">${esc(q.ask)}</h2>
      <div class="find"><label for="guess">Your ${NOUN[q.kind]}</label><input id="guess" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="false" aria-controls="opts" placeholder="Start typing a name"><ul id="opts" role="listbox" hidden></ul></div>
      <div class="acts"><button id="ok" disabled>Submit answer</button><button class="alt" id="pass">Pass</button></div>
      <p id="say" role="status" class="soft"></p>
      <p class="soft">Fan numbers are estimates based on how well known each answer is, not a real survey.</p>`);
    const send = p => {
      const hit = p && q.answers.find(x => x.n === p.n), fans = hit ? hit.fans : OUT;
      const a = { n: p ? p.n : '', ok: hit ? 1 : 0, fans };
      a.tier = tier(a, bestOf(q).fans); g.got.push(a);
      ui.save(); ui.redraw(); ui.$('.tower').classList.add('new');
      if (hit) { // the bar falls from 1,000 to the answer
        const bar = ui.$('.tower i'), title = ui.$('.tower h2');
        bar.animate?.([{ width: '100%' }, { width: fans / 10 + '%' }], { duration: ui.calm ? 0 : 1100, easing: 'steps(22)' });
        title.innerHTML = `${esc(p.n)}: <span></span>`; ui.count(title.lastChild, fans, 1100, OUT);
        if (a.tier === 'worldie') ui.after(1100, ui.confetti);
      }
    };
    search(ui, trivia.pools[q.kind], p => q.maybe.includes(p.n) ? ui.unsure(`${p.n} is a right answer`) : send(p));
    ui.$('#pass').onclick = () => send(null);
  },
};
