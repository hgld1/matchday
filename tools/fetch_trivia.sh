#!/bin/zsh
# Fetches what the trivia game needs from Wikipedia: list articles, and 60 days of page views as a guide to how well known people are.
# Run after build.pl. Usage: fetch_trivia.sh
set -eu; mkdir -p tools/raw/trivia; api=https://en.wikipedia.org/w/api.php; ua="${APP_UA:-football-quiz/1.0}"
get(){ curl -sS -f -m 60 --retry 6 --retry-delay 8 --compressed -A $ua $api "$@" }
page(){ get -G --data-urlencode "page=$2" -d 'action=parse&prop=wikitext&format=json&formatversion=2&redirects=1' -o tools/raw/trivia/$1.json; }
for p in "managers:List of Premier League managers" "clubs:List of Premier League clubs" "boot:Premier League Golden Boot" "glove:Premier League Golden Glove" "season:Premier League Player of the Season" "champions:List of Premier League winning managers"; do page ${p%%:*} ${p#*:}; sleep 1; done
# the final table of every finished season
y=$(date -u +%Y); (( $(date -u +%m) >= 6 )) && y=$((y-1)) || y=$((y-2)); t=(); for (( i=1992; i<=y; i++ )); do e=$(printf %02d $(((i+1)%100))); (( i == 1999 )) && e=2000; (( i < 2007 )) && t+="$i–$e FA Premier League" || t+="$i–$e Premier League"; done
get --data-urlencode "titles=${(j:|:)t}" -d 'action=query&prop=revisions&rvprop=content&rvslots=main&redirects=1&format=json&formatversion=2' -o tools/raw/trivia/seasons.json
# who made the PFA Team of the Year, and the Hall of Fame
t=("Premier League Hall of Fame"); for (( i=1990; i<=y; i+=10 )); do t+="PFA Team of the Year (${i}s)"; done
get --data-urlencode "titles=${(j:|:)t}" -d 'action=query&prop=revisions&rvprop=content&rvslots=main&redirects=1&format=json&formatversion=2' -o tools/raw/trivia/honours.json
perl tools/trivia.pl titles > tools/raw/trivia/titles.txt
rm -f tools/raw/trivia/v_*(N) tools/raw/trivia/views_*(N); split -l 50 -a 3 tools/raw/trivia/titles.txt tools/raw/trivia/v_
views(){ local n=0 more=() out; while (( n < 12 )); do out=tools/raw/trivia/views_${1:t}_$n.json
  get --data-urlencode "titles=$(paste -sd'|' $1)" -d 'action=query&prop=pageviews&pvipdays=60&format=json&formatversion=2&redirects=1' $more -o $out
  more=("${(@f)$(jq -r '.continue // {} | to_entries[] | "--data-urlencode\n\(.key)=\(.value)"' $out)}"); [[ -n "$more[1]" ]] || return 0; n=$((n+1)); sleep 0.3; done }
lane(){ for f in "$@"; do views $f; done }
files=(tools/raw/trivia/v_*); half=$(( ($#files+1)/2 )); lane $files[1,half] & a=$!; lane $files[half+1,-1] & b=$!; wait $a; wait $b
perl tools/trivia.pl build
