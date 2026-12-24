// Which players can be signed for the five-a-side, by position and grade. The grades come with the data: see tools/rate.pl.
import { apps } from './lib.js';

export const gradeOf = p => p.r ?? 0; // 0 Free agent to 5 Legendary
export const because = p => p.w; // why they have it, in a few words

// The bottom two grades keep to better-known names.
export function signings(players) {
  const pools = {};
  for (const p of players) if (apps(p) >= 30) ((pools[p.p[0]] ??= [[], [], [], [], [], []])[gradeOf(p)]).push(p);
  for (const l of Object.values(pools)) for (const g of [0, 1]) l[g].length = Math.min(l[g].length, 60);
  return pools;
}
