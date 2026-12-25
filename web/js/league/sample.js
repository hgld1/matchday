// A stand-in for Firebase with made-up players, to try log-in and the table on this computer:
// open http://localhost:8123/?sample. Nothing is sent anywhere, and the live site never loads it.
// Add &slow=3000 to make every request take 3 seconds, or &fail=tables to make the first request of that name fail.
import { rng, take, sum } from "../lib.js";
import { merge } from "./standings.js";

const clubs = ['Arsenal', 'Arsenal', 'Liverpool', 'Liverpool', 'Man United', 'Man United', 'Man United', 'Chelsea', 'Tottenham', 'Newcastle', 'Everton'];

export async function connect() {
  const mem = JSON.parse(sessionStorage.getItem('sample') || '{"user":null,"profile":null,"scores":{}}');
  // Friends' tables. Code SUNDAY23 can be joined, and PACKED23 is full.
  const made = (name, n) => { const ids = Array.from({ length: n }, (_, i) => 's' + i * 3); return { name, uids: ids, people: Object.fromEntries(ids.map((id, i) => [id, { name: 'Sample player ' + (i * 3 + 1), club: ['Arsenal', 'Leeds', 'Neutral'][i % 3] }])) }; };
  mem.tables ??= { SUNDAY23: made('Sunday League', 9), PACKED23: made('Full house', 50) };
  const tables = async () => Object.entries(mem.tables).filter(([, t]) => t.uids.includes('me')).map(([code, t]) => ({ ...t, code }));
  const keep = () => sessionStorage.setItem('sample', JSON.stringify(mem));
  let tell = () => {};
  const enter = async () => { mem.user = 'me'; keep(); tell('me'); };
  const leave = async () => { mem.user = null; keep(); tell(null); };
  const api = {
    onUser(fn) { tell = fn; setTimeout(() => fn(mem.user)); },
    google: enter, signUp: enter,
    async logIn(email, password) { if (password.length < 6) throw { code: 'auth/invalid-credential' }; return enter(); },
    reset: async () => {}, logOut: leave,
    getProfile: async () => mem.profile,
    setProfile: async p => { mem.profile = p; keep(); },
    async submit(day, fresh) { const next = merge(mem.scores[day], fresh); if (next) { mem.scores[day] = { ...next, day, uid: "me" }; keep(); } return mem.scores[day]; },
    async totals() {
      const r = rng('sample totals');
      const all = Array.from({ length: 43 }, (_, i) => { const days = 31 + Math.floor(r() * 30); return { uid: 's' + i, name: 'Sample player ' + (i + 1), club: clubs[i % clubs.length], days, total: Math.round(days * (180 + r() * 240)) }; });
      return mem.total ? [...all, { ...mem.total, uid: 'me' }] : all;
    },
    async between(from, to) {
      const all = [];
      for (let d = from; d <= to; d = new Date(Date.parse(d) + 864e5).toISOString().slice(0, 10)) all.push(...(await this.table(d)).filter(s => s.uid === 'me' || (s.uid.slice(1) * 7 + +d.slice(-2)) % 4)); // everyone misses a day now and then
      return all;
    },
    async setTotal(t) { mem.total = t; keep(); },
    history: async () => Object.values(mem.scores),
    async table(day) {
      const r = rng('sample' + day);
      const all = Array.from({ length: 23 }, (_, i) => {
        const all = { banker: 60 + Math.floor(r() * 41), "hat-trick": 20 + Math.floor(r() * 81), "higher-lower": 18 + Math.floor(r() * 60), "six-degrees": take(r, [0, 55, 70, 85, 90, 100]), "hidden-gems": 20 + Math.floor(r() * 75) };
        const order = Object.keys(all).slice(0, i % 4 ? 5 : 1 + i % 5), games = Object.fromEntries(order.map(id => [id, all[id]])); // some are still playing
        return { uid: 's' + i, day, name: 'Sample player ' + (i + 1), club: clubs[i % clubs.length], games, order, total: sum(Object.values(games)) };
      });
      return mem.scores[day] ? [...all, mem.scores[day]] : all;
    },
    tables,
    getTable: async code => mem.tables[code] ? { ...mem.tables[code], code } : null,
    async createTable(code, name, p) { mem.tables[code] = { name, uids: ['me'], people: { me: p } }; keep(); },
    async joinTable(code, p) { mem.tables[code].uids.push('me'); mem.tables[code].people.me = p; keep(); },
    async leaveTable(code) { const t = mem.tables[code]; t.uids = t.uids.filter(id => id !== 'me'); delete t.people.me; if (!t.uids.length) delete mem.tables[code]; keep(); },
    async renameIn(p) { for (const t of await tables()) mem.tables[t.code].people.me = p; keep(); },
    async remove() { for (const t of await tables()) await this.leaveTable(t.code); mem.profile = null; mem.total = null; mem.scores = {}; await leave(); },
  };
  const ask = new URLSearchParams(location.search), slow = +ask.get('slow') || 0; let fail = ask.get('fail');
  for (const [name, job] of Object.entries(api)) if (name !== 'onUser') api[name] = async (...a) => {
    if (slow) await new Promise(r => setTimeout(r, slow));
    if (fail === name) { fail = null; throw Error(`${name} failed, as asked`); }
    return job.apply(api, a);
  };
  return api;
}
