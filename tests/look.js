// Looks for text that's hard to read: too close in colour to whatever is behind it, or lying across a picture of a shirt.
// Run it in the browser console on any screen: (await import('/tests/look.js')).look(document)
const rgb = s => (s.match(/[\d.]+/g) || []).map(Number);
const lum = c => { const [r, g, b] = c.map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
export const contrast = (a, b) => { const x = lum(a.slice(0, 3)), y = lum(b.slice(0, 3)); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };

export function look(doc) {
  const win = doc.defaultView, found = [], walk = doc.createTreeWalker(doc.body, 4);
  const shown = e => { const shut = e.closest('details:not([open])'); if (shut && !e.closest('summary')) return false; for (; e && e !== doc.body; e = e.parentElement) { const s = win.getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity < .1) return false; } return true; };
  const shirts = [...doc.querySelectorAll('svg')].filter(s => shown(s) && !s.closest('.hero > svg')).map(s => [s, s.getBoundingClientRect()]);
  while (walk.nextNode()) {
    const t = walk.currentNode, e = t.parentElement, words = t.textContent.trim();
    if (!words || !shown(e) || ['SCRIPT', 'STYLE', 'OPTION'].includes(e.tagName)) continue;
    const range = doc.createRange(); range.selectNodeContents(t);
    const colour = rgb(win.getComputedStyle(e).color);
    // the nearest solid colour behind the text: every colour of a gradient counts
    let back = null;
    for (let p = e; p && !back; p = p.parentElement) { const s = win.getComputedStyle(p), c = rgb(s.backgroundColor); if (c.length && (c[3] ?? 1) > .9) back = [c]; else if (s.backgroundImage.includes('gradient')) back = s.backgroundImage.match(/rgba?\([^)]*\)/g).map(rgb); }
    back ??= [[7, 11, 34]];
    const worst = Math.min(...back.map(b => contrast(colour, b)));
    if (worst < 3 && !e.closest(':disabled,.hero')) found.push(`contrast ${worst.toFixed(1)}: "${words.slice(0, 40)}" in ${e.tagName}.${e.className} rgb(${colour}) on rgb(${back[0]})`);
    for (const r of range.getClientRects()) for (const [svg, b] of shirts) {
      const w = Math.min(r.right, b.right) - Math.max(r.left, b.left), h = Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top);
      if (w > 2 && h > 2 && !svg.contains(e)) found.push(`over a picture: "${words.slice(0, 40)}" in ${e.tagName}.${e.className} overlaps ${svg.parentElement.className || svg.parentElement.tagName} by ${Math.round(w)}×${Math.round(h)}`);
    }
    if (r_outside(e, win)) found.push(`cut off: "${words.slice(0, 40)}" in ${e.tagName}.${e.className}`);
  }
  if (doc.documentElement.scrollWidth > win.innerWidth) found.push(`the page is wider than the screen: ${doc.documentElement.scrollWidth} > ${win.innerWidth}`);
  return [...new Set(found)];
}
const r_outside = (e, win) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > win.innerWidth + 1 || r.left < -1) && !e.closest('.flashes,.confetti,.wipe'); };
