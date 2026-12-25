// Log-in, favourite club, and the daily, weekly, monthly and all-time tables. app.js calls startLeague() and shows what it returns.
import { esc, num, sum, ordinal } from '../lib.js';
import { kit, shirt } from '../shirts.js';
import * as rankings from "./standings.js"; // whole, so an older copy in the browser's cache can't stop the page from starting
import { MAX_TABLES, MAX_PLAYERS, newCode, readCode, friendTable } from './friends.js';
import config from './config.js';

const { standings, clubLines, summary, gameRank, soFar, streaks, addUp, catchUp, since, PERIODS = {}, ZONES, bands } = rankings;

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
const PAST = 'topbins:past';
// Who was last logged in on this browser, so the home page can greet them before Firebase has answered.
const last = { get: () => { try { return JSON.parse(localStorage.getItem('topbins:me')); } catch { return null; } }, set: p => { try { p ? localStorage.setItem('topbins:me', JSON.stringify(p)) : localStorage.removeItem('topbins:me'); } catch {} } };
// The strip under the games on the home page. rank() fills in the week's place. app.js shows early() until accounts have loaded.
const strip = (profile, uid, lost) => lost ? '<div class="me-strip"><p><b>Your account didn\'t load</b><br>Check your connection and try again. The games still work.</p><div class="acts"><button data-again>Try again</button></div></div>' : profile
      ? `<div class="me-strip">${shirt(profile.club)}<p><b>${esc(profile.name)}</b><br>${profile.club === 'Neutral' ? 'Neutral' : esc(profile.club) + ' fan'}</p><p class="week" hidden></p><div class="acts"><button data-go="table=week">Leaderboards</button><button class="alt" data-go="account">Account</button></div></div>`
      : `<div class="me-strip"><p><b>Do your club's fans have ball knowledge?</b><br>Log in and pick your club to compare scores with everyone playing today, or start a table for your friends.</p><div class="acts"><button data-go="account">${uid ? 'Pick your club' : 'Log in'}</button></div></div>`;
export const early = () => {
  if (!config && !sample) return '';
  let past = null; try { past = localStorage.getItem(PAST); } catch {} // someone who logged in here before their name was remembered
  return past && !last.get() ? '<div class="me-strip"><p>Loading your account…</p></div>' : strip(last.get());
};
const quiet = e => ['auth/popup-closed-by-user', 'auth/cancelled-popup-request'].includes(e.code);

