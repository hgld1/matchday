// Small helpers with no page or browser dependencies, so tests can use them too.
export const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
export const num = n => n.toLocaleString('en-GB');
export const sum = a => a.reduce((x, y) => x + y, 0);
export const ordinal = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
export const take = (r, a) => a[Math.floor(r() * a.length)];

// Repeatable random numbers: the same seed gives everyone the same puzzle.
export const rng = seed => {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = h + 0x6D2B79F5 | 0;
    let t = Math.imul(h ^ h >>> 15, 1 | h);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
};

const pad = x => String(x).padStart(2, '0');
export const dayKey = d => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(pad).join('-');

// Plain letters for matching typed names: "Özil" -> "ozil".
export const fold = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/ø/g, 'o').replace(/ł/g, 'l').replace(/đ|ð/g, 'd').replace(/ı/g, 'i').replace(/æ/g, 'ae').replace(/ß/g, 'ss').replace(/['’.-]/g, ' ');

/* Players. Each is {n name, c country, p positions, k fame, A career PL apps, G career PL goals (missing if unsure), s spells}.
   Each spell is [club, from, to (null = now), apps, goals, 1 if every game was in the Premier League]. */
export const apps = p => sum(p.s.map(s => s[3] || 0));
export const main = p => p.s.reduce((a, b) => (b[3] || 0) > (a[3] || 0) ? b : a)[0];
export const clubs = p => [...new Set(p.s.map(s => s[0]))].join(', ');
export const appsFor = (p, club) => sum(p.s.filter(s => s[0] === club).map(s => s[3] || 0));

// Adds search text and sorts most famous first. Games pick from the top of this list.
export const prepare = raw => {
  const fame = p => p.k * Math.min(1, apps(p) / 80);
  return raw.map(p => ({ ...p, f: fold(p.n) })).sort((a, b) => fame(b) - fame(a));
};

// The newest data release that has started. Releases are dated ahead so a day's puzzle never changes midway.
export const releaseFor = (index, day) => index.filter(r => r.from <= day).at(-1) || index[0];
