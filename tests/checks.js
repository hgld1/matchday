// Checks every game against every data release that is live or coming. Runs in Node (run.mjs) and in a browser (index.html).
import { prepare, dayKey, releaseFor } from '../web/js/lib.js';
import { kit } from '../web/js/shirts.js';
import games from '../web/js/games/index.js';
import { standings, clubLines, summary, gameRank, merge, soFar, streaks, zone, bands, ZONES, addUp, catchUp, since } from '../web/js/league/standings.js';
import { newCode, readCode, friendTable } from '../web/js/league/friends.js';
import { patient } from '../web/js/league/patient.js';
import { prepareTrivia } from '../web/js/trivia.js';
import { signings, gradeOf } from '../web/js/calibre.js';
import { pastDay } from '../web/js/practice.js';
import { isFrom } from '../web/js/nations.js';
import { pickTeam, SLOTS, grade, rating } from '../web/js/team.js';

export async function check(load, days = 365) {
  const log = [], need = (ok, msg) => { if (!ok) throw Error(msg); };
  const index = await load('index.json'), today = dayKey(new Date());
  need(index.length && index[0].from <= today, 'no data release has started yet');
  need(new Set(games.map(g => g.id)).size === games.length, 'two games share an id');
  for (const g of games) for (const k of ['id', 'version', 'name', 'blurb', 'art', 'make', 'check', 'start', 'result', 'share', 'points', 'play']) need(g[k] != null, `${g.id} is missing "${k}"`);

  need(['Free agent', 'Squad player', 'Solid', 'World class', 'Icon', 'Legendary'].join() === [...new Set(Array.from({ length: 101 }, (_, i) => grade(rating(i)).name))].join(), 'the signing grades are out of order');
  for (const rel of new Set([releaseFor(index, today), ...index.filter(r => r.from > today)])) {
    const raw = await load(rel.dir + '/players.json'), players = prepare(raw), trivia = prepareTrivia(await load(rel.dir + '/trivia.json'), players);
    need(new Set(raw.map(p => p.n)).size === raw.length, 'two players share a name');
    for (const c of new Set(raw.flatMap(p => p.s.map(s => s[0])))) need(kit[c], `${c} has no shirt in shirts.js`);
    for (const p of raw) for (const s of p.s) need((s[4] || 0) <= Math.max(s[3] || 0, 220) && (s[2] == null || s[2] >= s[1]), `${p.n} has an impossible record`);
    log.push(`Data ${rel.from}: ${raw.length} players`);
    const who = n => players.find(p => p.n === n) || need(false, `${n} is missing`), pools = signings(players), level = n => gradeOf(who(n));
    need(raw.every(p => p.r >= 0 && p.r <= 5 && p.w), 'someone has no grade');
    for (const pos of ['GK', 'DF', 'MF', 'FW']) pools[pos].forEach((l, g) => need(l.length >= 3, `only ${l.length} ${pos} players at grade ${g}`));
    for (const [n, lo, hi] of [['Thierry Henry', 5, 5], ['Steven Gerrard', 5, 5], ['Petr Čech', 5, 5], ['Eric Cantona', 5, 5], ['Manuel Almunia', 0, 1], ['Nicklas Bendtner', 0, 2], ['Luka Modrić', 4, 5], ['Sandro Tonali', 2, 4], ['Michael Olise', 3, 5]]) need(level(n) >= lo && level(n) <= hi, `${n} is at grade ${level(n)}`);
    if (raw[0].s[0].length > 6) { // short loans and other clubs that were once missing: these are matters of record
      const at = (n, club, y) => who(n).s.some(s => s[0] === club && s[6].some(x => (x[0] ?? x) === y));
      for (const [n, club, y] of [['James Beattie', 'Blackpool', 2010], ['James Beattie', 'Stoke', 2009], ['Hermann Hreiðarsson', 'Crystal Palace', 1997], ['Hermann Hreiðarsson', 'Wimbledon', 1999], ['Hermann Hreiðarsson', 'Ipswich', 2000], ['Hermann Hreiðarsson', 'Charlton', 2003], ['Hermann Hreiðarsson', 'Portsmouth', 2007], ['Andy Cole', 'Newcastle', 1994], ['Andy Cole', 'Man United', 1994], ['Robbie Keane', 'West Ham', 2010], ['Daniel Sturridge', 'Bolton', 2010], ['Jack Wilshere', 'Bolton', 2009]]) need(at(n, club, y), `${n} should be at ${club} in ${y}`);
      // thin evidence must never be stated as fact: Coid was at Blackpool but not known to have played that season, Krul's time at Luton is unsettled
      need(!raw.some(p => p.n === 'Danny Coid') && !who('Tim Krul').s.some(s => s[0] === 'Luton'), 'a club is claimed without proof');
      need(raw.every(p => p.s.length && p.s.every(s => typeof s[1] === 'number' && s[6].every(x => typeof (x[0] ?? x) === 'number'))), 'a year is missing or is not a number');
    }
    if (rel.from >= '2026-12-28') { // reported by players: a position lost in a list, and a country someone used to play for
      const gnabry = who('Serge Gnabry'), anita = who('Vurnon Anita');
      need(gnabry.p.includes('FW') && gnabry.p.includes('MF'), 'Serge Gnabry should be a forward and a midfielder');
      need(isFrom(anita, 'Netherlands') && isFrom(anita, 'Curaçao') && !isFrom(anita, 'Belgium'), 'Vurnon Anita should count for the Netherlands and Curaçao');
      const named = new Set(raw.map(p => p.c)); need(raw.every(p => !p.o || p.o.every(c => named.has(c) && c !== p.c)), 'a second country is not a real one');
    }
    for (let i = 0; i < 60; i++) for (const score of [0, 25, 45, 65, 80, 100]) {
      const team = pickTeam('2026-01-' + i, pools, Array(5).fill(score));
      need(team.every(t => gradeOf(t.p) === grade(t.rating).level), 'a signing does not match its grade');
      need(new Set(team.map(t => t.p.n)).size === 5 && team.every((t, j) => t.p.p[0] === SLOTS[j][0]), 'a five-a-side team is wrong');
    }
    for (const g of games) {
      for (let i = 0; i < days; i++) {
        const d = new Date(); d.setHours(12); d.setDate(d.getDate() + i);
        const day = dayKey(d), z = g.make(day, players, trivia);
        try { g.check(z, players, trivia); } catch (e) { throw Error(`${g.name}, ${day}: ${e.message}`); }
        if (i === 0) need(JSON.stringify(z) === JSON.stringify(g.make(day, players, trivia)), `${g.name} gives different puzzles on the same day`);
      }
      for (let i = 0; i < 9000; i += 90) { const d = pastDay(i); need(/^20[0-2]\d-/.test(d) && d < '2026', `${d} is not a day for extra puzzles`); try { g.check(g.make(d, players, trivia), players, trivia); } catch (e) { throw Error(`${g.name}, extra puzzle, ${d}: ${e.message}`); } }
      const rest = { 'six-degrees': [28, z => [z.a.n, z.b.n]], 'hat-trick': [14, z => z.map(q => [q.nat, q.pos, q.club].join())] }[g.id];
      if (rest) { // nobody at either end of Six degrees is back within four weeks, and no Hat-trick clue set within two
        const last = {}, from = Date.UTC(2026, 11, 29);
        for (let i = 0; i < 365; i++) for (const n of rest[1](g.make(new Date(from + i * 864e5).toISOString().slice(0, 10), players, trivia))) {
          need(last[n] == null || i - last[n] > rest[0], `${n} is back in ${g.name} after ${i - last[n]} days`); last[n] = i;
        }
      }
      log.push(`${g.name}: ${days} days of puzzles and 100 extra ones fine`);
    }
  }
  log.push(checkTable(), await checkPatience());
  return log;
}

