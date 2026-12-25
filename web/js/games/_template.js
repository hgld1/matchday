import { coin } from '../pixels.js';

/* Starting point for a new game. Copy this file, fill it in, then list it in index.js.
   Changing the rules of a live game? Raise `version`, so results saved under the old rules are left alone. */
export default {
  id: 'my-game',                 // used in the web address: #my-game
  version: 1,
  name: 'My game',
  blurb: 'One line for the home page.',
  art: coin,                     // its symbol on the home page: draw one in ../pixels.js

  // Builds the day's puzzle. Use rng(day + 'my-game') for every random choice, so everyone gets the same one.
  // Extra puzzles (practice.js) pass a day from years ago, so don't rely on it being today.
  make(day, players) { return {}; },

  // Throws if a puzzle is broken. The tests run this on a year of puzzles before every update goes live.
  check(puzzle, players) {},

  start: () => ({}),             // a new player's saved state. Set state.end = 1 when the game is over.
  result: state => '3 of 5',     // shown on the home page
  share: state => '3/5',         // used by Copy result
  points: state => 60,           // 0 to 100, for the daily table

  // Draws the game. Change `state`, then call ui.save() and ui.redraw().
  play({ puzzle, state, players, ui }) {
    ui.screen([['Points', 0]], `<p>Hello</p>${state.end ? ui.ending() : ''}`);
  },
};
