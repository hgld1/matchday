import { rng, take, sum, num, esc, main, clubs } from '../lib.js';
import { coin } from '../pixels.js';

const MULT = [1, 2, 3, 5, 10];
// The target is this share of the best possible total. At .75 about one random order in four reaches it. Lower is easier.
const SHARE = .75;
const perms = a => a.length < 2 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map(q => [x, ...q]));
const total = (z, picks) => sum(picks.map((m, i) => m * z.five[i].G));

export default {
  id: 'banker', version: 3, name: 'Banker',
  blurb: 'Five mystery players, five multipliers, one target.',
  art: coin,

  make(day, players) {
    const r = rng(day + 'banker2'), pool = players.slice(0, 900).filter(p => p.G >= 8 && !p.p.includes('GK'));
    let five;
    do {
      five = [];
      while (five.length < 5) { const p = take(r, pool); if (!five.includes(p)) five.push(p); }
    } while (new Set(five.map(p => p.G)).size < 5 || Math.max(...five.map(p => p.G)) < 60);
    const best = Math.max(...perms(MULT).map(m => total({ five }, m))), up = [...five].sort((a, b) => a.G - b.G);
    return { five, target: Math.floor(best * SHARE / 5) * 5, best, ideal: five.map(p => MULT[up.indexOf(p)]) };
  },
  check(z) {
    if (new Set(z.five.map(p => p.n)).size !== 5) throw Error('repeated player');
    if (total(z, z.ideal) !== z.best) throw Error('best combination does not give the best total');
    if (z.target >= z.best) throw Error('target too high');
  },

  start: () => ({ picks: [] }),
  result: g => `${num(g.total)}, target ${num(g.target)}`,
  share: g => (g.total >= g.target ? '✅ ' : '❌ ') + g.total + '/' + g.target,
  points: g => Math.min(100, g.total / (g.best || g.target) * 100),

  play({ puzzle: z, state: g, ui }) {
    const n = g.picks.length, score = total(z, g.picks), order = [0, 1, 2, 3, 4].sort((a, b) => g.picks[a] - g.picks[b]); // lowest multiplier first
    const stats = [['Target', num(z.target)], g.end ? ['Total', num(score)] : ['Banked', `${n}/5`]];
    if (g.end) {
      const pc = x => x / z.best * 100, win = score >= z.target;
      ui.screen(stats, `<h2 class="result">${win ? (score === z.best ? 'Perfect banking' : 'Target hit') : `${num(z.target - score)} short`}</h2>
        <div class="bar"><div class="flag"><span style="right:${100 - pc(z.target)}%">Target ${num(z.target)}</span></div>
        <div class="track${win ? ' hit' : ''}" role="img" aria-label="You scored ${score} of a possible ${z.best}. The target was ${z.target}."><i style="width:${pc(score)}%"></i><u style="left:${pc(z.target)}%"></u></div>
        <div class="ends"><span>You scored ${num(score)}, ${Math.floor(pc(score))}% of the maximum</span><span>Best possible ${num(z.best)}</span></div></div>
        <h3>Your banking against the best combination</h3>
        <div class="rows">${order.map(i => { const p = z.five[i]; return ui.row(main(p), p.n, `${p.G} goals`, `<div class="pair"><div class="num ${g.picks[i] === z.ideal[i] ? 'y' : ''}">×${g.picks[i]}<small>You: <span>${num(p.G * g.picks[i])}</span></small></div><div class="num">×${z.ideal[i]}<small>Best: <span>${num(p.G * z.ideal[i])}</span></small></div></div>`); }).join('')}</div>${ui.ending()}`);
      return;
    }
    const p = z.five[n], left = 4 - n;

    ui.screen(stats, `<p class="rule">Bank a multiplier on each player's Premier League career goals. Your first tap counts, you won't know who's next, and the goals stay hidden until the end.</p>
      <div class="star">${ui.shirt(main(p))}<div><p class="soft">Player ${n + 1} of 5</p><h2>${esc(p.n)}</h2><p>${esc(clubs(p))}</p></div></div>
      <div class="mult" role="group" aria-label="Choose a multiplier">${MULT.map(m => `<button data-m="${m}" aria-pressed="false" ${g.picks.includes(m) ? 'disabled' : ''}>×${m}</button>`).join('')}</div>
      <p id="bank" class="bank" role="status">Tap a multiplier to bank it</p>
      ${n ? `<div class="rows latest">${g.picks.map((m, i) => ui.row(main(z.five[i]), z.five[i].n, 'Goals hidden', `<div class="num">×${m}</div>`)).reverse().join('')}</div>` : ''}
      <p class="soft">${left ? `${left} mystery player${left > 1 ? 's' : ''} still to come.` : 'This is the last player.'}</p>`);
    const bank = ui.$('#bank'), btns = ui.$$('[data-m]');
    btns.forEach(b => b.onclick = () => {
      const sel = +b.dataset.m;
      if (g.picks.length !== n) return; // already banked
      b.setAttribute('aria-pressed', true);
      g.picks.push(sel);
      if (g.picks.length === 5) { g.end = 1; g.target = z.target; g.total = total(z, g.picks); g.best = z.best; }
      ui.save();
      btns.forEach(x => x.disabled = true);
      bank.classList.add('worth'); bank.textContent = g.end ? 'All banked. Time to count up' : `×${sel} banked on ${p.n}`;
      ui.$('.star svg').classList.add('cheer');
      ui.after(g.end ? 1000 : 800, () => { g.end && !ui.calm ? reveal(z, g, ui) : ui.redraw(); ui.top(); });
    });
  },
};