// day: today's date. games: the list of games. results(): finished games in the order they were finished, as [game, points out of 100].
// localDays(): days played in this browser. pitch(played): a drawn five-a-side team, and its rating. refresh(): redraws the current screen.
export async function startLeague({ app, day, games, results, localDays, pitch, refresh, track }) {
  if (!config && !sample) return null;
  const api = await (sample ? import('./sample.js').then(m => m.connect()) : import('./firebase.js').then(m => m.connect(config)));
  const $ = q => app.querySelector(q), MAX = games.length * 100;
  let uid, profile = null, cached = null, groups = null, past = {}, queue = Promise.resolve();
  let lost = false, settled = Promise.resolve(); // lost: the account couldn't be read; settled: today's games are saved and past days loaded
  let overall = null, now = null, known = false; // all-time totals; today's saved result; whether past is up to date, today included

  const done = () => results().length === games.length;
  const missing = () => games.filter(g => !results().some(([d]) => d === g));
  // Saves finished games one request at a time, so two quick finishes can't overwrite each other.
  const submit = () => queue = queue.catch(() => {}).then(async () => {
    const list = results().map(([g, p]) => [g.id, Math.round(p)]);
    if (!uid || !profile || !list.length) return;
    const mine = cached?.list.find(s => s.uid === uid);
    if (mine && list.every(([id]) => id in mine.games)) return;
    const who = uid, saved = await api.submit(day, { name: profile.name, club: profile.club, games: Object.fromEntries(list), order: list.map(([id]) => id), total: list.reduce((a, [, p]) => a + p, 0) });
    if (who !== uid) return;
    cached = null; addToday([saved]);
    await saveTotal();
  });
  // This person's saved days as {day: [total, games finished]}, so streaks follow them to a new phone or browser.
  // It is fetched once a day per browser to keep Firebase use low; today's own result is added from the table.
  const loadPast = async () => {
    let c = null;
    try { c = JSON.parse(localStorage.getItem(PAST)); } catch {}
    if (c?.uid === uid && c.day === day) { past = { ...c.days, ...now }; loaded = uid; return; }
    const who = uid, days = Object.fromEntries((await api.history()).map(s => [s.day, [s.total, Object.keys(s.games).length]]));
    if (who !== uid) return; // logged out or changed account while loading
    past = days; loaded = uid; known = true;
    try { localStorage.setItem(PAST, JSON.stringify({ uid, day, days })); } catch {}
  };
  const forget = () => { past = {}; try { localStorage.removeItem(PAST); localStorage.removeItem(SENT); localStorage.removeItem(SEEN); } catch {} };
  const addToday = all => { const s = all.find(s => s.uid === uid); if (s) { now = { [day]: [s.total, Object.keys(s.games).length] }; past = { ...past, ...now }; } known = true; };
  // Keeps this person's running total for the all-time table. It is always added up again from their saved days, so a missed or
  // failed save puts itself right next time. Only sent when it has changed.
  const SENT = 'topbins:total';
  let loaded = null;
  const saveTotal = async () => {
    const days = Object.values(past);
    if (!uid || !profile || loaded !== uid || !known || !days.length) return;
    const mine = { name: profile.name, club: profile.club, total: sum(days.map(([t]) => t)), days: days.length }, key = JSON.stringify([uid, mine]);
    try { if (localStorage.getItem(SENT) === key) return; } catch {}
    try { await api.setTotal(mine); overall = null; } catch (e) { return console.error(e); }
    try { localStorage.setItem(SENT, key); } catch {}
  };
  const myRun = () => streaks([...localDays(), ...Object.keys(past)], day);
  // Today's scores, no older than age. The tables ask for newer ones than the home page, which is opened far more often.
  const scores = async (age = 180000) => {
    if (!cached || Date.now() - cached.at > age) cached = { at: Date.now(), list: await api.table(day) };
    addToday(cached.list);
    return cached.list;
  };
  // Everyone's saved days from a date up to today, for the weekly and monthly tables. A day that is over in every time zone can't
  // change, so it's kept in this browser and only read from Firebase once. Yesterday is read again after an hour. All of it is dropped after a week, which also clears out
  // anyone who has deleted their account.
  const SEEN = sample ? 'sample:days' : 'topbins:days';
  const recent = async (from, age) => {
    const today = await scores(age), next = d => new Date(Date.parse(d) + 864e5).toISOString().slice(0, 10);
    let kept = null; try { kept = JSON.parse(localStorage.getItem(SEEN)); } catch {}
    if (!kept?.days || !(Date.now() - kept.at < 7 * 864e5)) kept = { at: Date.now(), days: {} }; // {day: {at, final, list}}
    const start = Date.now(), have = d => { const k = kept.days[d]; return k && (k.final || start - k.at < 36e5) ? k.list : null; };
    const wanted = []; for (let d = from; d < day; d = next(d)) wanted.push(d);
    const gaps = []; // runs of days still to read, as [first, last]
    for (const d of wanted.filter(d => !have(d))) gaps.length && next(gaps.at(-1)[1]) === d ? gaps.at(-1)[1] = d : gaps.push([d, d]);
    await Promise.all(gaps.map(async ([a, b]) => {
      const list = await api.between(a, b);
      for (let d = a; d <= b; d = next(d)) {
        const those = list.filter(s => s.day === d).map(({ uid, name, club, total }) => ({ uid, name, club, total }));
        kept.days[d] = { at: Date.now(), final: start > Date.parse(d) + 38 * 36e5, list: those }; // 38 hours: see firestore.rules
      }
    }));
    const oldest = [since('week', day), since('month', day)].sort()[0];
    for (const d of Object.keys(kept.days)) if (d < oldest) delete kept.days[d];
    try { localStorage.setItem(SEEN, JSON.stringify(kept)); } catch {}
    return [...wanted.flatMap(d => have(d).map(s => ({ ...s, day: d }))), ...today];
  };
  const totals = async age => {
    await settled; await scores(age); await saveTotal(); // so your own line is right
    if (!overall || Date.now() - overall.at > age) overall = { at: Date.now(), list: await api.totals() };
    return catchUp(overall.list, addUp(await recent(since('month', day), age)));
  };
  // What each table is made from: today's scores, or totals over a longer time.
  const scoresFor = (period, age = 60000) => period === 'day' ? scores(age) : period === 'all' ? totals(age) : recent(since(period, day), age).then(addUp);
  // the friends' tables this person is in
  const tables = async () => {
    if (!groups || Date.now() - groups.at > 180000) groups = { at: Date.now(), list: await api.tables() };
    return groups.list;
  };
  // An invite is remembered while someone logs in or makes an account, and forgotten once they've answered it.
  const INVITE = 'topbins:invite';
  const invite = { get: () => { try { return sessionStorage.getItem(INVITE); } catch { return null; } }, set: c => { try { c ? sessionStorage.setItem(INVITE, c) : sessionStorage.removeItem(INVITE); } catch {} } };
  const goTo = at => location.hash === '#' + at ? refresh() : location.hash = at;
  // Your record, on the account page. The average and best day only count days when every game was finished.
  const record = () => {
    const r = myRun(), full = Object.values(past).filter(([, n]) => n === games.length).map(([t]) => t), many = n => `${n} day${n === 1 ? '' : 's'}`;
    const cell = (l, v) => `<div><dt>${l}</dt><dd>${v}</dd></div>`;
    return `<section class="stack"><h2>Your record</h2><dl class="record">${cell('Streak', many(r.now))}${cell('Best streak', many(r.best))}${cell('Played', many(r.days))}${full.length ? cell('Average', `${Math.round(full.reduce((a, b) => a + b, 0) / full.length)} of ${MAX}`) + cell('Best day', `${Math.max(...full)} of ${MAX}`) : ''}</dl></section>`;
  };

  const frame = (title, html) => { app.innerHTML = `<div class="wrap"><header class="bug"><a href="#home">Home</a><h1>${title}</h1></header><main class="panel">${sample ? '<p class="soft">Sample mode: made-up players, nothing is saved online.</p>' : ''}${html}</main></div>`; };
  const say = t => { const e = $('#say'); if (e) e.textContent = t; };
  const sorry = e => `<p class="wrong">${explain(e)}</p><div class="acts"><button data-again>Try again</button></div>`;
  // Runs a button's job with the button disabled, and shows what went wrong if it fails.
  const run = async (button, job) => { button.disabled = true; say(''); try { await job(); } catch (e) { if (!quiet(e)) say(explain(e)); } button.disabled = false; };

  function logIn(joining = !!invite.get()) {
    frame(joining ? 'Create account' : 'Log in', `${invite.get() ? `<h2>You're invited to a friends' table</h2><p class="rule">You need an account to join. An email and password will do, then pick a nickname and club.</p>` : `<p class="rule">${joining ? "Keep your streak on any device, join the leaderboard and start tables with your friends. It's free, and any games you've finished today will count." : "Log in to compare your score with today's other players, and see whether your club's fans know their football."}</p>`}
      <button id="google">Continue with Google</button><p class="or">or use an email and password</p>
      <form id="form" class="form"><label>Email<input type="email" name="email" autocomplete="email" required></label>
        <label>Password<input type="password" name="password" autocomplete="${joining ? 'new-password' : 'current-password'}" minlength="6" required></label>
        <p id="say" role="alert" class="wrong"></p>
        <div class="acts"><button>${joining ? 'Create account' : 'Log in'}</button><button type="button" class="alt" id="swap">${joining ? 'I have an account' : 'Create an account'}</button>${joining ? '' : '<button type="button" class="alt" id="forgot">Forgot password</button>'}</div></form>
      <p class="soft">Other players see only the nickname and club you choose, and your scores. They never see your email. <a class="nudge" href="#privacy">Privacy</a></p>`);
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
      const next = { name, club: form.club.value }, joined = !profile;
      await api.setProfile(next); profile = next; last.set({ uid, ...next }); if (joined) track('sign_up'); await submit();
      await api.renameIn(next).catch(e => console.error(e)); groups = null;
      await loadPast().then(scores).then(saveTotal).catch(e => console.error(e));
      goTo(invite.get() ? 'join=' + invite.get() : done() ? 'table' : 'home');
    }); };
    if (!profile) return;
    $('#out').onclick = e => run(e.target, api.logOut);
    $('#remove').onclick = e => {
      if (!e.target.dataset.sure) { e.target.dataset.sure = 1; e.target.textContent = 'Delete it and all my scores'; return; }
      run(e.target, async () => { await api.remove(); forget(); location.hash = 'home'; });
    };
  }

  /* ---------- tables ---------- */
  const full = all => all.filter(p => games.every(g => g.id in p.games));
  const row = (place, club, title, sub, value, isMe, more, zone) => { const inner = `<b>${place}</b>${shirt(club)}<div><h3>${esc(title)}${zone ? ` <span class="tag">${ZONES[zone]}</span>` : ''}</h3><p>${esc(sub)}</p></div><div class="num">${value}</div>`, cls = `row place${isMe ? " me" : ""}${zone ? ' ' + zone : ''}`; return more ? `<details><summary class="${cls}">${inner}</summary>${more}</details>` : `<div class="${cls}">${inner}</div>`; };
  // Someone who has finished every game. Tapping them opens their five-a-side team.
  const person = (p, note = '') => { const t = pitch(p.order.filter(id => games.some(g => g.id === id)).map(id => [games.find(g => g.id === id), p.games[id]])); return row(p.place, p.club, p.name, `Five-a-side: ${t.rating}, ${t.grade}${note}`, p.total, p.uid === uid, `${t.html}<p class="soft">${games.map(g => `${g.name} ${p.games[g.id]}`).join(", ")}</p>`, p.zone); };
  // Someone on a table longer than a day.
  const days = n => `${num(n)} day${n === 1 ? '' : 's'}`;
  const regular = (p, note = '') => row(p.place, p.club, p.name, `${days(p.days)} played, ${Math.round(p.total / p.days)} a day${note}`, num(p.total), p.uid === uid, '', p.zone);
  // Up to 30 people are all shown. After that it's the top 20, you, and the bottom of the table, with the gaps marked.
  const board = (people, draw) => {
    const n = people.length, keep = people.map((p, i) => n <= 30 || i < 20 || p.uid === uid || i >= n - Math.min(3, bands(n).down));
    const shown = people.filter((p, i) => keep[i] || (keep[i - 1] && keep[i + 1])); // no point hiding just one
    return shown.map((p, i) => { const gap = i ? p.place - shown[i - 1].place - 1 : 0; return `${gap ? `<p class="unseen">${num(gap)} more players</p>` : ''}${draw(p)}`; }).join('');
  };
  // What the tags mean in a table of this size.
  const key = n => {
    if (n < 2) return '';
    const { title, europe, safe, down } = bands(n), places = (from, count, one, many) => count ? `, ${ordinal(from)}${count > 1 ? ` to ${ordinal(from + count - 1)} ${many}` : ` ${one}`}` : '';
    return `With ${n} players, 1st place is champion${places(2, title, 'is a title contender', 'are title contenders')}${places(2 + title, europe, 'gets European football', 'get European football')}${places(n - down - safe + 1, safe, 'is safe', 'are safe')} and ${down === 1 ? 'last place is' : `the bottom ${down} are`} in the relegation zone. `;
  };
  // How each table works, shown under it.
  const TITLE = { day: 'Daily table', week: 'Weekly table', month: 'Monthly table', all: 'All-time table' };
  const rules = period => {
    const from = d => new Date(d + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
    if (period === 'day') return `Each game is worth up to 100 points. You join the table when you've finished all ${games.length}. If two people are level, the best single game decides.`;
    return `${period === 'week' ? `The weekly table runs from Sunday to Saturday. This one started on ${from(since('week', day))}. ` : period === 'month' ? `The monthly table starts afresh on the 1st. This one started on ${from(since('month', day))}. ` : ''}Every point from every finished game counts, so it pays to play each day. If two people are level, whoever has played fewer days is ahead.`;
  };
  // Addresses: "table" and "friends=CODE" are for today, and "=week", "=month" or "=all" on the end is for longer.
  const at = (to, period) => to + (period === 'day' ? '' : '=' + period);
  // The buttons along the top: everyone, someone's list of tables, then each friends' table. With more than three tables, those
  // would fill a phone's screen, so they go in a list that opens under a "Friends only" button. Below is the switch between
  // periods, which every link keeps to.
  const tabs = (list, here, period) => {
    const tab = (to, name) => `<a href="#${at(to, period)}"${to === here ? ' aria-current="page"' : ''}>${esc(name)}</a>`;
    const all = tab('table', 'Everyone'), mine = tab('friends', list.length ? 'My tables' : "Friends' tables"), each = list.map(t => tab('friends=' + t.code, t.name)).join('');
    return `<nav class="tabs${list.length > 3 ? ' fit' : ''}" aria-label="Tables">${list.length <= 3 ? all + mine + each
      : `${all}<button id="pick" aria-expanded="false" aria-controls="picks"${here.startsWith('friends=') ? ' aria-current="true"' : ''}>Friends only</button>${mine}<div id="picks" class="picks" hidden>${each}</div>`}</nav>
      ${here === 'friends' && !list.length ? '' : `<nav class="switch" aria-label="Period">${Object.entries({ day: 'Today', week: 'Week', month: 'Month', all: 'All-time' }).map(([p, name]) => `<a href="#${at(here, p)}"${p === period ? ' aria-current="page"' : ''}>${name}</a>`).join('')}</nav>`}`;
  };
  // Listens on the whole page, so it keeps working however often a table is drawn again.
  document.addEventListener('click', e => {
    const b = e.target.closest?.('#pick'); if (!b) return;
    const shut = b.getAttribute('aria-expanded') === 'true';
    b.setAttribute('aria-expanded', !shut); $('#picks').hidden = shut;
  });
  const when = period => PERIODS[period] && ' ' + PERIODS[period]; // " this week", or nothing for all time
  // The clubs on a table, ranked by their fans on that table. Your club is always there, even before any of its fans have a score.
  const clubTable = (s, period) => {
    if (!s.clubs.length) return '';
    const long = period !== 'day', own = s.me?.club ?? profile.club, line = clubLines(s, period, own);
    return `<section class="stack"><h2>Which fans have ball knowledge?</h2><p>${esc(line.you)} <b class="best">${esc(line.best)}</b></p>
      <div class="rows">${s.clubs.map(c => row(c.place, c.club, c.club, `${num(c.fans)} fan${c.fans > 1 ? 's' : ''}`, `${Math.round(c.average)}<small>${long ? 'a day' : 'average'}</small>`, c.club === own)).join('')}${own === 'Neutral' || s.mine || s.clubs.some(c => c.club === own) ? '' : row('–', own, own, long ? `No points${when(period) || ' yet'}` : 'No fans have finished today', '', true)}</div></section>`;
  };
  // Shows a loading line, then runs job(). draw() does nothing if the player has moved to another screen meanwhile.
  async function load(title, job) {
    frame(title, '<p>Loading…</p>');
    const here = $('main'), draw = (t, html) => here.isConnected && (frame(t, html), true);
    try { await job(draw); } catch (e) { draw(title, sorry(e)); }
  }

  // The list of someone's friends' tables and their place in each, with forms to start or join one.
  const friends = period => load("Friends' tables", async draw => {
    const [list] = await Promise.all([tables(), submit().catch(e => console.error(e))]), all = list.length ? await scoresFor(period) : [], spare = MAX_TABLES - list.length;
    const mine = t => { const { me, people } = friendTable(t, all, games.map(g => g.id), uid, period !== 'day'); return me ? `${ordinal(me.place)}<small>of ${people.length}${when(period) || ' all-time'}</small>` : ''; };
    if (!draw("Friends' tables", `${tabs(list, 'friends', period)}
      ${list.length ? `<div class="rows">${list.map(t => `<a class="row group" href="#${at('friends=' + t.code, period)}"><div><h3>${esc(t.name)}</h3><p>${t.uids.length} player${t.uids.length === 1 ? '' : 's'}</p></div><div class="num">${mine(t)}</div></a>`).join('')}</div>` : '<p class="rule">Start a table, send the link to your friends, and see who comes out on top each day and over time.</p>'}
      ${spare ? `<form id="new" class="form"><label>Start a table<input name="name" maxlength="30" required autocomplete="off" placeholder="Name your table"></label><div class="acts"><button>Create table</button></div></form>
        <form id="code" class="form"><label>Join a table<input name="code" required autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Invite code or link"></label><div class="acts"><button class="alt">Join table</button></div></form>` : ''}
      <p id="say" role="alert" class="wrong"></p>
      <p class="soft">${spare ? `You can be in up to ${MAX_TABLES} tables at once.` : `You're in ${MAX_TABLES} tables, which is the most you can have. Leave one to start or join another.`}</p>`) || !spare) return;
    $('#new').onsubmit = e => { e.preventDefault(); const f = e.target; run(f.querySelector('button'), async () => {
      const name = f.name.value.trim().replace(/\s+/g, ' ');
      if (name.length < 2) return say('Use a name of at least 2 letters.');
      groups = null;
      if ((await tables()).length >= MAX_TABLES) return friends(period); // made one on another device meanwhile
      const code = newCode();
      await api.createTable(code, name, profile); track('create_table'); groups = null; goTo('friends=' + code);
    }); };
    $('#code').onsubmit = e => { e.preventDefault(); const c = readCode(e.target.code.value); c ? goTo('join=' + c) : say('That isn\'t an invite code. It should be 8 letters and numbers.'); };
  });

  // One friends' table. Every place on it is among the people in it.
  const group = (code, period) => load("Friends' table", async draw => {
    const [list] = await Promise.all([tables(), submit().catch(e => console.error(e))]), t = list.find(t => t.code === code), long = period !== 'day';
    if (!t) return goTo('friends');
    const s = friendTable(t, await scoresFor(period), games.map(g => g.id), uid, long), { people, me, rest } = s, left = missing();
    const link = `${location.origin}${location.pathname}${sample ? '?sample' : ''}#join=${code}`;
    const idle = p => { const n = p.games ? games.filter(g => g.id in p.games).length : 0; return row('', p.club, p.name, long ? `Not played${when(period) || ' yet'}` : n ? `${n} of ${games.length} games played` : 'Not played today', n ? p.total : '', p.uid === uid); };
    if (!draw("Friends' table", `${tabs(list, 'friends=' + code, period)}<h2 class="name">${esc(t.name)}</h2>
      ${me ? `<p>${long ? `You're ${ordinal(me.place)} of ${people.length}${when(period)}, with ${num(me.total)} points from ${days(me.days)}.` : people.length === 1 ? "You're the first to finish today." : `You're ${ordinal(me.place)} of the ${people.length} who have finished today.`}</p>`
        : long ? '<p>Finish a game to start collecting points.</p>' : `<p>Finish today's games to get a place. Still to play: ${left.map(g => g.name).join(', ')}.</p><div class="acts"><button data-go="${left[0]?.id || 'home'}">Play ${left[0]?.name || ''}</button></div>`}
      ${people.length ? `<div class="rows reveal">${people.map(p => (long ? regular : person)(p)).join('')}</div>` : ''}
      ${rest.length ? `<section class="stack"><h2>${long ? `No points${when(period) || ' yet'}` : people.length ? 'Still to finish' : 'Nobody has finished yet'}</h2><div class="rows">${rest.map(idle).join('')}</div></section>` : ''}
      ${s.clubs.length > 1 ? clubTable(s, period) : ''}
      <p class="soft">${key(people.length)}${rules(period)}</p>
      <section class="stack"><h2>Invite friends</h2><p>Anyone with this link can join, so only share it with people you know.</p><p class="link-box">${esc(link)}</p><p class="soft">Or give them the code: <b>${code}</b></p>
        <div class="acts"><button id="invite">Send invite</button><button class="alt" id="leave">Leave table</button></div><p id="say" role="alert" class="wrong"></p></section>`)) return;
    $('#invite').onclick = async e => {
      track('share', { method: 'invite', content_type: 'table' });
      const text = `Join my table "${t.name}" on PL Matchday: Ball Knowledge`, b = e.target;
      try { if (navigator.share) await navigator.share({ text, url: link }); else { await navigator.clipboard.writeText(`${text}: ${link}`); b.textContent = 'Invite copied'; } }
      catch (err) { if (err.name !== 'AbortError') say('Copy the link above and send it to your friends.'); }
    };
    $('#leave').onclick = e => {
      if (!e.target.dataset.sure) { e.target.dataset.sure = 1; e.target.textContent = t.uids.length === 1 ? 'Tap again to delete it' : 'Tap again to leave'; return; }
      run(e.target, async () => { await api.leaveTable(code); groups = null; goTo('friends'); });
    };
  });

  // Where an invite link leads, once logged in.
  const join = raw => load('Join a table', async draw => {
    const code = readCode(raw || ''), t = code && await api.getTable(code);
    const no = why => { invite.set(null); draw('Join a table', `<p>${why}</p><div class="acts"><button data-go="friends">My tables</button></div>`); };
    if (!t) return no('That invite doesn\'t lead to a table. Check the link, or ask your friend to send it again.');
    if (t.uids.includes(uid)) { invite.set(null); groups = null; return goTo('friends=' + code); }
    groups = null;
    if ((await tables()).length >= MAX_TABLES) return no(`You're already in ${MAX_TABLES} tables, which is the most you can have. Leave one, then open the invite to "${esc(t.name)}" again.`);
    if (t.uids.length >= MAX_PLAYERS) return no(`"${esc(t.name)}" is full. A table holds up to ${MAX_PLAYERS} players.`);
    const names = t.uids.slice(0, 5).map(id => t.people[id].name), more = t.uids.length - names.length;
    if (!draw('Join a table', `<h2 class="name">${esc(t.name)}</h2><p>${t.uids.length} player${t.uids.length === 1 ? '' : 's'}: ${names.map(esc).join(', ')}${more ? ` and ${more} more` : ''}.</p>
      <p class="soft">They'll see your nickname, your club and your scores. You can leave at any time.</p>
      <p id="say" role="alert" class="wrong"></p><div class="acts"><button id="yes">Join table</button><button class="alt" id="no">Not now</button></div>`)) return;
    $('#yes').onclick = e => run(e.target, async () => { await api.joinTable(code, profile); track('join_table'); invite.set(null); groups = null; goTo('friends=' + code); });
    $('#no').onclick = () => { invite.set(null); goTo('home'); };
  });

  // The table with everyone on it.
  const everyone = period => load(TITLE[period], async draw => {
    await submit();
    const long = period !== 'day', [all, list] = await Promise.all([scoresFor(period), tables().catch(e => (console.error(e), []))]), ready = long ? all : full(all);
    const s = standings(ready, uid, long), { people, me } = s, playing = all.length - ready.length, left = missing(), n = people.length;
    draw(TITLE[period], `${tabs(list, 'table', period)}${me ? `<h2 class="result">${me.place === 1 ? 'Top of the table' : `${ordinal(me.place)} of ${num(n)}`}</h2>
        <p>${long ? `You have ${num(me.total)} points from ${days(me.days)}${when(period)}, which is ${Math.round(me.total / me.days)} a day.` : `You scored ${me.total} out of ${MAX}${n > 1 ? ` and beat ${s.beaten} of today's ${n - 1} other player${n === 2 ? '' : 's'}` : ''}.`}</p>`
      : `<h2>${long ? 'Finish a game' : "Finish today's games"} to join the table</h2>${long ? '' : `<p>Still to play: ${left.map(g => g.name).join(', ')}.</p>`}<div class="acts"><button data-go="${left[0]?.id || 'home'}">Play ${left[0]?.name || ''}</button></div>`}
      ${n ? `<section class="stack"><h2>${long ? 'All players' : "Today's players"}</h2>${long ? '' : '<p>Tap a player to see their five-a-side team.</p>'}<div class="rows reveal">${board(people, p => (long ? regular : person)(p))}</div></section>` : `<p>${long ? 'Nobody has any points yet.' : "Nobody has finished today's games yet."}</p>`}
      ${clubTable(s, period)}
      <p class="soft">${key(n)}${rules(period)}${playing ? ` ${playing} more ${playing === 1 ? 'person is' : 'people are'} still playing today.` : ''}</p>`);
  });

  await new Promise(ready => api.onUser(async id => {
    const first = uid === undefined;
    uid = id; profile = null; lost = false; cached = null; groups = null; overall = null; now = null; known = false; loaded = null; past = {};
    if (uid) try { profile = await api.getProfile(); } catch (e) { // not the same as having no profile yet
      console.error(e); const p = last.get();
      if (p?.uid === uid) profile = { name: p.name, club: p.club }; else lost = true;
    }
    if (id !== uid) return; // logged out or changed account meanwhile
    if (!lost) last.set(profile && { uid, ...profile });
    // The rest carries on in the background, so nobody waits for it to see the home page.
    settled = !profile ? Promise.resolve() : submit().catch(e => console.error(e)).then(loadPast).then(saveTotal).catch(e => console.error(e));
    first ? ready() : uid && !profile && !lost ? (location.hash === '#account' ? edit() : location.hash = 'account') : refresh();
  }));

  // screens that need an account: log in first, then pick a nickname and club
  const member = screen => (code, view) => !uid ? logIn() : lost ? frame('Account', sorry(Error('no profile'))) : !profile ? edit() : screen(code, view);
  const account = member(() => load('Your account', async () => { const here = $('main'); await settled; if (here.isConnected) edit(); })); // your record needs your past days
  return {
    screens: { account: code => !uid ? logIn(code === 'new' || !!invite.get()) : account(), table: member(period => everyone(period in PERIODS ? period : 'day')), friends: member((code, period) => !code || code in PERIODS ? friends(code || 'day') : group(code, period in PERIODS ? period : 'day')), join: code => { invite.set(readCode(code || '')); member(join)(code); } },
    // fills in the home page: this week's place, today's place, and how each finished game compares
    async rank() {
      if (!uid || !profile) return;
      const run = () => { const e = $('#streak'); if (e) e.textContent = this.streak(); };
      await settled; run();
      try {
        await submit(); const all = await scores(); run();
        const week = standings(addUp(await recent(since('week', day))), uid, true), place = summary(week), box = $('.week');
        if (box) {
          box.innerHTML = place ? `<b>This week: ${place.place}</b>${week.me.zone ? ` <span class="tag ${week.me.zone}">${ZONES[week.me.zone]}</span>` : ''}<br>${esc(place.chase)}` : "<b>This week</b><br>Finish a game to join the weekly table.";
          box.hidden = false;
        }
        // The same place as the daily table once every game is finished. Before that, a comparison on the games finished so far.
        const table = standings(full(all), uid), mine = table.me ? { place: table.me.place, of: table.people.length } : soFar(all, uid), e = $('#place');
        if (mine && e) { e.textContent = `${ordinal(mine.place)} of ${mine.of}`; e.previousElementSibling.textContent = table.me ? 'Place today' : 'Place so far'; e.parentNode.hidden = false; }
        for (const e of app.querySelectorAll("[data-rank]")) {
          const k = gameRank(all, uid, e.dataset.rank);
          if (k) e.textContent = [k.beaten == null ? "First to finish today" : `Beat ${k.beaten}% of players`, k.club === "Neutral" ? "" : `${ordinal(k.place)} of ${k.fans} ${k.club} fan${k.fans === 1 ? "" : "s"}`].filter(Boolean).join(". ");
        }
      } catch (e) { console.error(e); }
    },
    streak: () => { const n = myRun().now; return `${n} day${n === 1 ? '' : 's'}`; },
    // What the Today card on the home page asks for. Once a game is finished its button copies the result, so only the text and link show.
    nudge: played => profile ? { to: 'friends', button: 'Invite friends', text: played ? 'Invite friends' : '' }
      : uid ? { to: 'account', button: 'Pick your club', text: played ? 'Pick your club to save your scores' : 'One step left to join the leaderboard.' }
      : { to: 'account=new', button: 'Sign up', text: played ? 'Sign up to save your scores' : 'Sign up free to keep your streak.' },
    // the line under a finished game's buttons, for anyone without an account
    save: () => profile ? '' : `<p class="soft"><a class="nudge" href="#account${uid ? '' : '=new'}">${uid ? 'Pick your club' : 'Sign up'}</a> to save this score and see how you rank.</p>`,
    strip: () => strip(profile, uid, lost), lost: () => lost,
    // the button shown after the last game of the day
    ending: () => done() ? `<button data-go="table">See how you ranked</button>` : '',
    finished: () => submit().catch(e => console.error(e)),
  };
}