// The tables' sums: places, tags, ties, a club that has one fan, and all-time totals.
export function checkTable() {
  const p = (uid, club, total) => ({ uid, club, total, name: uid, games: {} });
  const list = [p('a', 'Arsenal', 300), p('b', 'Arsenal', 200), p('c', 'Leeds', 300), p('d', 'Neutral', 100)];
  const same = (got, want, what) => { if (JSON.stringify(got) !== JSON.stringify(want)) throw Error(`table: ${what} is ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`); };
  const s = standings(list, 'b');
  same(games.find(g => g.id === 'six-degrees').share({ won: 1, links: 3 }), '2 players ✅', 'the copied Six degrees line');
  same(games.find(g => g.id === 'six-degrees').result({ won: 1, links: 5 }), 'Linked with 4 players', 'the Six degrees line on the home page');
  same(s.people.map(x => x.place), [1, 2, 3, 4], 'places');
  same(s.clubs.map(c => [c.club, c.fans, c.average, c.place]), [['Leeds', 1, 300, 1], ['Arsenal', 2, 250, 2]], 'clubs');
  same([s.me.place, s.beaten], [3, 1], 'your line');
  same(clubLines(s), { you: 'Arsenal are 2nd of 2 clubs today.', best: 'Leeds have the highest average, with 300 points.' }, 'club lines');
  same(clubLines(standings(list, 'd')), { you: '', best: 'Leeds have the highest average, with 300 points.' }, 'club lines for a neutral');
  same(clubLines(standings(list, 'x'), 'day', 'Ipswich').you, "Ipswich don't have a place today.", 'club lines without a score');
  same(clubLines(standings([list[0], list[2]], 'a'), 'week'), { you: 'Arsenal are 1st of 2 clubs this week.', best: 'Arsenal and Leeds are level on the highest average, with 300 points a day.' }, 'club lines when level');
  same(clubLines(standings([list[2]], 'c'), 'month'), { you: 'Leeds are the only club with a place this month so far.', best: 'Their fans average 300 points a day.' }, 'club lines for one club');
  same([standings([], 'x').me, clubLines(standings([], 'x'))], [null, null], 'nobody');
  const day = (uid, club, games) => ({ uid, club, games });
  const g = [day('a', 'Arsenal', { x: 80 }), day('b', 'Arsenal', { x: 90 }), day('c', 'Leeds', { x: 10 }), day('d', 'Leeds', {})];
  same(gameRank(g, 'a', 'x'), { others: 2, club: 'Arsenal', fans: 2, place: 2, beaten: 50 }, 'game rank');
  same([gameRank(g, 'd', 'x'), gameRank([g[0]], 'a', 'x').beaten], [null, null], 'unplayed and alone');
  const part = [day('a', 'Arsenal', { x: 80, y: 20 }), day('b', 'Arsenal', { x: 90 }), day('c', 'Leeds', { y: 10 }), day('d', 'Leeds', { z: 99 })];
  same([soFar(part, 'a'), soFar(part, 'd'), soFar(part, 'q')], [{ place: 2, of: 3 }, { place: 1, of: 1 }, null], 'place so far');
  const saved = { name: 'A', club: 'Leeds', games: { x: 10 }, order: ['x'], total: 10 };
  same(merge(saved, { name: 'B', club: 'Arsenal', games: { x: 99, y: 5 }, order: ['x', 'y'], total: 104 }), { name: 'A', club: 'Leeds', games: { x: 10, y: 5 }, order: ['x', 'y'], total: 15 }, 'adding a game');
  same(merge(saved, { games: { x: 99 }, order: ['x'] }), null, 'replaying');
  same(streaks(['2027-01-01', '2026-12-30', '2026-12-31', '2026-12-31'], '2027-01-02'), { now: 3, best: 3, days: 3 }, 'a streak over new year, before playing today');
  same(streaks(['2026-03-28', '2026-03-29', '2026-03-30', '2026-04-02'], '2026-04-02'), { now: 1, best: 3, days: 4 }, 'a broken streak');
  same(streaks([], '2026-04-02'), { now: 0, best: 0, days: 0 }, 'no days');
  // level on points: best single game, then the next, then the nickname. Never two champions.
  const tie = (uid, x, y) => ({ uid, name: uid, club: 'Leeds', games: { x, y }, total: x + y });
  same(standings([tie('a', 50, 50), tie('b', 40, 60), tie('d', 60, 40), tie('c', 10, 91)], 'a').people.map(x => x.uid), ['c', 'b', 'd', 'a'], 'the order when level');
  same([soFar([tie('a', 50, 50), tie('b', 40, 60)], 'a').place, soFar([tie('a', 50, 50), tie('b', 40, 60)], 'b').place], [2, 1], 'place so far when level');
  // tags: the real league's shape at 20, and sensible at every size
  const row = n => Array.from({ length: n }, (_, i) => zone(i + 1, n)), rank = Object.keys(ZONES);
  same([row(0), row(1), row(2), row(3), row(4)], [[], [null], ['champions', 'relegation'], ['champions', 'contenders', 'relegation'], ['champions', 'contenders', 'europe', 'relegation']], 'tags in tiny tables');
  same([row(6), row(5)[3]], [['champions', 'contenders', 'europe', 'midtable', 'safety', 'relegation'], 'midtable'], 'where safety starts');
  same([bands(20), row(20).filter(z => z === 'midtable').length], [{ title: 3, europe: 3, safe: 3, down: 3 }, 7], 'tags for 20');
  for (let n = 2; n <= 1000; n++) { const z = row(n); if (z.filter(x => x === 'champions').length !== 1 || z[0] !== 'champions' || z[n - 1] !== 'relegation' || z.some((x, i) => i && rank.indexOf(x) < rank.indexOf(z[i - 1])) || (n > 3 && new Set(z).size !== Math.min(n, 6))) throw Error(`table: tags are wrong for ${n} players`); }
  const ever = (uid, club, total, days) => ({ uid, name: uid, club, total, days }), e = standings([ever('a', 'Leeds', 900, 3), ever('b', 'Leeds', 100, 1), ever('c', 'Arsenal', 900, 2), ever('d', 'Neutral', 50, 1)], 'a', true);
  same([e.people.map(x => x.uid), e.clubs.map(c => [c.club, c.average]), e.me.place, e.me.zone], [['c', 'a', 'b', 'd'], [['Arsenal', 450], ['Leeds', 250]], 2, 'contenders'], 'the all-time table');
  same(clubLines(e, 'all'), { you: 'Leeds are 2nd of 2 clubs.', best: 'Arsenal have the highest average, with 450 points a day.' }, 'the all-time club lines');
  // weeks start on Sunday and months on the 1st, over a new year and when the clocks change
  same([since('week', '2026-12-25'), since('week', '2026-12-27'), since('week', '2026-12-26'), since('week', '2027-01-01'), since('week', '2027-03-31'), since('month', '2026-12-25'), since('month', '2027-01-01'), since('day', '2026-12-25')],
    ['2026-12-20', '2026-12-27', '2026-12-20', '2026-12-27', '2027-03-28', '2026-12-01', '2027-01-01', '2026-12-25'], 'where weeks and months start');
  const on = (day, uid, total, name = uid, club = 'Leeds') => ({ day, uid, name, club, total, games: {} });
  const week = addUp([on('2026-12-22', 'a', 300, 'New', 'Arsenal'), on('2026-12-20', 'a', 100, 'Old'), on('2026-12-21', 'b', 350)]);
  same(week, [{ uid: 'a', name: 'New', club: 'Arsenal', total: 400, days: 2 }, { uid: 'b', name: 'b', club: 'Leeds', total: 350, days: 1 }], 'adding up a week');
  same(catchUp([ever('a', 'Leeds', 900, 3), ever('b', 'Leeds', 100, 1)], week).map(p => [p.uid, p.total]), [['a', 900], ['b', 350]], 'all-time totals that are behind');
  same(['a', 'b', 'z'].map(id => summary(standings(week, id, true))), [{ place: '1st of 2', chase: '50 points ahead of b.' }, { place: '2nd of 2', chase: '50 points behind New in 1st.' }, null], "the home page's line");
  same(summary(standings(week.slice(0, 1), 'a', true)), { place: '1st so far', chase: 'Nobody else has played yet.' }, "the home page's line alone");
  const code = newCode();
  same([readCode(code), readCode(' abcd-2345 '), readCode('Join us: https://x.github.io/#join=ABCD2345')], [code, 'ABCD2345', 'ABCD2345'], 'invite codes');
  same([readCode(''), readCode('ABCD234'), readCode('ABCD2340'), readCode('https://x.github.io/')], [null, null, null, null], 'codes that are wrong');
  const pals = { people: { a: { name: 'Al', club: 'Leeds' }, b: { name: 'Bo', club: 'Leeds' }, c: { name: 'Cy', club: 'Leeds' }, e: { name: 'Ed', club: 'Leeds' } } };
  const sc = (uid, games) => ({ uid, name: 'old', club: 'Leeds', games, total: Object.values(games).reduce((x, y) => x + y, 0) });
  const f = friendTable(pals, [sc('a', { x: 5, y: 5 }), sc('b', { x: 9, y: 9 }), sc('c', { x: 99 }), sc('z', { x: 50, y: 50 })], ['x', 'y'], 'a');
  same([f.people.map(p => [p.name, p.place]), f.me.place, f.rest.map(p => p.name)], [[['Bo', 1], ['Al', 2]], 2, ['Cy', 'Ed']], "a friends' table");
  same([f.clubs.map(c => [c.club, c.fans, c.average]), f.mine.place], [[['Leeds', 2, 14]], 1], "a friends' table's clubs"); // z isn't in it
  const g2 = friendTable(pals, [ever('a', 'x', 10, 1), ever('b', 'x', 20, 1), ever('z', 'x', 99, 1)], ['x', 'y'], 'a', true);
  same([g2.people.map(p => [p.name, p.club, p.place, p.zone]), g2.rest.map(p => p.name)], [[['Bo', 'Leeds', 1, 'champions'], ['Al', 'Leeds', 2, 'relegation']], ['Cy', 'Ed']], "a friends' all-time table");
  return "Tables: daily, all-time, tags, ties, streaks, places, game ranks, club averages and friends' tables fine";
}

