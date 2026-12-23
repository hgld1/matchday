// Log-in, favourite club and the daily table. app.js calls startLeague() and shows what it returns.
import { esc, ordinal } from '../lib.js';
import { kit, shirt } from '../shirts.js';
import { standings, verdict, gameRank, soFar, streaks } from "./standings.js";
import config from './config.js';

const sample = ['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).has('sample');
const CLUBS = Object.keys(kit).sort((a, b) => a.localeCompare(b));
const WRONG = {
  'auth/invalid-credential': 'That email and password don\'t match an account.',
  'auth/email-already-in-use': 'That email already has an account. Log in instead.',
  'auth/weak-password': 'Use a password of at least 6 characters.',
  'auth/invalid-email': 'That doesn\'t look like an email address.',
  'auth/too-many-requests': 'Too many tries. Wait a few minutes, then try again.',
  'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups, or use an email and password.',
  'auth/requires-recent-login': 'Your saved scores are deleted. To delete the log-in too, log out, log back in and press delete again.',
};
const explain = e => { console.error(e); return WRONG[e.code] || 'That didn\'t work. Check your connection and try again.'; };
const quiet = e => ['auth/popup-closed-by-user', 'auth/cancelled-popup-request'].includes(e.code);

// day: today's date. games: the list of games. results(): finished games in the order they were finished, as [game, points out of 100].
// localDays(): days played in this browser. pitch(played): a drawn five-a-side team, and its rating. refresh(): redraws the current screen.
export async function startLeague({ app, day, games, results, localDays, pitch, refresh }) {
  if (!config && !sample) return null;
  const api = await (sample ? import('./sample.js').then(m => m.connect()) : import('./firebase.js').then(m => m.connect(config)));
  const $ = q => app.querySelector(q), MAX = games.length * 100;
  let uid, profile = null, cached = null, past = {}, queue = Promise.resolve();

  const done = () => results().length === games.length;
  const missing = () => games.filter(g => !results().some(([d]) => d === g));
  // Saves finished games one request at a time, so two quick finishes can't overwrite each other.
  const submit = () => queue = queue.catch(() => {}).then(async () => {
    const list = results().map(([g, p]) => [g.id, Math.round(p)]);
    if (!uid || !profile || !list.length) return;
    const mine = cached?.list.find(s => s.uid === uid);
    if (mine && list.every(([id]) => id in mine.games)) return;
    await api.submit(day, { name: profile.name, club: profile.club, games: Object.fromEntries(list), order: list.map(([id]) => id), total: list.reduce((a, [, p]) => a + p, 0) });
    cached = null;
  });
  // This person's saved days as {day: [total, games finished]}, so streaks follow them to a new phone or browser.
  // It is fetched once a day per browser to keep Firebase use low; today's own result is added from the table.
  const PAST = 'topbins:past';
  const loadPast = async () => {
    let c = null;
    try { c = JSON.parse(localStorage.getItem(PAST)); } catch {}
    if (c?.uid === uid && c.day === day) { past = c.days; return; }
    const who = uid, days = Object.fromEntries((await api.history()).map(s => [s.day, [s.total, Object.keys(s.games).length]]));
    if (who !== uid) return; // logged out or changed account while loading
    past = days;
    try { localStorage.setItem(PAST, JSON.stringify({ uid, day, days })); } catch {}
  };
  const forget = () => { past = {}; try { localStorage.removeItem(PAST); } catch {} };
  const addToday = all => { const s = all.find(s => s.uid === uid); if (s) past = { ...past, [day]: [s.total, Object.keys(s.games).length] }; };
  const myRun = () => streaks([...localDays(), ...Object.keys(past)], day);
  const scores = async () => {
    if (!cached || Date.now() - cached.at > 180000) cached = { at: Date.now(), list: await api.table(day) };
    addToday(cached.list);
    return cached.list;
  };
  // Your record, on the account page. The average and best day only count days when every game was finished.
  const record = () => {
    const r = myRun(), full = Object.values(past).filter(([, n]) => n === games.length).map(([t]) => t), many = n => `${n} day${n === 1 ? '' : 's'}`;
    const cell = (l, v) => `<div><dt>${l}</dt><dd>${v}</dd></div>`;
    return `<section class="stack"><h2>Your record</h2><dl class="record">${cell('Streak', many(r.now))}${cell('Best streak', many(r.best))}${cell('Played', many(r.days))}${full.length ? cell('Average', `${Math.round(full.reduce((a, b) => a + b, 0) / full.length)} of ${MAX}`) + cell('Best day', `${Math.max(...full)} of ${MAX}`) : ''}</dl></section>`;
  };

  const frame = (title, html) => { app.innerHTML = `<div class="wrap"><header class="bug"><a href="#home">Home</a><h1>${title}</h1></header><main class="panel">${sample ? '<p class="soft">Sample mode: made-up players, nothing is saved online.</p>' : ''}${html}</main></div>`; };
  const say = t => { const e = $('#say'); if (e) e.textContent = t; };
  // Runs a button's job with the button disabled, and shows what went wrong if it fails.
  const run = async (button, job) => { button.disabled = true; say(''); try { await job(); } catch (e) { if (!quiet(e)) say(explain(e)); } button.disabled = false; };

  function logIn(joining = false) {
    frame(joining ? 'Create account' : 'Log in', `<p class="rule">Log in to compare your score with today's other players, and see whether your club's fans know their football.</p>
      <button id="google">Continue with Google</button><p class="or">or use an email and password</p>
      <form id="form" class="form"><label>Email<input type="email" name="email" autocomplete="email" required></label>
        <label>Password<input type="password" name="password" autocomplete="${joining ? 'new-password' : 'current-password'}" minlength="6" required></label>
        <p id="say" role="alert" class="wrong"></p>
        <div class="acts"><button>${joining ? 'Create account' : 'Log in'}</button><button type="button" class="alt" id="swap">${joining ? 'I have an account' : 'Create an account'}</button>${joining ? '' : '<button type="button" class="alt" id="forgot">Forgot password</button>'}</div></form>
      <p class="soft">Other players see only the nickname and club you choose, and your scores. They never see your email.</p>`);
    const form = $('#form');
    $('#google').onclick = e => run(e.target, api.google);
    $('#swap').onclick = () => logIn(!joining);
    form.onsubmit = e => { e.preventDefault(); run(form.querySelector('button'), () => api[joining ? 'signUp' : 'logIn'](form.email.value.trim(), form.password.value)); };
    if ($('#forgot')) $('#forgot').onclick = e => form.email.reportValidity() && run(e.target, async () => { await api.reset(form.email.value.trim()); say('If that email has an account, a reset link is on its way.'); });
  }

  function edit() {
    let club = profile?.club || '';
    frame(profile ? 'Your account' : 'Pick your club', `${profile ? record() : ''}<form id="form" class="form"><label>Nickname<input name="name" maxlength="20" required autocomplete="nickname" value="${esc(profile?.name || '')}"></label>
        <fieldset><legend>Favourite club</legend><div class="clubs">${[...CLUBS, 'Neutral'].map(c => `<label><input type="radio" name="club" value="${esc(c)}" ${c === club ? 'checked' : ''} required>${shirt(c)}<span>${esc(c)}</span></label>`).join('')}</div></fieldset>
        <p id="say" role="alert" class="wrong"></p>
        <div class="acts"><button>Save</button>${profile ? '<button type="button" class="alt" id="out">Log out</button><button type="button" class="alt" id="remove">Delete account</button>' : ''}</div></form>
      ${profile ? `<p class="soft">A new nickname or club counts from tomorrow if you've already finished a game today.</p>` : ''}`);
    const form = $('#form');
    form.onsubmit = e => { e.preventDefault(); run(form.querySelector('.acts button'), async () => {
      const name = form.name.value.trim();
      if (name.length < 2) return say('Use a nickname of at least 2 letters.');
      const next = { name, club: form.club.value };
      await api.setProfile(next); profile = next; await submit();
      await loadPast().catch(e => console.error(e));
      location.hash = done() ? "table" : "home";
    }); };
    if (!profile) return;
    $('#out').onclick = e => run(e.target, api.logOut);
    $('#remove').onclick = e => {
      if (!e.target.dataset.sure) { e.target.dataset.sure = 1; e.target.textContent = 'Delete it and all my scores'; return; }
      run(e.target, async () => { await api.remove(); forget(); location.hash = 'home'; });
    };
  }

  async function table() {
    frame('Daily table', '<p>Loading today\'s scores…</p>');
    const here = $('main');
    let s;
    let playing = 0;
    try { await submit(); const all = await scores(), full = all.filter(p => games.every(g => g.id in p.games)); playing = all.length - full.length; s = standings(full, uid); }
    catch (e) { if (here.isConnected) frame('Daily table', `<p class="wrong">${explain(e)}</p>`); return; }
    if (!here.isConnected) return; // moved to another screen while loading
    const { people, me, clubs, mine } = s, left = missing(), shown = people.slice(0, 20);
    if (me && !shown.includes(me)) shown.push(me);
    const row = (place, club, title, sub, value, isMe, more) => { const inner = `<b>${place}</b>${shirt(club)}<div><h3>${esc(title)}</h3><p>${esc(sub)}</p></div><div class="num">${value}</div>`, cls = `row place${isMe ? " me" : ""}`; return more ? `<details><summary class="${cls}">${inner}</summary>${more}</details>` : `<div class="${cls}">${inner}</div>`; };
    const person = p => { const t = pitch(p.order.filter(id => games.some(g => g.id === id)).map(id => [games.find(g => g.id === id), p.games[id]])); return row(p.place, p.club, p.name, `Five-a-side: ${t.rating}, ${t.grade}`, p.total, p === me, `${t.html}<p class="soft">${games.map(g => `${g.name} ${p.games[g.id]}`).join(", ")}</p>`); };
    frame('Daily table', `${me ? `<h2 class="result">${me.place === 1 ? 'Top of the table' : `${ordinal(me.place)} of ${people.length}`}</h2>
        <p>You scored ${me.total} out of ${MAX}${people.length > 1 ? ` and beat ${s.beaten} of today's ${people.length - 1} other player${people.length === 2 ? '' : 's'}` : ''}.</p>`
      : `<h2>Finish today's games to join the table</h2><p>Still to play: ${left.map(g => g.name).join(', ')}.</p><div class="acts"><button data-go="${left[0]?.id || 'home'}">Play ${left[0]?.name || ''}</button></div>`}
      ${clubs.length ? `<section class="stack"><h2>Which fans have ball knowledge?</h2>${verdict(s) ? `<p>${esc(verdict(s))}</p>` : ''}
        <div class="rows reveal">${clubs.map(c => row(c.place, c.club, c.club, `${c.fans} fan${c.fans > 1 ? 's' : ''} today`, `${Math.round(c.average)}<small>average</small>`, mine === c)).join('')}</div></section>` : ''}
      ${people.length ? `<section class="stack"><h2>Today's players</h2><p>Tap a player to see their five-a-side team.</p><div class="rows">${shown.map(person).join("")}</div></section>` : '<p>Nobody has finished today\'s games yet.</p>'}
      <p class="soft">Each game is worth up to 100 points. You join the table when you've finished all ${games.length}.${playing ? ` ${playing} more ${playing === 1 ? "person is" : "people are"} still playing.` : ""}</p>`);
  }

  await new Promise(ready => api.onUser(async id => {
    const first = uid === undefined;
    uid = id; profile = null; cached = null; past = {};
    if (uid) try { profile = await api.getProfile(); await submit(); } catch (e) { console.error(e); }
    if (uid && profile) try { await loadPast(); } catch (e) { console.error(e); }
    first ? ready() : uid && !profile ? (location.hash === '#account' ? edit() : location.hash = 'account') : refresh();
  }));

  return {
    screens: { account: () => !uid ? logIn() : edit(), table: () => !uid ? logIn() : !profile ? edit() : table() },
    // fills in how each finished game compares, on the home page
    async rank() {
      if (!uid || !profile || !results().length) return;
      try {
        await submit(); const all = await scores(), run = $('#streak');
        if (run) run.textContent = this.streak();
        const mine = soFar(all, uid), place = $('#place');
        if (mine && place) { place.textContent = `${ordinal(mine.place)} of ${mine.of}`; place.parentNode.hidden = false; }
        for (const e of app.querySelectorAll("[data-rank]")) {
          const k = gameRank(all, uid, e.dataset.rank);
          if (k) e.textContent = [k.beaten == null ? "First to finish today" : `Beat ${k.beaten}% of players`, k.club === "Neutral" ? "" : `${ordinal(k.place)} of ${k.fans} ${k.club} fan${k.fans === 1 ? "" : "s"}`].filter(Boolean).join(". ");
        }
      } catch (e) { console.error(e); }
    },
    streak: () => { const n = myRun().now; return `${n} day${n === 1 ? '' : 's'}`; },
    // the strip under the games on the home page
    strip: () => profile
      ? `<div class="me-strip">${shirt(profile.club)}<p><b>${esc(profile.name)}</b><br>${profile.club === 'Neutral' ? 'Neutral' : esc(profile.club) + ' fan'}</p><div class="acts"><button data-go="table">Daily table</button><button class="alt" data-go="account">Account</button></div></div>`
      : `<div class="me-strip"><p><b>Do your club's fans have ball knowledge?</b><br>Log in and pick your club to compare scores with everyone playing today.</p><div class="acts"><button data-go="account">${uid ? 'Pick your club' : 'Log in'}</button></div></div>`,
    // the button shown after the last game of the day
    ending: () => done() ? `<button data-go="table">See how you ranked</button>` : '',
    finished: () => submit().catch(e => console.error(e)),
  };
}
