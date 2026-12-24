// Visitor counts, using Google Analytics. Nothing is loaded from it and no cookie is set until someone presses Allow.
// Set ID to '' to switch it all off, banner included. docs/analytics.md says where to find the numbers.
const ID = 'G-4XESRGPYQ9';
// Who to write to about privacy. The privacy page shows this. OVH forwards it to the owner's own inbox.
export const CONTACT = 'hello@ball-knowledge.pl';

const KEY = 'topbins:analytics', local = ['localhost', '127.0.0.1'].includes(location.hostname);
// On this computer it stays off. Add ?analytics to the address to try the banner: events are listed in window.dataLayer and go nowhere.
export const available = !!ID && (!local || new URLSearchParams(location.search).has('analytics'));
let on = false, page = null;
export const choice = () => { try { return localStorage.getItem(KEY); } catch { return null; } };

function gtag() { window.dataLayer.push(arguments); }
function start() {
  if (on || !available || !page) return;
  on = true; window.dataLayer ??= [];
  gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'granted' });
  // Google's script counts the first page by itself, whatever it's told, so give it the clean address and name before it starts.
  gtag('set', page);
  gtag('js', new Date());
  // cookies last 13 months at most, and nothing is shared for adverts
  gtag('config', ID, { allow_google_signals: false, allow_ad_personalization_signals: false, cookie_expires: 34128000 });
  if (!local) { const s = document.createElement('script'); s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + ID; document.head.append(s); }
}
export const track = (name, more = {}) => { if (on) gtag('event', name, { ...page, ...more }); };
// Counts a screen as a page. Only its name is sent: what follows it in the address can be a friends' table's invite code.
export function screen(name, title) {
  banner(name === 'home');
  if (page?.page_title === title) return; // redrawn, not a new visit
  page = { page_location: `${location.origin}/${name === 'home' ? '' : name}`, page_title: title };
  if (on) { gtag('set', page); gtag('event', 'page_view', page); }
  else if (choice() === 'yes') start();
}

export function choose(yes) {
  try { localStorage.setItem(KEY, yes ? 'yes' : 'no'); } catch {}
  banner(false);
  window['ga-disable-' + ID] = !yes;
  if (yes) return start();
  // remove the cookies Google Analytics set, whichever version of the address they were saved under
  for (const name of document.cookie.split('; ').map(c => c.split('=')[0]).filter(n => /^_ga/.test(n)))
    for (const at of ['', `;domain=${location.hostname}`, `;domain=.${location.hostname}`]) document.cookie = `${name}=;path=/;max-age=0${at}`;
  if (on) location.reload(); // the only sure way to stop a script that's already running
}

// The question sits at the bottom of the home page until it's answered. It never covers a game.
function banner(show) {
  document.querySelector('.consent')?.remove(); document.body.style.paddingBottom = '';
  if (!show || !available || choice()) return;
  const box = document.createElement('section');
  box.className = 'consent'; box.setAttribute('aria-label', 'Cookies');
  box.innerHTML = `<p><b>Can we count your visit?</b> Google Analytics cookies would show us how many people play. The games work the same either way. <a href="#privacy">Privacy</a></p><div class="acts"><button data-consent="no">No thanks</button><button data-consent="yes">Allow</button></div>`;
  document.body.append(box); document.body.style.paddingBottom = box.offsetHeight + 'px';
}
document.addEventListener('click', e => { const b = e.target.closest('[data-consent]'); if (b) { choose(b.dataset.consent === 'yes'); dispatchEvent(new Event('consent')); } });
