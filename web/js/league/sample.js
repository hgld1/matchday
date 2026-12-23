// A stand-in for Firebase with made-up players, to try log-in and the table on this computer:
// open http://localhost:8123/?sample. Nothing is sent anywhere, and the live site never loads it.
import { rng, take, sum } from "../lib.js";
import { merge } from "./standings.js";

export async function connect() {
  const mem = JSON.parse(sessionStorage.getItem('sample') || '{"user":null,"profile":null,"scores":{}}');
  const keep = () => sessionStorage.setItem('sample', JSON.stringify(mem));
  let tell = () => {};
  const enter = async () => { mem.user = 'me'; keep(); tell('me'); };
  const leave = async () => { mem.user = null; keep(); tell(null); };
  return {
    onUser(fn) { tell = fn; setTimeout(() => fn(mem.user)); },
    google: enter, signUp: enter,
    async logIn(email, password) { if (password.length < 6) throw { code: 'auth/invalid-credential' }; return enter(); },
    reset: async () => {}, logOut: leave,
    getProfile: async () => mem.profile,
    setProfile: async p => { mem.profile = p; keep(); },
    async submit(day, fresh) { const next = merge(mem.scores[day], fresh); if (next) { mem.scores[day] = { ...next, day, uid: "me" }; keep(); } },
    history: async () => Object.values(mem.scores),
    async table(day) {
      const r = rng('sample' + day), clubs = ['Arsenal', 'Arsenal', 'Liverpool', 'Liverpool', 'Man United', 'Man United', 'Man United', 'Chelsea', 'Tottenham', 'Newcastle', 'Everton'];
      const all = Array.from({ length: 23 }, (_, i) => {
        const all = { banker: 60 + Math.floor(r() * 41), "hat-trick": 20 + Math.floor(r() * 81), "higher-lower": 18 + Math.floor(r() * 60), "six-degrees": take(r, [0, 55, 70, 85, 90, 100]), "hidden-gems": 20 + Math.floor(r() * 75) };
        const order = Object.keys(all).slice(0, i % 4 ? 5 : 1 + i % 5), games = Object.fromEntries(order.map(id => [id, all[id]])); // some are still playing
        return { uid: 's' + i, day, name: 'Sample player ' + (i + 1), club: take(r, clubs), games, order, total: sum(Object.values(games)) };
      });
      return mem.scores[day] ? [...all, mem.scores[day]] : all;
    },
    async remove() { mem.profile = null; mem.scores = {}; await leave(); },
  };
}
