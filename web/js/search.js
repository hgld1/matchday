// The type-a-name box shared by the games that ask for a player. Expects #guess, #opts and #ok on the page.
import { esc, fold } from './lib.js';

// Phones and tablets put a keyboard over the lower half of the screen, so they need more care than a mouse and keyboard.
export const touch = !!globalThis.matchMedia?.('(pointer: coarse)').matches; // the tests run without a browser
const view = globalThis.visualViewport, seen = () => view ? view.height : innerHeight;

export function search(ui, players, send) {
  const inp = ui.$('#guess'), ul = ui.$('#opts'), ok = ui.$('#ok');
  let list = [], cur = 0, sel = null, most = 6;
  const draw = () => {
    const t = fold(inp.value).trim();
    list = sel || t.length < 2 ? [] : players.filter(p => p.f.startsWith(t) || p.f.includes(' ' + t)).slice(0, most);
    ul.hidden = !list.length; inp.setAttribute('aria-expanded', !!list.length);
    ul.innerHTML = list.map((p, j) => `<li role="option" id="o${j}" aria-selected="${j === cur}">${esc(p.n)}</li>`).join('');
    if (list.length) inp.setAttribute('aria-activedescendant', 'o' + cur); else inp.removeAttribute('aria-activedescendant');
    ok.disabled = !sel;
  };
  // Once a name is picked, the keyboard goes away on a phone so the button to send it isn't hidden underneath.
  const pick = p => { if (!p) return; sel = p; inp.value = p.n; draw(); touch ? inp.blur() : inp.focus(); };
  inp.oninput = () => { cur = 0; sel = null; draw(); };
  inp.onkeydown = e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (list.length) { cur = (cur + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length; draw(); } }
    else if (e.key === 'Enter') { e.preventDefault(); sel ? send(sel) : pick(list[cur]); }
  };
  ul.onclick = e => { const li = e.target.closest('li'); if (li) pick(list[[...ul.children].indexOf(li)]); };
  ul.onmousedown = e => e.preventDefault(); // so tapping a name doesn't close the keyboard first and move the list
  ok.onclick = () => sel && send(sel);
  if (touch) keyboard(ui, inp, n => { if (n !== most) { most = n; draw(); } });
}

// While the phone's keyboard is up: the question (or just the box, if the question is long) moves to the top of what's
// still visible, and only as many names are offered as fit between the box and the keyboard.
function keyboard(ui, inp, limit) {
  const find = inp.closest('.find'), ask = ui.$('.ask');
  const settle = () => {
    if (!inp.isConnected) return view?.removeEventListener('resize', settle); // the screen has changed
    if (document.activeElement !== inp) return;
    const top = ask && ask.offsetHeight < seen() * .3 ? ask : find, off = view ? view.offsetTop : 0;
    scrollBy(0, top.getBoundingClientRect().top - off - 10);
    const room = seen() - (inp.getBoundingClientRect().bottom - (view ? view.offsetTop : 0)) - 16;
    limit(Math.max(2, Math.min(6, Math.floor(room / 48))));
  };
  inp.onfocus = () => {
    // Leaves room below, so there's always enough page to scroll. It stays until the next screen: taking it away when the
    // keyboard closes would slide the page just as someone reaches for the button.
    document.body.classList.add('typing');
    inp.select();
    view?.addEventListener('resize', settle);
    settle(); setTimeout(settle, 350);
  };
  inp.onblur = () => view?.removeEventListener('resize', settle);
}
