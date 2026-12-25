# Turning on log-in and the daily table

The site works without this. Do it after the site is live (see README.md). It takes about 15 minutes and needs a Google account. Firebase's free plan covers 50,000 reads and 20,000 writes a day. Each visit to the home page or table uses one read per person who has played that day, so 100 daily players opening it four times each would use about 40,000.

Button names in Firebase change now and then, so look for the nearest match.

1. **Create the project.** Go to console.firebase.google.com, create a project called `matchday`, and turn off Google Analytics if asked. Stay on the free Spark plan.
2. **Register the site.** On the project overview page, click the **Web** icon (`</>`), enter the nickname `matchday`, leave Firebase Hosting unticked, and click **Register app**. Firebase shows a block starting `const firebaseConfig = {`. Keep that page open.
3. **Choose the log-in methods.** Open **Authentication**, click **Get started**, then the **Sign-in method** tab. Enable **Google**, then **Email/Password**.
4. **Allow your address.** In **Authentication > Settings > Authorized domains**, add `<username>.github.io`, without `https://` or `/matchday`. If the site has its own address, add that too.
5. **Create the database.** Open **Firestore Database**, click **Create database**, choose the Standard edition, a location near your players (London is `europe-west2`) and **production mode**.
6. **Add the rules.** In Firestore's **Rules** tab, delete what's there, paste everything from `firebase/firestore.rules`, and click **Publish**. Don't skip this: the rules protect people's data.
7. **Connect the site.** In `web/js/league/config.js`, replace `null` with the block from step 2, so it reads `export default { apiKey: "...", ... };`. Commit and push in GitHub Desktop.

These settings are meant to be public. Never add a "service account" or "private key" file to the project.

## Check it works

1. Create an account on the live site, pick a club and finish all the games.
2. Open the daily table. You should be on it.
3. Log in on another device. Your streak should show there, and **Account** should show your record. The games can be played again, but the table keeps your first result.
4. Use **Delete account**, then check your entry has gone from the table.

## How it works

- Each game is worth up to 100 points and is saved as soon as it is finished. The home page then shows the share of players you beat and your place among your club's fans. The Today tile shows your place so far, comparing you with each other player on the games you have both finished.
- Finishing every game puts you on that day's table, where anyone can open your five-a-side team.
- **Weekly and monthly tables** add up every point from every finished game, including days someone didn't finish. Weeks start on Sunday and months on the 1st. They are worked out from the daily scores. A day that can no longer change is kept in each browser, so it is read from Firebase about once a week per person.
- **All-time tables** add up the same points since someone made their account. Each person has one running total, rebuilt from their own saved days when they open the site. If a total is missing or behind that person's scores this month, the month's scores are used instead.
- **Places** are always among the people on the table you're looking at, and clubs are ranked the same way. Your club is always listed, even before any of its fans have a score.
- **Tags** (Champions, Title contenders, European football, Mid-table, Safety, Relegation zone) depend on how many are in the table: about 15% each for title contenders, European football, safety and the relegation zone. With 20 players that is 2nd to 4th, 5th to 7th, 15th to 17th and the bottom 3. There is only ever one champion: on a level daily score the best single game decides, and on longer tables, fewer days played.
- Clubs are ranked by their fans' average, so big clubs get no advantage. Neutrals count in the players' table only.
- Only the first result for each game counts. A finished game can be played again as a practice round, with the same questions. Practice results are never saved or sent.
- Streaks and the record on the account page come from the saved days, so they work on any device. Days played before someone made an account stay in the browser they were played in. A person's history is read once a day per browser, one read per day they have played.
- **Friends' tables** rank a few people against each other, for the same four periods. Anyone with an account can be in up to 10, and a table holds up to 50 players. Whoever starts one names it, and the invite link or its 8-letter code lets others in. A table disappears when the last person leaves. Up to three tables get a button each at the top of the leaderboards. With more, they go in a list under **Friends only**.
- Friends' tables reuse the scores already loaded for the main tables, so they add very little Firebase use. The limit of 10 is `MAX_TABLES` in `web/js/league/friends.js`. It is checked by the site, and everything else by the rules in `firebase/firestore.rules`.
- If Firebase doesn't answer within 8 seconds, `web/js/league/patient.js` remakes the connection and asks once more, then the page offers **Try again**. To see how the site copes, open the sample with `&slow=3000` or `&fail=tables` (see `web/js/league/sample.js`).
- Scores are worked out in the player's browser, so someone technical could send a false one. That's fine among friends, but don't offer prizes.

## People's data

You'll be responsible for what the site stores: an email address (in Firebase Authentication), a nickname, a club, daily scores, an all-time total and any friends' tables. Other players see only the nickname, club and scores. **Delete account** removes all of it. The privacy page is `web/js/privacy.js`. Keep it up to date with what the site stores.

## Trying it on this computer

With the local preview running, open http://localhost:8123/?sample. It uses made-up players and sends nothing anywhere. The code `SUNDAY23` joins a made-up friends' table, and `PACKED23` is one that is full.
