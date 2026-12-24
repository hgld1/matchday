// Log-in, favourite club, and the daily and all-time tables. app.js calls startLeague() and shows what it returns.
import { esc, num, sum, ordinal } from '../lib.js';
import { kit, shirt } from '../shirts.js';
import { standings, verdict, gameRank, soFar, streaks, ZONES, bands } from "./standings.js";
import { MAX_TABLES, MAX_PLAYERS, newCode, readCode, friendTable } from './friends.js';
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
const PAST = 'topbins:past';
// Who was last logged in on this browser, so the home page can greet them before Firebase has answered.
const last = { get: () => { try { return JSON.parse(localStorage.getItem('topbins:me')); } catch { return null; } }, set: p => { try { p ? localStorage.setItem('topbins:me', JSON.stringify(p)) : localStorage.removeItem('topbins:me'); } catch {} } };
// The strip under the games on the home page. app.js shows early() until accounts have loaded.
const strip = (profile, uid, lost) => lost ? '<div class="me-strip"><p><b>Your account didn\'t load</b><br>Check your connection and try again. The games still work.</p><div class="acts"><button data-again>Try again</button></div></div>' : profile
      ? `<div class="me-strip">${shirt(profile.club)}<p><b>${esc(profile.name)}</b><br>${profile.club === 'Neutral' ? 'Neutral' : esc(profile.club) + ' fan'}</p><div class="acts"><button data-go="table">Leaderboard</button><button class="alt" data-go="friends">Friends' tables</button><button class="alt" data-go="account">Account</button></div></div>`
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
  const forget = () => { past = {}; try { localStorage.removeItem(PAST); localStorage.removeItem(SENT); } catch {} };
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
  const scores = async () => {
    if (!cached || Date.now() - cached.at > 180000) cached = { at: Date.now(), list: await api.table(day) };
    addToday(cached.list);
    return cached.list;
  };
  const totals = async () => {
    await settled; await scores(); await saveTotal(); // so your own line is right
    if (!overall || Date.now() - overall.at > 180000) overall = { at: Date.now(), list: await api.totals() };
    return overall.list;
  };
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
  // Someone on an all-time table.
  const days = n => `${num(n)} day${n === 1 ? '' : 's'}`;
  const regular = (p, note = '') => row(p.place, p.club, p.name, `${days(p.days)} played, ${Math.round(p.total / p.days)} a day${note}`, num(p.total), p.uid === uid, '', p.zone);
  // Up to 30 people are all shown. After that it's the top 20, you, and the bottom of the table, with the gaps marked.
  const board = (people, draw) => {
    const n = people.length, keep = people.map((p, i) => n <= 30 || i < 20 || p.uid === uid || i >= n - Math.min(3, bands(n).down));
    const shown = people.filter((p, i) => keep[i] || (keep[i - 1] && keep[i + 1])); // no point hiding just one
    return shown.map((p, i) => { const gap = i ? p.place - shown[i - 1].place - 1 : 0; return `${gap ? `<p class="unseen">${num(gap)} more players</p>` : ''}${draw(p)}`; }).join('');
  };
  // What the tags mean in a table of this size.
  const key = n => { const { title, europe, down } = bands(n), places = (from, count, one, many) => count ? `, ${ordinal(from)}${count > 1 ? ` to ${ordinal(from + count - 1)} ${many}` : ` ${one}`}` : ''; return n < 2 ? '' : `With ${n} players, 1st place is champion${places(2, title, 'is a title contender', 'are title contenders')}${places(2 + title, europe, 'gets European football', 'get European football')} and ${down === 1 ? 'last place is' : `the bottom ${down} are`} in the relegation zone. `; };
  const LEVEL = "If two people are level, the best single game decides.";
  const RULE = "Every point from every finished game counts, so it pays to play each day. If two people are level, whoever has played fewer days is ahead.";
  // The links along the top: everyone, then each friends' table, then a switch between today and all time. With more than three
  // tables only the open one gets a link, so they don't fill a phone's screen. The rest are a tap away under My tables.
  const tabs = (list, at, all) => { const tab = (to, name) => `<a href="#${to}${all && to !== 'friends' ? '=all' : ''}"${to === at ? ' aria-current="page"' : ''}>${esc(name)}</a>`; return `<nav class="tabs" aria-label="Tables">${tab('table', 'Everyone')}${list.filter(t => list.length <= 3 || at === 'friends=' + t.code).map(t => tab('friends=' + t.code, t.name)).join('')}${tab('friends', list.length ? 'My tables' : "Friends' tables")}</nav>${at === 'friends' ? '' : `<nav class="switch" aria-label="Period"><a href="#${at}"${all ? '' : ' aria-current="page"'}>Today</a><a href="#${at}=all"${all ? ' aria-current="page"' : ''}>All-time</a></nav>`}`; };
  // Shows a loading line, then runs job(). draw() does nothing if the player has moved to another screen meanwhile.
  async function load(title, job) {
    frame(title, '<p>Loading…</p>');
    const here = $('main'), draw = (t, html) => here.isConnected && (frame(t, html), true);
    try { await job(draw); } catch (e) { draw(title, sorry(e)); }
  }

  // The list of someone's friends' tables, with forms to start or join one.
  const friends = () => load("Friends' tables", async draw => {
    const [list] = await Promise.all([tables(), submit().catch(e => console.error(e))]), all = list.length ? await scores() : [], spare = MAX_TABLES - list.length;
    const mine = t => { const { me, people } = friendTable(t, all, games.map(g => g.id), uid); return me ? `${ordinal(me.place)}<small>of ${people.length} today</small>` : ''; };
    if (!draw("Friends' tables", `${tabs(list, 'friends')}
      ${list.length ? `<div class="rows">${list.map(t => `<a class="row group" href="#friends=${t.code}"><div><h3>${esc(t.name)}</h3><p>${t.uids.length} player${t.uids.length === 1 ? '' : 's'}</p></div><div class="num">${mine(t)}</div></a>`).join('')}</div>` : '<p class="rule">Start a table, send the link to your friends, and see who comes out on top each day and over time.</p>'}
      ${spare ? `<form id="new" class="form"><label>Start a table<input name="name" maxlength="30" required autocomplete="off" placeholder="Name your table"></label><div class="acts"><button>Create table</button></div></form>
        <form id="code" class="form"><label>Join a table<input name="code" required autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Invite code or link"></label><div class="acts"><button class="alt">Join table</button></div></form>` : ''}
      <p id="say" role="alert" class="wrong"></p>
      <p class="soft">${spare ? `You can be in up to ${MAX_TABLES} tables at once.` : `You're in ${MAX_TABLES} tables, which is the most you can have. Leave one to start or join another.`}</p>`) || !spare) return;
    $('#new').onsubmit = e => { e.preventDefault(); const f = e.target; run(f.querySelector('button'), async () => {
      const name = f.name.value.trim().replace(/\s+/g, ' ');
      if (name.length < 2) return say('Use a name of at least 2 letters.');
      groups = null;
      if ((await tables()).length >= MAX_TABLES) return friends(); // made one on another device meanwhile
      const code = newCode();
      await api.createTable(code, name, profile); track('create_table'); groups = null; goTo('friends=' + code);
    }); };
    $('#code').onsubmit = e => { e.preventDefault(); const c = readCode(e.target.code.value); c ? goTo('join=' + c) : say('That isn\'t an invite code. It should be 8 letters and numbers.'); };
  });

  // One friends' table.
  const group = (code, view) => load("Friends' table", async draw => {
    const [list] = await Promise.all([tables(), submit().catch(e => console.error(e))]), t = list.find(t => t.code === code), ever = view === 'all';
    if (!t) return goTo('friends');
    const all = ever ? await totals() : await scores(), { people, me, rest } = friendTable(t, all, games.map(g => g.id), uid, ever), everyone = standings(ever ? all : full(all), uid, ever).people, left = missing();
    const among = p => ordinal(everyone.find(o => o.uid === p.uid).place), link = `${location.origin}${location.pathname}${sample ? '?sample' : ''}#join=${code}`;
    if (!draw("Friends' table", `${tabs(list, 'friends=' + code, ever)}<h2 class="name">${esc(t.name)}</h2>
      ${ever ? (me ? `<p>You're ${ordinal(me.place)} of ${people.length} with ${num(me.total)} points from ${days(me.days)}, and ${among(me)} of ${num(everyone.length)} overall.</p>` : '<p>Finish a game to start collecting points.</p>') : me ? `<p>${people.length === 1 ? `You're the first to finish today` : `You're ${ordinal(me.place)} of the ${people.length} who have finished today`}, and ${among(me)} of ${everyone.length} overall.</p>`
        : `<p>Finish today's games to get a place. Still to play: ${left.map(g => g.name).join(', ')}.</p><div class="acts"><button data-go="${left[0]?.id || 'home'}">Play ${left[0]?.name || ''}</button></div>`}
      ${people.length ? `<div class="rows reveal">${people.map(p => (ever ? regular : person)(p, `. ${among(p)} overall`)).join('')}</div>` : ''}
      ${rest.length ? `<section class="stack"><h2>${ever ? 'No points yet' : people.length ? 'Still to finish' : 'Nobody has finished yet'}</h2><div class="rows">${rest.map(p => { const n = p.games ? games.filter(g => g.id in p.games).length : 0; return row('', p.club, p.name, ever ? 'Joins the table after their next visit' : n ? `${n} of ${games.length} games played` : 'Not played today', n ? p.total : '', p.uid === uid); }).join('')}</div></section>` : ''}
      ${people.length > 1 || ever ? `<p class="soft">${key(people.length)}${ever ? RULE : LEVEL}</p>` : ''}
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

  const table = view => view === 'all' ? allTime() : daily();

  const allTime = () => load('All-time table', async draw => {
    await submit();
    const [all, list] = await Promise.all([totals(), tables().catch(e => (console.error(e), []))]), s = standings(all, uid, true), { people, me, clubs, mine } = s, line = verdict(s, true);
    draw('All-time table', `${tabs(list, 'table', true)}${me ? `<h2 class="result">${me.place === 1 ? 'Top of the table' : `${ordinal(me.place)} of ${num(people.length)}`}</h2><p>You have ${num(me.total)} points from ${days(me.days)}, which is ${Math.round(me.total / me.days)} a day.</p>`
        : `<h2>Finish a game to join the table</h2><div class="acts"><button data-go="${missing()[0]?.id || 'home'}">Play ${missing()[0]?.name || ''}</button></div>`}
      ${people.length ? `<section class="stack"><h2>All players</h2><div class="rows reveal">${board(people, p => regular(p))}</div></section>` : '<p>Nobody has any points yet.</p>'}
      ${clubs.length ? `<section class="stack"><h2>Which fans have ball knowledge?</h2>${line ? `<p>${esc(line)}</p>` : ''}<div class="rows">${clubs.map(c => row(c.place, c.club, c.club, `${num(c.fans)} fan${c.fans > 1 ? 's' : ''}`, `${Math.round(c.average)}<small>a day</small>`, mine === c)).join('')}</div></section>` : ''}
      <p class="soft">${key(people.length)}${RULE}</p>`);
  });

  async function daily() {
    frame('Daily table', '<p>Loading today\'s scores…</p>');
    const here = $('main');
    let s, list = [];
    let playing = 0;
    try { await submit(); const all = await scores(), done = full(all); playing = all.length - done.length; s = standings(done, uid); list = await tables().catch(e => (console.error(e), [])); }
    catch (e) { if (here.isConnected) frame('Daily table', sorry(e)); return; }
    if (!here.isConnected) return; // moved to another screen while loading
    const { people, me, clubs, mine } = s, left = missing();
    frame('Daily table', `${tabs(list, 'table')}${me ? `<h2 class="result">${me.place === 1 ? 'Top of the table' : `${ordinal(me.place)} of ${people.length}`}</h2>
        <p>You scored ${me.total} out of ${MAX}${people.length > 1 ? ` and beat ${s.beaten} of today's ${people.length - 1} other player${people.length === 2 ? '' : 's'}` : ''}.</p>`
      : `<h2>Finish today's games to join the table</h2><p>Still to play: ${left.map(g => g.name).join(', ')}.</p><div class="acts"><button data-go="${left[0]?.id || 'home'}">Play ${left[0]?.name || ''}</button></div>`}
      ${clubs.length ? `<section class="stack"><h2>Which fans have ball knowledge?</h2>${verdict(s) ? `<p>${esc(verdict(s))}</p>` : ''}
        <div class="rows reveal">${clubs.map(c => row(c.place, c.club, c.club, `${c.fans} fan${c.fans > 1 ? 's' : ''} today`, `${Math.round(c.average)}<small>average</small>`, mine === c)).join('')}</div></section>` : ''}
      ${people.length ? `<section class="stack"><h2>Today's players</h2><p>Tap a player to see their five-a-side team.</p><div class="rows">${board(people, p => person(p))}</div></section>` : '<p>Nobody has finished today\'s games yet.</p>'}
      <p class="soft">Each game is worth up to 100 points. You join the table when you've finished all ${games.length}. ${key(people.length)}${people.length > 1 ? LEVEL : ''}${playing ? ` ${playing} more ${playing === 1 ? "person is" : "people are"} still playing.` : ""}</p>`);
  }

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
    screens: { account: code => !uid ? logIn(code === 'new' || !!invite.get()) : account(), table: member(table), friends: member((code, view) => code ? group(code, view) : friends()), join: code => { invite.set(readCode(code || '')); member(join)(code); } },
    // fills in how each finished game compares, on the home page
    async rank() {
      if (!uid || !profile) return;
      const run = () => { const e = $('#streak'); if (e) e.textContent = this.streak(); };
      await settled; run();
      if (!results().length) return;
      try {
        await submit(); const all = await scores(); run();
        const mine = soFar(all, uid), place = $('#place');
        if (mine && place) { place.textContent = `${ordinal(mine.place)} of ${mine.of}`; place.parentNode.hidden = false; }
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
