// The frame around the games: home page, saved results, sharing and screen layout. Rules live in js/games/.
import { esc, dayKey, main, surname, prepare, releaseFor } from './lib.js';
import { shirt } from "./shirts.js";
import { blank, clock } from "./pixels.js";
import { stadium } from "./stadium.js";
import { prepareTrivia } from "./trivia.js";
import { SLOTS, pickTeam, teamRating, grade, teamGrade } from "./team.js";
import { signings, because } from './calibre.js';
import games from './games/index.js';
import * as accounts from "./league/index.js"; // the whole module, so an older copy in someone's browser can't stop the page loading
import { streaks } from "./league/standings.js";
import { screen, track } from './analytics.js';
import { touch } from './search.js';
import { privacy } from './privacy.js';
import { fresh } from './practice.js';

const app = document.getElementById('app'), $ = q => app.querySelector(q), $$ = q => [...app.querySelectorAll(q)];
const now = new Date(), day = dayKey(now);
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches; // people who ask their device for less motion get none
let players = [], pools, trivia, puzzles = {}, visit = 0, league = null;
let practice = null; // the practice round being played, if any: {game, state, puzzle}. Kept here only, never in the saved results.

/* ---------- saved results: {day: {"banker:2": state}} in this browser ---------- */
const KEY = 'topbins:v1'; // the game's first name; changing this would wipe everyone's streaks
let store = {};
try { store = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
const today = store[day] ??= {};
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch {} };
const slot = g => g.id + ':' + g.version, stateOf = g => today[slot(g)];
// Finished games in the order they were finished, as [game, points out of 100].
const results = () => games.map((g, i) => [g, stateOf(g), i]).filter(([, s]) => s?.end)
  .sort((a, b) => (a[1].nth ?? a[2]) - (b[1].nth ?? b[2])).map(([g, s]) => [g, g.points(s)]);
// Days played in this browser. When someone is logged in, league/index.js adds the days saved to their account.
const localDays = () => Object.keys(store).filter(d => Object.values(store[d]).some(s => s.end));
const streak = () => { const n = streaks(localDays(), day).now; return league?.streak() || `${n} day${n === 1 ? '' : 's'}`; };
// What Copy result puts on the clipboard: the team's rating, a line per finished game, the players, then the link.
const shareText = () => {
  const team = pickTeam(day, pools, results().map(r => r[1])), rating = teamRating(team);
  return [`Ball Knowledge, ${now.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`, `⭐ ${rating} ${teamGrade(rating)}`, '',
    ...games.filter(g => stateOf(g)?.end).map(g => `${g.name}: ${g.share(stateOf(g))}`), '',
    team.map(t => `${surname(t.p)} ${t.rating}`).join(', '),
    ...(['localhost', '127.0.0.1'].includes(location.hostname) ? [] : [(location.origin + location.pathname).replace(/\/$/, '')])].join('\n');
};

/* ---------- what each game can use to draw itself ---------- */
// A short burst of confetti in broadcast colours, for wins only.
function confetti() {
  if (calm) return;
  const box = document.createElement("div"); box.className = "confetti"; box.setAttribute("aria-hidden", "true");
  box.innerHTML = Array.from({ length: 48 }, (_, i) => `<i style="left:${(Math.random() * 100).toFixed(1)}%;background:${["#d90416", "#fff", "#2b74ff", "#ffd21f"][i % 4]};animation-delay:${(Math.random() * .5).toFixed(2)}s;--x:${Math.round(Math.random() * 160 - 80)}px"></i>`).join("");
  document.body.append(box); setTimeout(() => box.remove(), 3200);
}

