// The privacy page. Keep it true: if the site starts or stops storing something, change this too.
import { available, choice, CONTACT } from './analytics.js';
import { esc } from './lib.js';

export const privacy = () => `<h2>What this site knows about you</h2>
  <p>PL Matchday: Ball Knowledge is a free fan project. It shows no adverts and never sells or shares your details for advertising.</p>
  <section class="stack"><h2>If you just play</h2><p>Your games and streak are saved in this browser. Clearing your browser's data deletes them.</p></section>
  <section class="stack"><h2>If you make an account</h2><p>We store your email address, nickname, favourite club, scores and any friends' tables you join, so your streak and leaderboard places work. While you're logged in, this browser remembers your nickname and club too. To load the tables quickly, it also keeps a copy of other players' recent nicknames, clubs and scores for up to a week. Google's Firebase holds them for us, and we never see your password. Other players see your nickname, club and scores, but never your email.</p>
    <p>To remove all of it, open Account and press Delete account. The copies in other players' browsers go the next time they open the site a week or more after they were made.</p></section>
  ${available ? `<section class="stack"><h2>If you let us count visits</h2><p>Google Analytics then sets cookies, which last up to 13 months. It tells us how many people visit, roughly where they are, what kind of device they use and which games they open and finish. We don't send it your name, email or invite codes. Google may process this outside your country, and deletes individual visit records after 14 months at most.</p>
    <p>${choice() === 'yes' ? 'You said yes, so your visits are counted.' : choice() === 'no' ? 'You said no, so your visits aren\'t counted.' : 'You haven\'t chosen yet, so your visits aren\'t counted.'} You can change your mind at any time.</p>
    <div class="acts"><button data-consent="${choice() === 'yes' ? 'no' : 'yes'}">${choice() === 'yes' ? 'Stop counting my visits' : 'Allow visit counting'}</button>${choice() ? '' : '<button data-consent="no">No thanks</button>'}</div></section>` : ''}
  <section class="stack"><h2>Always</h2><p>GitHub hosts this site, and the lettering and log-in come from Google. Like any website, they see your IP address when your browser loads those files.</p></section>
  <section class="stack"><h2>Your rights</h2><p>You can ask for a copy of what we hold about you, or for it to be corrected or deleted.${CONTACT ? ` Write to <a href="mailto:${esc(CONTACT)}">${esc(CONTACT)}</a>.` : ''} You can also complain to your country's data protection authority.</p></section>
  <p class="soft">Last updated 25 December 2026.</p>`;
