#!/bin/zsh
# For everyone fetch_wiki.sh found, from Wikidata (CC0): nationality, position, how many Wikipedias have an article on
# them, and the dates of their club spells, which settle whether a short spell fell inside a Premier League season.
set -u; setopt null_glob; ua=${APP_UA:-football-quiz/1.0}; o=tools/raw/people; mkdir -p $o
get(){ [[ -s $2 ]] && return 0; curl -sS -f -m 90 --retry 5 --retry-delay 10 --retry-all-errors https://query.wikidata.org/sparql -H 'Accept: application/sparql-results+json' -A "$ua" --data-urlencode "query=$1" -o "$2.part" && mv "$2.part" "$2" || { echo "FAILED $2" >&2; return 1 } }
clubs=$(jq -r '[.results.bindings[].club.value|split("/")|last]|unique|map("wd:"+.)|join(" ")' tools/raw/seasons.json)
cat tools/raw/wiki/*.tsv | cut -f3 | grep "^Q" | sort -u > $o/ids.new; cmp -s $o/ids.new $o/ids || rm -f $o/*.json; mv $o/ids.new $o/ids; rm -f $o/i_*; split -l 400 -a 2 $o/ids $o/i_
lane(){ local f v; for f in "$@"; do v="wd:$(paste -sd' ' $f | sed 's/ / wd:/g')"
  get "SELECT ?p ?links (GROUP_CONCAT(DISTINCT ?n;separator='|') AS ?nat) (GROUP_CONCAT(DISTINCT ?s;separator='|') AS ?sport) (GROUP_CONCAT(DISTINCT ?q;separator='|') AS ?pos) WHERE { VALUES ?p { $v } ?p wikibase:sitelinks ?links. OPTIONAL{?p wdt:P27/rdfs:label ?n. FILTER(LANG(?n)='en')} OPTIONAL{?p wdt:P1532/rdfs:label ?s. FILTER(LANG(?s)='en')} OPTIONAL{?p wdt:P413/rdfs:label ?q. FILTER(LANG(?q)='en')} } GROUP BY ?p ?links" $o/who_${f:t}.json; sleep 1
  get "SELECT ?p ?club ?start ?sp ?end ?ep WHERE { VALUES ?p { $v } VALUES ?club { $clubs } ?p p:P54 ?st. ?st ps:P54 ?club. OPTIONAL{?st pqv:P580 [wikibase:timeValue ?start; wikibase:timePrecision ?sp]} OPTIONAL{?st pqv:P582 [wikibase:timeValue ?end; wikibase:timePrecision ?ep]} }" $o/spells_${f:t}.json; sleep 1; done }
f=($o/i_*); h=$(( ($#f+1)/2 )); lane $f[1,h] & a=$!; lane $f[h+1,-1] & b=$!; wait $a; wait $b
for x in $f; do [[ -s $o/who_${x:t}.json && -s $o/spells_${x:t}.json ]] || { echo "missing part of the Wikidata answers" >&2; exit 1 }; done
echo "$(( $(wc -l < $o/ids) )) people"