// trial is the practice round, or nothing for the go that counts.
const uiFor = (game, trial) => ({
  $, $$, shirt, calm, confetti,
  save() {
    if (trial) return;
    const s = stateOf(game);
    if (s?.end && s.nth == null) { s.nth = games.filter(g => g !== game && stateOf(g)?.end).length; track('finish_' + game.id.replaceAll('-', '_')); }
    save();
    if (s?.end) league?.finished();
  },
  row: (club, name, sub, right) => `<div class="row">${shirt(club)}<div><h3>${esc(name)}</h3><p>${esc(sub)}</p></div>${right}</div>`,
  screen(stats, html) {
    document.body.classList.remove('typing');
    app.innerHTML = `<div class="wrap"><header class="bug"><a href="#home">Home</a><h1>${game.name}</h1>${stats.map(([l, v]) => `<div><b>${v}</b>${l}</div>`).join('')}</header>${trial ? '<p class="practice"><b>Practice.</b> This won\'t count.</p>' : ''}<main class="panel">${html}</main></div>`;
  },
  ending() {
    const i = games.indexOf(game), next = [...games.slice(i + 1), ...games.slice(0, i)].find(g => !stateOf(g)?.end), nextButton = next ? `<button data-go="${next.id}">Play ${next.name}</button>` : '';
    if (trial) {
      const [now, first] = [trial.state, stateOf(game)].map(s => Math.round(game.points(s)));
      return `<p class="practiced">That was worth ${now} out of 100. ${now > first ? `It beats the ${first} from your first go today, but` : now === first ? 'Your first go today scored the same, and' : `Your first go today scored ${first}, and`} only the first go counts.</p>
        <div class="acts"><button data-go="${game.id}=again">Practise again</button>${nextButton.replace('<button', '<button class="alt"')}<button class="alt" data-go="${game.id}">See the result that counts</button></div>`;
    }
    const mine = results(), slot = mine.findIndex(([g]) => g === game), signed = pickTeam(day, pools, mine.map(r => r[1]))[slot];
    return `${signed ? `<div class="signed">${shirt(main(signed.p))}<p>New signing: ${SLOTS[slot][1].toLowerCase()}</p><h3>${esc(signed.p.n)}</h3><span class="tag ${grade(signed.rating).css}">${grade(signed.rating).name}</span><small>${esc(because(signed.p))}</small><b class="${grade(signed.rating).css}">${signed.rating}</b></div>` : ""}<div class="acts">${nextButton}${league?.ending() || ""}<button class="alt" data-copy>Copy result</button><button class="alt" data-go="${game.id}=again">Play again for practice</button></div><p class="soft">Practice rounds have new questions and don't change your score.</p>${league?.save() || ""}`;
  },
  redraw: () => play(game, trial),
  // An answer the records can't settle costs nothing. The box is cleared for another try.
  unsure(what) { $('#say').textContent = `Our records can't settle whether ${what}, so that one is on us. Try another.`; const i = $('#guess'); i.value = ''; i.oninput(); this.type(); },
  // Puts the cursor in the answer box. Not on a phone, where the keyboard would cover the question before it's been read:
  // there the box is only brought into view, if near is set.
  type(near) { const i = $('#guess'); if (!i) return; if (!touch) i.focus({ preventScroll: true }); else if (near) i.closest('.find').scrollIntoView({ block: 'center' }); },
  top: () => scrollTo(0, 0),
  // Runs fn after a pause, unless the player has moved to another screen by then.
  after(ms, fn) { const v = visit; setTimeout(() => v === visit && fn(), calm ? 0 : ms); },
  // Counts a number up inside an element. The timer guarantees the final figure.
  count(el, to, ms = 600, from = 0) {
    if (!calm) for (let i = 1; i < 12; i++) setTimeout(() => { el.textContent = Math.round(from + (to - from) * i / 12).toLocaleString("en-GB"); }, ms * i / 12);
    setTimeout(() => { el.textContent = to.toLocaleString("en-GB"); }, calm ? 0 : ms);
  },
});
function play(game, trial) {
  const state = trial ? trial.state : today[slot(game)] ??= game.start();
  const puzzle = trial ? trial.puzzle : puzzles[game.id] ??= game.make(day, players, trivia);
  game.play({ puzzle, state, players, trivia, day, ui: uiFor(game, trial) });
}

app.addEventListener('click', async e => {
  const go = e.target.closest('[data-go]'), copy = e.target.closest('[data-copy]');
  if (e.target.closest('[data-again]')) league && !league.lost?.() ? route() : location.reload();
  if (go) location.hash === '#' + go.dataset.go ? route() : location.hash = go.dataset.go; // already there? show it again
  if (copy) {
    track('share', { method: 'copy', content_type: 'result' });
    try { await navigator.clipboard.writeText(shareText()); copy.textContent = 'Copied. Send it!'; }
    catch {
      let t = $('#txt');
      if (!t) { t = document.createElement('pre'); t.id = 'txt'; copy.closest('.games, .acts').after(t); }
      t.textContent = shareText(); copy.textContent = 'Select and copy below';
    }
  }
});

