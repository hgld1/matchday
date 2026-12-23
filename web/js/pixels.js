// Pixel art: rows of letters, each letter a colour. Used for the shirts and the game symbols.
export const pixels = (rows, colours) => {
  let out = '';
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length;) {
      let n = 1;
      while (row[x + n] === row[x]) n++;
      if (colours[row[x]]) out += `<rect x="${x}" y="${y}" width="${n}" height="1" fill="${colours[row[x]]}"/>`;
      x += n;
    }
  });
  return `<svg viewBox="0 0 ${rows[0].length} ${rows.length}" shape-rendering="crispEdges" aria-hidden="true">${out}</svg>`;
};

const colours = { k: '#0a1024', w: '#ffffff', y: '#ffd21f', h: '#fff3ae', o: '#e08a00', n: '#343a58', l: '#7c86b0', r: '#ff4350', d: '#b3101c', g: '#2fdc7c', e: '#0f8f49', b: '#8fb6ff', c: '#4a7de0' };
const icon = rows => pixels(rows, colours);

// Banker: a pound coin.
export const coin = icon([
  '.....kkkkkk.....',
  '...kkyyyyyykk...',
  '..kyhhyyyyyyok..',
  '.kyhyyykkkyyyok.',
  '.kyhyykkykkyyok.',
  'kyhyyykkyyyyyyok',
  'kyhyyykkyyyyyyok',
  'kyyykkkkkkyyyyok',
  'kyyyyykkyyyyyyok',
  'kyyyyykkyyyyyyok',
  'kyyyyykkyyyyyyok',
  '.kyyykkkkkkkyok.',
  '.kyyyyyyyyyyyok.',
  '..kyyyyyyyyook..',
  '...kkooooookk...',
  '.....kkkkkk.....']);

// Hat-trick: a top hat with a 3 on it.
export const hat = icon([
  '...kkkkkkkkkk...',
  '...knnnnnnnnk...',
  '...klnwwwwnnk...',
  '...klnnnnwnnk...',
  '...klnnwwwnnk...',
  '...klnnnnwnnk...',
  '...klnwwwwnnk...',
  '...knnnnnnnnk...',
  '...krrrrrrrrk...',
  '...kddddddddk...',
  'kkkknnnnnnnnkkkk',
  'klnnnnnnnnnnnnnk',
  '.knnnnnnnnnnnnk.',
  '..kkkkkkkkkkkk..']);

// Higher or lower: one arrow each way.
export const arrows = icon([
  '...kk...........',
  '..kggk..........',
  '.kggggk.........',
  'kggggggk........',
  'kkkggkkk..kkkk..',
  '..kggk....krrk..',
  '..kggk....krrk..',
  '..kggk....krrk..',
  '..kggk....krrk..',
  '..keek....krrk..',
  '..kkkk..kkkrrkkk',
  '........krrrrrrk',
  '.........krrrrk.',
  '..........krrk..',
  '...........kk...']);

// Six degrees: players joined up in a chain.
export const chain = icon([
  '......kkkk......',
  '.....kwwwwk.....',
  '.....kwwbbk.....',
  '.....kwbbbk.....',
  '....kykkkkyk....',
  '...kyyk..kyyk...',
  '...kyk....kyk...',
  '..kyyk....kyyk..',
  '.kkkk......kkkk.',
  'kggggk....krrrrk',
  'kggeek....krrddk',
  'kgeeek....krdddk',
  '.kkkk......kkkk.']);

// Hidden gems: a cut diamond.
export const gem = icon([
  '................',
  '...kkkkkkkkkk...',
  '..kwwbbbbbbbbk..',
  '.kwwbbwwbbbbcck.',
  'kwwbbwwbbbbbccck',
  'kkkkkkkkkkkkkkkk',
  'kwbbkwwbbbbkccck',
  '.kwbbkwbbbkccck.',
  '..kwbkwbbbkcck..',
  '...kwbkwbkcck...',
  '....kwkwbkck....',
  '.....kwkkck.....',
  '......kwck......',
  '.......kk.......']);

