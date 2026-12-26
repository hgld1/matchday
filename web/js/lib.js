// Small helpers with no page or browser dependencies, so tests can use them too.
export const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
// Shown in the games where people name clubs and teammates from memory.
export const PL_ONLY = '<p class="only"><b>Premier League only.</b> Games since 1992 count. Cups, lower divisions, leagues abroad and international games don\'t.</p>';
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

/* Players. Each is {n name, c country, o other countries they've played full internationals for, p positions, k fame, A career PL apps, G career PL goals (missing if unsure), s spells,
   m clubs they may have played for in the Premier League, r grade 0 to 5 and w the reason for it (see tools/rate.pl)}.
   Each spell is [club, from, to (null = now), apps, goals, 1 if those are exactly the Premier League games, seasons].
   Seasons are [start year, apps, goals] when the season-by-season record is known, or just start years when it isn't. */
export const apps = p => sum(p.s.map(s => s[3] || 0));
export const main = p => p.s.reduce((a, b) => (b[3] || 0) > (a[3] || 0) ? b : a)[0];
// "Santa Cruz" for Roque Santa Cruz. Korean and Chinese names already start with the surname, so they stay whole, and so do short ones like João Pedro.
export const surname = p => p.n.length <= 10 || /Korea|China/.test(p.c) ? p.n : p.n.split(' ').slice(1).join(' ') || p.n;
export const clubs = p => [...new Set(p.s.map(s => s[0]))].join(', ');
// Is it certain they played for the club in the Premier League, or might some or all of those games have been in a lower division?
export const sureOf = (p, club) => p.s.some(s => s[0] === club && s[3] && (s[5] || Array.isArray(s[6]?.[0]) || (s[3] >= 20 && (s[6]?.length || 0) * 2 >= (s[2] ?? 2100) - s[1])));
export const maybeAt = (p, club) => !!p.m?.some(s => s[0] === club) && !appsFor(p, club);
export const appsFor = (p, club) => sum(p.s.filter(s => s[0] === club).map(s => s[3] || 0));

// Adds search text and sorts most famous first. Games pick from the top of this list.
export const prepare = raw => {
  const fame = p => p.k * Math.min(1, apps(p) / 80);
  return raw.map(p => ({ ...p, f: fold(p.n) })).sort((a, b) => fame(b) - fame(a));
};

// The newest data release that has started. Releases are dated ahead so a day's puzzle never changes midway.
export const releaseFor = (index, day) => index.filter(r => r.from <= day).at(-1) || index[0];