/* ---------- home page ---------- */
// A five-a-side team on a small pitch, forwards at the top. played: [game, points out of 100] in the order played.
function pitch(played) {
  const team = pickTeam(day, pools, played.map(r => r[1])), rating = teamRating(team);
  const spot = i => { const t = team[i], [, role] = SLOTS[i]; return `<li class="s${i} ${t ? grade(t.rating).css : "empty"}">${t ? shirt(main(t.p)) : blank}${t ? `<b>${t.rating}</b>` : ""}<span>${t ? `${esc(t.p.n)}<small>${grade(t.rating).name}</small><small>${played[i][0].name}</small>` : role}</span></li>`; };
  return { rating, grade: teamGrade(rating), css: grade(rating).css, html: `<ol class="pitch">${SLOTS.map((_, i) => spot(i)).join("")}</ol>` };
}
// The Today card. Rank is the grade of the average score so far, and place appears once the day's table has loaded.
// It comes last until a game is finished, then first, so Copy result is easy to find.
// Its link and button ask for one thing at a time: sign up, invite friends or copy the result. league.nudge() picks the words.
function todayCard() {
  const done = results(), team = pitch(done), ask = league?.nudge(done.length > 0);
  const line = (l, v) => `<div><dt>${l}</dt><dd>${v}</dd></div>`;
  return `<section class="game info" aria-label="Today"><span class="art">${clock}</span><div class="txt"><h2>Today</h2><dl>${line('Next in', '<span id="next"></span>')}${line('Streak', `<span id="streak">${streak()}</span>`)}${done.length ? line('Rank', `<span class="tag ${team.css}">${team.grade}</span>`) : ''}<div hidden><dt>Place</dt><dd id="place"></dd></div></dl>${!ask?.text ? '' : done.length ? `<a class="nudge" href="#${ask.to}">${ask.text}</a>` : `<p>${ask.text}</p>`}</div>${done.length ? '<button data-copy>Copy result</button>' : ask ? `<button data-go="${ask.to}">${ask.button}</button>` : '<b>Pick a game</b>'}</section>`;
}
function home() {
  const done = results(), team = pitch(done);
  const card = g => {
    const st = stateOf(g);
    // Finished: the whole card still opens the result, apart from the Practice button.
    if (st?.end) return `<div class="game played"><span class="art">${g.art}</span><span class="txt"><h2><a class="cover" href="#${g.id}">${g.name}</a></h2><p>${g.result(st)}</p><p class="rank" data-rank="${g.id}"></p></span><div class="choose"><b>Result</b><button data-go="${g.id}=again" aria-label="Practise ${g.name}">Practice</button></div></div>`;
    return `<a class="game" href="#${g.id}"><span class="art">${g.art}</span><span class="txt"><h2>${g.name}</h2><p>${g.blurb}</p></span><b>${st ? "Resume" : "Play"}</b></a>`;
  };
  app.innerHTML = `<header class="hero">${stadium()}<div class="squad">${["Newcastle", "Chelsea", "Arsenal", "Man City", "Aston Villa"].map(shirt).join("")}</div><div class="title"><h1><span>PL Matchday</span> <strong>Ball <br>Knowledge</strong></h1><p>${now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}</p><p class="fan">Unofficial fan game</p></div></header>
    <div class="wrap"><main class="games">${done.length ? todayCard() + games.map(card).join("") : games.map(card).join("") + todayCard()}</main>
    ${(league ? league.strip() : accounts.early?.()) || ""}
    <section class="five"><div class="head"><h2>Your five-a-side</h2>${done.length ? `<p>Team rating <b>${team.rating}</b> <span class="tag ${team.css}">${team.grade}</span></p>` : ""}</div>
      <p>${done.length === games.length ? "Full team. Press Copy result above to compare it with friends." : `${done.length ? `${done.length} of ${games.length} signed.` : "Each game you finish signs a player, starting in goal."} The better you do, the better the player.`}</p>${team.html}</section>
    <div class="foot"><small>Premier League seasons only, from 1992. Records from Wikipedia (CC BY-SA) and Wikidata. A free fan project, not affiliated with or endorsed by the Premier League, any club, player or broadcaster.</small><a class="nudge" href="#privacy">Privacy</a></div></div>`;
  tick(); league?.rank();
}
function tick() {
  const d = new Date();
  if (dayKey(d) !== day) return location.reload();
  const e = $('#next');
  if (!e) return;
  const m = Math.ceil((new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1) - d) / 6e4);
  e.textContent = `${Math.floor(m / 60)}h ${m % 60}m`;
}
setInterval(tick, 30000);

