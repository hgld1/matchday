# Visitor numbers

The site uses Google Analytics (measurement ID `G-4XESRGPYQ9`, linked to the Firebase project `matchday`). It only counts people who press **Allow** on the home page, so real numbers are higher.

## Where to look

Open analytics.google.com and choose the property `matchday-b6d48`.

- **Right now:** Reports > Realtime.
- **Visitors:** Reports > Engagement > Overview. Full figures take a day or two.
- **Screens opened:** Reports > Engagement > Pages and screens. Each game is listed by name.
- **Finished games, sign-ups and shares:** Reports > Engagement > Events. Look for `finish_banker` (one per game), `sign_up`, `share`, `create_table` and `join_table`.

Sign-ups are counted exactly in Firebase, under Authentication > Users.

## How it works

- `web/js/analytics.js` holds the ID, the question and the list of what is sent. Empty the ID to switch everything off.
- Nothing is loaded from Google Analytics before someone presses Allow. Privacy, at the bottom of the home page, lets them change their mind, which also deletes the cookies.
- Friends' table codes, names and emails are never sent.
- To try the banner on this computer, open http://localhost:8123/?sample&analytics. Nothing is sent.