// Hidden gems: where a shot ended up. spot is one of the keys below.
const SPOTS = { skied: [44, -2], tapin: [30, 26], tidy: [15, 19], topbins: [47, 10], worldie: [11, 10] };
const box = (x, y, w, h, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`;
const net = [13, 18, 23, 28, 33, 38, 43, 48].map(x => box(x, 9, 1, 21, '#4a5ba8')).join('') + [13, 18, 23, 28].map(y => box(10, y, 44, 1, '#4a5ba8')).join('');
export const goal = spot => {
  const [x, y] = SPOTS[spot], burst = spot === 'worldie' ? [[-5, 1], [7, 1], [1, 7], [-4, -4], [6, 6], [-4, 6]].map(([a, b]) => box(x + a, y + b, 2, 2, colours.y)).join('') : '';
  return `<svg class="goal" viewBox="0 -4 64 44" shape-rendering="crispEdges" aria-hidden="true">${box(0, 30, 64, 10, '#1c8a48')}${box(0, 30, 64, 1, '#dff5e6')}${net}${box(8, 6, 48, 3, '#fff')}${box(8, 6, 3, 25, '#fff')}${box(53, 6, 3, 25, '#fff')}<g class="burst">${burst}</g><g class="ball" style="--x:${30 - x}px;--y:${35 - y}px">${box(x + 1, y, 2, 4, '#fff')}${box(x, y + 1, 4, 2, '#fff')}${box(x + 1, y + 1, 1, 1, colours.k)}${box(x + 2, y + 2, 1, 1, colours.k)}</g></svg>`;
};

// Hat-trick: one shot per clue. A clue that matches goes in, and the others miss.
export const shots = marks => {
  const IN = [[15, 11], [30, 14], [45, 11]], OUT = [[1, 20], [30, -2], [59, 20]];
  const ball = (m, k) => { const [x, y] = (m ? IN : OUT)[k]; return `<g class="ball${m ? '' : ' miss'}" style="--x:${30 - x}px;--y:${35 - y}px;--k:${k}">${box(x + 1, y, 2, 4, '#fff')}${box(x, y + 1, 4, 2, '#fff')}${box(x + 1, y + 1, 1, 1, colours.k)}${box(x + 2, y + 2, 1, 1, colours.k)}</g>`; };
  return `<svg class="goal" viewBox="0 -4 64 44" shape-rendering="crispEdges" aria-hidden="true">${box(0, 30, 64, 10, '#1c8a48')}${box(0, 30, 64, 1, '#dff5e6')}${net}${box(8, 6, 48, 3, '#fff')}${box(8, 6, 3, 25, '#fff')}${box(53, 6, 3, 25, '#fff')}${marks.map(ball).join('')}</svg>`;
};

// Higher or lower: the referee's red card that ends a run.
export const redCard = icon(['kkkkkkkkkk', 'krrrrrrrrk', 'krhrrrrrrk', 'krhrrrrrrk', 'krrrrrrrrk', 'krrrrrrrrk', 'krrrrrrrrk', 'krrrrrrrdk', 'krrrrrrrdk', 'krrrrrrrdk', 'krrrrrrddk', 'krrrddddk.', 'kkkkkkkkk.'].map(r => r.padEnd(10, '.')));
// Higher or lower: one arrow for a right call. Turned over for lower.
export const upArrow = icon(['....kk....', '...kggk...', '..kggggk..', '.kggggggk.', 'kggggggggk', 'kkkkggkkkk', '...kggk...', '...kggk...', '...keek...', '...kkkk...']);

// The home page's information tile: a clock.
export const clock = icon([
  '.....kkkkkk.....',
  '...kkwwwwwwkk...',
  '..kwwwwkkwwwwk..',
  '.kwwwwwwwwwwwwk.',
  '.kwwwwwrrwwwwwk.',
  'kwwwwwwrrwwwwwwk',
  'kwwwwwwrrwwwwwwk',
  'kwkwwwwrrrrrwwkk',
  'kwkwwwwrrrrrwwkk',
  'kwwwwwwwwwwwwwwk',
  'kwwwwwwwwwwwwwwk',
  '.kwwwwwwwwwwwwk.',
  '.kwwwwwwwwwwwwk.',
  '..kwwwwkkwwwbk..',
  '...kkwwwwbbkk...',
  '.....kkkkkk.....']);

// An empty shirt for a player not signed yet.
export const blank = pixels(['.....kkkkkkkkkk.....', '...kk..........kk...', '..k..............k..', '.k................k.', 'k..................k', 'k..................k', 'k..................k', '.k...k........k...k.', '.k..kk........kk..k.', '..kk.k........k.kk..',
  ...Array(8).fill('.....k........k.....'), '.....kkkkkkkkkk.....'], { k: '#9fd3b0' });