// Counts up the banked goals one player at a time, from the lowest multiplier to the highest, against the target.
function reveal(z, g, ui) {
  const order = [0, 1, 2, 3, 4].sort((a, b) => g.picks[a] - g.picks[b]), pc = x => x / z.best * 100;
  ui.screen([['Target', num(z.target)], ['Total', '0']], `<h2 class="result" id="sofar" aria-live="polite">Counting up</h2>
    <div class="bar"><div class="flag"><span style="right:${100 - pc(z.target)}%">Target ${num(z.target)}</span></div><div class="track count"><i style="width:0"></i><u style="left:${pc(z.target)}%"></u></div></div>
    <div class="rows">${order.map(i => { const p = z.five[i]; return `<div class="row tally" data-i="${i}">${ui.shirt(main(p))}<div><h3>${esc(p.n)}</h3><p><b class="goals">?</b> goals × ${g.picks[i]}</p></div><div class="num worth-it">?</div></div>`; }).join('')}</div>
    <button class="alt" id="skip">Skip to the result</button>`);
  let done = false, sum = 0, at = 500;
  const step = (ms, fn) => ui.after(ms, () => done || fn()), finish = () => { done = true; ui.redraw(); ui.top(); if (g.total >= z.target) ui.confetti(); };
  ui.$('#skip').onclick = finish;
  order.forEach((i, k) => {
    const row = ui.$(`[data-i="${i}"]`), goals = z.five[i].G, worth = goals * g.picks[i], before = sum, now = sum += worth, slow = 1 + k * .15; // the big ones take longest
    step(at, () => { row.classList.add('live'); ui.count(row.querySelector('.goals'), goals, 650 * slow); });
    step(at + 850 * slow, () => { row.classList.add('hit'); ui.count(row.querySelector('.worth-it'), worth, 450 * slow); });
    step(at + 1350 * slow, () => {
      ui.$('.track i').style.width = pc(now) + '%'; ui.count(ui.$('.bug div:last-child b'), now, 400, before);
      if (now >= z.target && before < z.target) { ui.$('.track').classList.add('hit'); ui.$('#sofar').textContent = 'Target hit!'; ui.$('#sofar').classList.add('won'); }
      else if (before < z.target) ui.$('#sofar').textContent = `${num(z.target - now)} to go`;
    });
    step(at + 1900 * slow, () => { row.classList.remove('live'); row.classList.add('counted'); });
    at += 1950 * slow;
  });
  step(at + 700, finish);
}
