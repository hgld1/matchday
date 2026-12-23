// The pixel-art stadium behind the title.
import { rng, take } from './lib.js';
import { pixels } from './pixels.js';

const W = 160, H = 72, CROWD = 14, BOARDS = 34, GRASS = 38;
const colours = { a: '#070b22', b: '#0c1438', c: '#131f55', s: '#9fb6ff', L: '#ffffff', l: '#2a3566', p: '#1b2550', m: '#0e1740',
  1: '#2c56b8', 2: '#4a7de0', 3: '#e8ecff', 4: '#e4263a', 5: '#ffd21f', 6: '#1c3a86', R: '#e4263a', W: '#f4f6ff', B: '#2f6bff', g: '#1c8a48', G: '#23a057', w: '#dff5e6' };

export function stadium() {
  const r = rng('crowd'), people = Array.from({ length: 80 * 10 }, () => take(r, ['1', '1', '2', '6', '6', '6', 'm', 'm', '3', '4', '5'])), stars = new Set(Array.from({ length: 26 }, () => Math.floor(r() * W) + ':' + Math.floor(r() * 12)));
  const at = (x, y) => {
    const lamp = [18, 142].some(c => Math.abs(x - c) < 9 && y > 1 && y < 9);
    if (lamp) return x % 3 && y % 3 ? 'L' : 'l';
    if ([18, 142].some(c => Math.abs(x - c) < 2) && y < CROWD) return 'l';
    if (y < CROWD) return stars.has(x + ':' + y) ? 's' : y < 5 ? 'a' : y < 10 ? 'b' : 'c';
    if (y < BOARDS) return y === CROWD ? 'p' : people[Math.floor((y - CROWD) / 2) * 80 + Math.floor((x + (Math.floor(y / 2) % 2)) / 2) % 80];
    if (y < GRASS) return 'RWB'[Math.floor(x / 20) % 3];
    const dx = (x - 80) / 26, dy = (y - 54) / 8, ring = dx * dx + dy * dy;
    if (y === 54 || y === GRASS + 1 || (ring > .88 && ring < 1.08) || (Math.abs(x - 80) < 2 && Math.abs(y - 54) < 2)) return 'w';
    return Math.floor((x + (y - GRASS) * (x < 80 ? -.35 : .35)) / 14) % 2 ? 'g' : 'G';
  };
  const flash = Array.from({ length: 16 }, () => `<i style="left:${Math.floor(r() * 98)}%;top:${20 + Math.floor(r() * 26)}%;animation-delay:${(r() * 5).toFixed(1)}s"></i>`).join('');
  return pixels(Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => at(x, y)).join('')), colours).replace('<svg', '<svg preserveAspectRatio="xMidYMid slice"') + `<div class="flashes" aria-hidden="true">${flash}</div>`;
}
