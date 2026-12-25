# PL Matchday: Ball Knowledge

A daily football quiz. It is a plain website with no server and nothing to install: every change to `main` is tested, then goes live by itself.

## Putting it live (once, about 15 minutes)

1. Create a free account at github.com. Your username becomes part of the link.
2. On github.com, open **Settings > Emails** and tick **Keep my email addresses private**, because this project will be public.
3. Install GitHub Desktop from desktop.github.com and sign in.
4. Choose **File > Add Local Repository**, click **Choose...**, and select this folder. In the Mac file window, Cmd+Shift+G lets you paste its path.
5. It will say the folder is not a Git repository. Click **create a repository**, leave the options as they are, and create it.
6. Click **Publish repository**. Name it `matchday`, untick **Keep this code private**, and publish.
7. On github.com, open the `matchday` project, then **Settings > Pages**. Under **Build and deployment**, set **Source** to **GitHub Actions**.
8. Open the **Actions** tab, click **Test and publish** on the left, then the **Run workflow** button on the right, then the green **Run workflow** button that appears. An earlier run with a red cross is expected: it started before step 7.
9. When the new run has a green tick, the game is at `https://<username>.github.io/matchday/`.

## Changing something

Edit, then commit and push in GitHub Desktop. If the tests fail, the live site stays as it was. To undo a change, right-click it in the History tab and choose **Revert**.

| To change | Edit |
|---|---|
| A game's rules or difficulty | its file in `web/js/games/` (raise `version` if old results no longer make sense) |
| Which games appear, and their order | `web/js/games/index.js` |
| Name, home page, sharing | `web/js/app.js` |
| Extra puzzles for a future membership (not used yet) | `web/js/practice.js` |
| Colours and layout | `web/css/style.css` |
| Trivia questions, and how fan numbers are estimated | `web/js/trivia.js` |
| The fact shown beside each trivia answer | `web/js/facts.js` |
| Worldie, Top bins, Tidy finish, Tap-in, Skied it | top of `web/js/games/hidden-gems.js` |
| How many of Banker's 120 combinations reach the target | `HITS` at the top of `web/js/games/banker.js` |
| How good each player is, from Free agent to Legendary, and the reason shown | `tools/rate.pl` (the grade lines are `@CUT`), then release the data again |
| Which players can be signed | `web/js/calibre.js` |
| Five-a-side signings, ratings and grade names (Free agent to Legendary) | `web/js/team.js` |
| The stadium, symbols and pixel shirts | `web/js/stadium.js`, `web/js/pixels.js` |
| League tags (Champions to Relegation zone) and how many get each | `ZONES` and `bands` in `web/js/league/standings.js` |
| Club shirts | `web/js/shirts.js` (the last line switches between pixel and smooth shirts) |

## Adding a game

Copy `web/js/games/_template.js`, fill it in, and list it in `web/js/games/index.js`. Draw its symbol in `web/js/pixels.js`. The home page, streaks, sharing and tests pick it up.

If log-in is on, also add the game to both lists in `firebase/firestore.rules` and publish the rules again. Otherwise the daily table will refuse new scores.

## Log-in and the daily table

Off until you connect a free Firebase project. Follow `docs/log-in.md`.

## Visitor numbers

Google Analytics, for people who allow it. `docs/analytics.md` says where to look and how to switch it off.

## Player data

**Refresh player data** runs every Tuesday. It rebuilds stats, trivia lists and page views from Wikipedia and Wikidata, checks them against records that can't change (Shearer's 260 goals, for example), and releases them two days ahead so no puzzle changes midway through a day. You can also start it from the Actions tab.

A club only counts if the player appeared for it in a season it spent in the Premier League:

1. The season-by-season table in the player's article settles most cases exactly, including short loans.
2. Without a table, the years in the fact box are used, and Wikidata's dates settle spells that touch a season's edge.
3. If neither settles it, the club is kept as a "maybe". Naming a maybe costs a player nothing: the game says so and asks for another answer.

Players come from Wikipedia's list of everyone who has played in the league, plus the current squads. If someone is missing, add their article title to `tools/extra_titles.txt`. If a club is wrong or missing, settle it in `tools/settled.tsv` with the source, and it stays settled through every refresh. `tools/raw/doubts.txt` lists records that disagree with each other, and `tools/release.sh` refuses data that gets known records wrong.

To check a screen for text that's hard to read or lying over a shirt, use `tests/look.js`.

Never add data or images from premierleague.com or a photo agency. See `docs/permissions.md`.

## Limits

- The site is static, so a curious player could find the answers in its files.
- Without an account, streaks live in one browser. With one, they follow the person to any device, starting from the first day they played while logged in. Only finished daily scores are shared, and only for people who log in.
- GitHub Pages does not allow sites that mainly exist to sell things.
