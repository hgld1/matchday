#!/bin/zsh
# Rebuilds all player data from scratch, then releases it. Run from the project folder. Takes roughly 40 minutes, mostly waiting for Wikipedia.
set -eu; rm -rf tools/raw; mkdir -p tools/raw
./tools/fetch.sh; ./tools/fetch_seasons.sh; ./tools/fetch_100.sh; ./tools/fetch_wiki.sh; ./tools/fetch_people.sh
perl tools/build.pl | grep -E 'players|DIFFERS'; ./tools/fetch_trivia.sh; perl tools/rate.pl; ./tools/release.sh "$@"
