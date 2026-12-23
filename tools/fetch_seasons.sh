#!/bin/zsh
# Club lists for recent seasons, which Wikidata is slow to add. Writes tools/raw/seasons_extra.tsv (year <tab> club article).
set -eu; UA=${APP_UA:-football-quiz/1.0}
mkdir -p tools/raw; y=$(date +%Y); (( $(date +%-m) < 8 )) && y=$((y-1))
: > tools/raw/seasons_extra.tsv
for s in $((y-1)) $y; do
  t="${s}–$(printf %02d $(((s+1)%100))) Premier League"
  curl -sS -f -m 40 --retry 4 --compressed -G https://en.wikipedia.org/w/index.php -A "$UA" --data-urlencode "title=$t" -d action=raw \
   | grep -oE 'name_[A-Z]+ *= *\[\[[^]|]+' | sed 's/.*\[\[//; s/ *$//' | sort -u | sed "s/^/$s	/" > tools/raw/season_$s.tsv
  n=$(wc -l < tools/raw/season_$s.tsv); echo "$t: $((n)) clubs"; (( n == 20 )) || { echo "expected 20 clubs" >&2; exit 1 }
  cat tools/raw/season_$s.tsv >> tools/raw/seasons_extra.tsv; sleep 1
done