/* ---------- start ---------- */
const TITLES = { privacy: 'Privacy', account: 'Account', table: 'Leaderboard', friends: "Friends' tables", join: 'Join a table' }; // how other screens are named in the visitor counts
function privacyPage() { app.innerHTML = `<div class="wrap"><header class="bug"><a href="#home">Home</a><h1>Privacy</h1></header><main class="panel">${privacy()}</main></div>`; }
addEventListener('consent', () => { if (location.hash === '#privacy') privacyPage(); });
// A screen that needs accounts, opened before they've loaded.
let trouble = false;
function connecting(title) {
  const draw = html => { app.innerHTML = `<div class="wrap"><header class="bug"><a href="#home">Home</a><h1>${title}</h1></header><main class="panel">${html}</main></div>`; };
  const sorry = () => draw(`<p class="wrong">Accounts didn't load. Check your connection and try again. The games still work.</p><div class="acts"><button data-again>Try again</button></div>`);
  if (trouble) return sorry();
  draw('<p>Loading…</p>');
  const v = visit; setTimeout(() => { if (v === visit && !league) sorry(); }, 20000);
}
const show = () => {
  visit++; document.querySelector(".confetti")?.remove(); document.body.classList.remove('typing');
  const [at, code, view] = location.hash.slice(1).split('='), g = games.find(x => x.id === at); // "#join=ABCD2345" opens the join screen with that code
  // "#banker=again" is a practice round, once the go that counts is finished. Redrawing the screen carries on with the same round.
  const again = g && code === 'again' && stateOf(g)?.end;
  if (g && code && !again) history.replaceState(null, '', '#' + g.id);
  practice = !again ? null : practice?.game === g ? practice : { game: g, state: g.start(), puzzle: fresh(g, players, trivia) };
  g ? play(g, practice) : at === 'privacy' ? privacyPage() : !league && TITLES[at] && accounts.early?.() ? connecting(TITLES[at]) : (league?.screens[at] || home)(code, view);
  const title = g?.name || TITLES[at];
  title ? screen(at, title) : screen('home', 'Home');
  scrollTo(0, 0);
};
// Changing screen: coloured bars sweep across and the new screen appears behind them.
let waiting = 0;
const route = () => {
  practice = null; // going anywhere, or pressing Practise again, ends the round
  if (calm) return show();
  visit++; clearTimeout(waiting); document.querySelector(".wipe")?.remove();
  const w = document.createElement("div"); w.className = "wipe"; w.setAttribute("aria-hidden", "true"); w.innerHTML = "<i></i>".repeat(10);
  document.body.append(w); waiting = setTimeout(show, 330); setTimeout(() => w.remove(), 900);
};
const load = async f => { const r = await fetch('data/' + f, { cache: 'no-cache' }); if (!r.ok) throw Error(f + ' ' + r.status); return r.json(); };
try {
  const dir = releaseFor(await load('index.json'), day).dir;
  const [list, facts] = await Promise.all(["/players.json", "/trivia.json"].map(f => load(dir + f)));
  players = prepare(list); trivia = prepareTrivia(facts, players); pools = signings(players);
  addEventListener('hashchange', route);
  show();
  // Accounts load after the games, so a slow or failed connection never stops anyone playing.
  accounts.startLeague({ app, day, games, results, localDays, pitch, refresh: show, track })
    .then(l => {
      league = l;
      const at = location.hash.slice(1).split('=')[0];
      if (l?.screens[at]) show(); else if (l && $('.info')) { $('.info').outerHTML = todayCard(); $('.me-strip')?.remove(); $('.five').insertAdjacentHTML('beforebegin', l.strip()); tick(); l.rank(); }
    }, e => { console.error(e); trouble = true; const at = location.hash.slice(1).split('=')[0]; if (at !== 'privacy' && TITLES[at]) show(); });
} catch (e) {
  console.error(e);
  app.innerHTML = '<div class="wrap"><p style="padding:40px 0">The player list didn\'t load. Refresh to try again.</p></div>';
}
