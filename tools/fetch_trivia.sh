#!/bin/zsh
# Fetches what the trivia game needs from Wikipedia: list articles, and 60 days of page views as a guide to how well known people are.
# Run after build.pl. Usage: fetch_trivia.sh
set -eu; mkdir -p tools/raw/trivia; source tools/ask.zsh
page(){ ask tools/raw/trivia/$1.json -G --data-urlencode "page=$2" -d 'action=parse&prop=wikitext&format=json&formatversion=2&redirects=1'; }
for p in "managers:List of Premier League managers" "clubs:List of Premier League clubs" "boot:Premier League Golden Boot" "glove:Premier League Golden Glove" "season:Premier League Player of the Season" "champions:List of Premier League winning managers"; do page ${p%%:*} ${p#*:}; sleep 1; done
# the final table of every finished season
y=$(date -u +%Y); (( $(date -u +%m) >= 6 )) && y=$((y-1)) || y=$((y-2)); t=(); for (( i=1992; i<=y; i++ )); do e=$(printf %02d $(((i+1)%100))); (( i == 1999 )) && e=2000; (( i < 2007 )) && t+="$i–$e FA Premier League" || t+="$i–$e Premier League"; done
ask tools/raw/trivia/seasons.json --data-urlencode "titles=${(j:|:)t}" -d 'action=query&prop=revisions&rvprop=content&rvslots=main&redirects=1&format=json&formatversion=2'
# who made the PFA Team of the Year, and the Hall of Fame
t=("Premier League Hall of Fame"); for (( i=1990; i<=y; i+=10 )); do t+="PFA Team of the Year (${i}s)"; done
ask tools/raw/trivia/honours.json --data-urlencode "titles=${(j:|:)t}" -d 'action=query&prop=revisions&rvprop=content&rvslots=main&redirects=1&format=json&formatversion=2'
perl tools/trivia.pl titles > tools/raw/trivia/titles.txt
rm -f tools/raw/trivia/v_*(N) tools/raw/trivia/views_*(N); split -l 50 -a 3 tools/raw/trivia/titles.txt tools/raw/trivia/v_
views(){ local n=0 more=() out; while (( n < 12 )); do out=tools/raw/trivia/views_${1:t}_$n.json
  ask $out --data-urlencode "titles=$(paste -sd'|' $1)" -d 'action=query&prop=pageviews&pvipdays=60&format=json&formatversion=2&redirects=1' $more
  more=("${(@f)$(jq -r '.continue // {} | to_entries[] | "--data-urlencode\n\(.key)=\(.value)"' $out)}"); [[ -n "$more[1]" ]] || return 0; n=$((n+1)); sleep 3; done }
for f in tools/raw/trivia/v_*; do views $f; sleep 3; done
perl tools/trivia.pl build