// Requests that stall, fail or are refused, with made-up requests and short waits.
export async function checkPatience() {
  const never = () => new Promise(() => {}), no = code => Promise.reject(Object.assign(Error(code), { code }));
  let mended = 0, tries = 0;
  const make = () => { mended = tries = 0; return patient(async () => { mended++; }, 30, 30); };
  const then = (...answers) => () => answers[Math.min(tries++, answers.length - 1)]();
  const got = async p => { try { return await p; } catch (e) { return 'error: ' + e.code; } };
  const same = async (p, want, what) => { const g = JSON.stringify([await got(p), mended, tries]); if (g !== JSON.stringify(want)) throw Error(`connection: ${what} gives ${g}, expected ${JSON.stringify(want)}`); };
  await same(make().read(then(async () => 'ok')), ['ok', 0, 1], 'a quick answer');
  await same(make().read(then(never, async () => 'ok')), ['ok', 1, 2], 'a stalled request');
  await same(make().read(then(() => no('unavailable'), async () => 'ok')), ['ok', 1, 2], 'a dropped connection');
  await same(make().read(then(() => no('permission-denied'))), ['error: permission-denied', 0, 1], 'a refusal');
  await same(make().read(then(never)), ['error: slow', 1, 2], 'no connection at all');
  await same(make().write(new Promise(r => setTimeout(() => r('saved'), 45))), ['saved', 1, 0], 'a slow save');
  const c = make(); await same(Promise.all([c.read(then(never, never, async () => 1)), c.read(then(never, never, async () => 2))]).then(x => x.length), [2, 1, 4], 'two stalled requests');
  return 'Connection: stalls, drops, refusals and slow saves fine';
}
