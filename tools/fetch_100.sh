#!/bin/zsh
curl -sS -f -m 30 --compressed -G https://en.wikipedia.org/w/api.php -A "${APP_UA:-football-quiz/1.0}" -d 'action=query&prop=revisions&rvprop=content&rvslots=main&redirects=1&format=json&formatversion=2' --data-urlencode 'titles=List of footballers with 100 or more Premier League goals' -o tools/raw/club100.json
