import { pixels } from "./pixels.js";

// Shirts drawn in club colours: [base, second colour, pattern]. A club missing from this list gets a plain white shirt.
const R='#d71920',W='#ffffff',K='#16181c',B='#1450b8',C='#6d1236',S='#8cc4ec',N='#13244f',A='#f7a81b';
export const kit={'Arsenal':[R,W,'sleeve'],'Aston Villa':[C,S,'sleeve'],'Barnsley':[R,W],'Birmingham':[B,W],'Blackburn':[B,W,'half'],'Blackpool':['#f36a10',W],'Bolton':[W,N],'Bournemouth':[R,K,'stripe'],'Bradford':[C,A,'stripe'],'Brentford':[R,W,'stripe'],'Brighton':[B,W,'stripe'],'Burnley':[C,S,'sleeve'],'Cardiff':[B,W],'Charlton':[R,W],'Chelsea':['#0b3fb0',W],'Coventry':['#7cc3ea',W],'Crystal Palace':['#1b458f','#d3202a','stripe'],'Derby':[W,K],'Everton':['#0f3fa6',W],'Fulham':[W,K],'Huddersfield':['#2d7fd0',W,'stripe'],'Hull':[A,K,'stripe'],'Ipswich':[B,W,'sleeve'],'Leeds':[W,B],'Leicester':['#1348b0',W],'Liverpool':['#c8102e',W],'Luton':['#f36a10',N],'Man City':['#74b9e7',W],'Man United':['#da1a20',K],'Middlesbrough':[R,W,'band'],'Newcastle':[K,W,'stripe'],'Norwich':['#ffe600','#0a8a43'],"Nott'm Forest":['#d8101e',W],'Oldham':[B,W],'Portsmouth':[B,W],'QPR':[B,W,'hoop'],'Reading':[B,W,'hoop'],'Sheff United':[R,W,'stripe'],'Sheff Wed':[B,W,'stripe'],'Southampton':[R,W,'stripe'],'Stoke':[R,W,'stripe'],'Sunderland':[R,W,'stripe'],'Swansea':[W,K],'Swindon':[R,W],'Tottenham':[W,N],'Watford':['#ffd500',K],'West Brom':[N,W,'stripe'],'West Ham':[C,S,'sleeve'],'Wigan':[B,W,'stripe'],'Wimbledon':[N,'#ffd500'],'Wolves':['#fbaf17',K]};

// The left half of the shirt, mirrored to make the whole: k outline, a body, s sleeve, c collar.
const HALF = [".....kkk..", "...kkaackk", "..kssaaccc", ".ksssaaaac", "kssssaaaaa", "kssssaaaaa", "kssssaaaaa", ".kssskaaaa", ".ksskkaaaa", "..kk.kaaaa",
  ".....kaaaa", ".....kaaaa", ".....kaaaa", ".....kaaaa", ".....kaaaa", ".....kaaaa", ".....kaaaa", ".....kaaaa", ".....kkkkk"];
// Which cells take the second colour, by pattern.
const SECOND = {
  stripe: (x, y, t) => t === "a" && [7, 8, 11, 12].includes(x),
  hoop: (x, y) => y > 3 && y % 4 < 2,
  half: x => x > 9,
  band: (x, y, t) => t === "a" && y > 7 && y < 11,
  sleeve: (x, y, t) => t === "s",
};
const dark = c => "#" + [1, 3, 5].map(i => Math.round(parseInt(c.slice(i, i + 2), 16) * .78).toString(16).padStart(2, "0")).join("");
const drawn = {};
const pixelShirt = club => drawn[club] ??= (() => {
  const [a, b, p] = kit[club] || [W, K];
  const rows = HALF.map(h => h + [...h].reverse().join("")).map((row, y) => [...row].map((t, x) => {
    if (t === "." || t === "k") return t;
    const second = t === "c" || SECOND[p]?.(x, y, t), shade = x === 13 || x === 18 || (x === 17 && y > 6);
    return second ? (shade ? "B" : "b") : shade ? "A" : "a";
  }).join(""));
  return pixels(rows, { k: "#0a1024", a, b, A: dark(a), B: dark(b) });
})();

let uid=0;
const smoothShirt=c=>{const [a,b,p]=kit[c]||[W,K],i='s'+uid++,body='M32 10 L6 24 L14 46 L26 41 L26 96 L74 96 L74 41 L86 46 L94 24 L68 10 Q50 24 32 10Z';
 const pat={stripe:[34,50,66].map(x=>`<rect x="${x-4}" width="8" height="100" fill="${b}"/>`).join(''),hoop:[26,46,66,86].map(y=>`<rect y="${y}" width="100" height="10" fill="${b}"/>`).join(''),half:`<rect x="50" width="50" height="100" fill="${b}"/>`,band:`<rect x="26" y="42" width="48" height="14" fill="${b}"/>`,sleeve:`<path d="M0 0H30L26 41V60H0ZM100 0H70L74 41V60H100Z" fill="${b}"/>`}[p]||'';
 return `<svg viewBox="0 0 100 104" aria-hidden="true"><clipPath id="${i}"><path d="${body}"/></clipPath><g clip-path="url(#${i})"><rect width="100" height="104" fill="${a}"/>${pat}<path d="M60 0H100V104H64Q70 60 60 0Z" fill="#000" opacity=".13"/><path d="M32 10Q50 30 68 10" fill="none" stroke="${b}" stroke-width="5"/></g><path d="${body}" fill="none" stroke="#0b2414" stroke-width="2.5" stroke-linejoin="round"/></svg>`};

// The look used everywhere. Swap in smoothShirt for the original drawing.
export const shirt = pixelShirt;
