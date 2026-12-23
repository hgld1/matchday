// The day's five-a-side team. Each finished game signs one player, goalkeeper first, and a better score signs a better player.
// The score sets the grade, and the player is one whose own Premier League career earned that grade (see calibre.js).
// The same score in the same slot on the same day signs the same player for everyone, so teams can be compared fairly.
import { rng, sum } from './lib.js';

export const SLOTS = [['GK', 'Goalkeeper'], ['DF', 'Defender'], ['MF', 'Midfielder'], ['FW', 'Forward'], ['FW', 'Forward']];

export const rating = points => 50 + Math.round(points * .49); // 50 to 99

// What a rating is called, for one signing or a whole team. Lowest rating that earns it, name, colour of its badge.
const GRADES = [[95, 'Legendary', 'g5'], [88, 'Icon', 'g4'], [79, 'World class', 'g3'], [70, 'Solid', 'g2'], [60, 'Squad player', 'g1'], [0, 'Free agent', 'g0']];
export const grade = r => { const i = GRADES.findIndex(([min]) => r >= min), [, name, css] = GRADES[i]; return { name, css, level: GRADES.length - 1 - i }; };
export const teamGrade = r => grade(r).name.replace('Squad player', 'Squad players').replace('Free agent', 'Free agents');

// pools: from signings() in calibre.js. points: 0 to 100 for each finished game, in the order they were finished.
export function pickTeam(day, pools, points) {
  const team = [];
  points.slice(0, SLOTS.length).forEach((raw, i) => {
    const score = Math.round(raw), pool = pools[SLOTS[i][0]][grade(rating(score)).level];
    let at = Math.floor(rng(`${day}team${i}:${score}`)() * pool.length);
    while (team.some(t => t.p === pool[at])) at = (at + 1) % pool.length;
    team.push({ p: pool[at], rating: rating(score) });
  });
  return team;
}
export const teamRating = team => team.length ? Math.round(sum(team.map(t => t.rating)) / team.length) : 0;
