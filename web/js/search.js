// The type-a-name box shared by the games that ask for a player. Expects #guess, #opts and #ok on the page.
import { esc, fold } from './lib.js';

export function search(ui, players, send) {
  const inp = ui.$('#guess'), ul = ui.$('#opts'), ok = ui.$('#ok');
  let list = [], cur = 0, sel = null;
  const draw = () => {
    const t = fold(inp.value).trim();
    list = sel || t.length < 2 ? [] : players.filter(p => p.f.startsWith(t) || p.f.includes(' ' + t)).slice(0, 6);
    ul.hidden = !list.length; inp.setAttribute('aria-expanded', !!list.length);
    ul.innerHTML = list.map((p, j) => `<li role="option" id="o${j}" aria-selected="${j === cur}">${esc(p.n)}</li>`).join('');
    if (list.length) inp.setAttribute('aria-activedescendant', 'o' + cur); else inp.removeAttribute('aria-activedescendant');
    ok.disabled = !sel;
  };
  const pick = p => { if (!p) return; sel = p; inp.value = p.n; draw(); inp.focus(); };
  inp.oninput = () => { cur = 0; sel = null; draw(); };
  inp.onkeydown = e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (list.length) { cur = (cur + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length; draw(); } }
    else if (e.key === 'Enter') { e.preventDefault(); sel ? send(sel) : pick(list[cur]); }
  };
  ul.onclick = e => { const li = e.target.closest('li'); if (li) pick(list[[...ul.children].indexOf(li)]); };
  ok.onclick = () => sel && send(sel);
}
