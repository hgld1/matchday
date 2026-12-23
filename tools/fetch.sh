#!/bin/zsh
# Club spells for every Premier League club, from Wikidata (CC0). Three queries at a time, under Wikidata's limit of five.
set -u; export UA=${APP_UA:-football-quiz/1.0}; mkdir -p tools/raw
get(){ curl -sS -f -m 90 --retry 4 --retry-delay 8 --retry-all-errors https://query.wikidata.org/sparql -H 'Accept: application/sparql-results+json' -A "$UA" --data-urlencode "query=$1" -o "$2.part" && mv "$2.part" "$2" || { echo "FAILED $2" >&2; return 1 } }
get 'SELECT ?club ?clubLabel ?year WHERE { ?s wdt:P3450 wd:Q9448; wdt:P1923 ?club; rdfs:label ?l. FILTER(LANG(?l)="en") BIND(SUBSTR(?l,1,4) AS ?year) SERVICE wikibase:label { bd:serviceParam wikibase:language "en". } }' tools/raw/seasons.json || exit 1
ids=($(jq -r '.results.bindings[].club.value|split("/")|last' tools/raw/seasons.json | sort -u)); all="wd:${(j. wd:.)ids}"
club(){ [[ -s tools/raw/$1.json ]] && return; get "SELECT ?p ?name ?links ?st ?start ?end ?nat ?sportnat WHERE {
  ?p p:P54 ?st. ?st ps:P54 wd:$1. ?p wikibase:sitelinks ?links. FILTER(?links>=8)
  ?st pq:P580 ?start. FILTER(YEAR(?start)>=1980) OPTIONAL{?st pq:P582 ?end}
  OPTIONAL{?p wdt:P27/rdfs:label ?nat. FILTER(LANG(?nat)='en')}
  OPTIONAL{?p wdt:P1532/rdfs:label ?sportnat. FILTER(LANG(?sportnat)='en')}
  ?p rdfs:label ?name. FILTER(LANG(?name)='en') }" tools/raw/$1.json; sleep 1; }
for lane in 1 2 3; do ( for ((i=lane;i<=$#ids;i+=3)); do club $ids[i]; done ) & done; wait
# article titles for those players, plus well-known players whose spells have no dates on Wikidata
art='?a schema:about ?p; schema:isPartOf <https://en.wikipedia.org/>; schema:name ?title'
get "SELECT DISTINCT ?p ?title WHERE { VALUES ?c { $all } ?p p:P54 ?s. ?s ps:P54 ?c; pq:P580 ?start. FILTER(YEAR(?start)>=1980) ?p wikibase:sitelinks ?l. FILTER(?l>=8) $art }" tools/raw/titles.json || exit 1
get "SELECT DISTINCT ?p ?title ?links WHERE { VALUES ?c { $all } ?p p:P54 ?s. ?s ps:P54 ?c. FILTER NOT EXISTS { ?s pq:P580 ?x } ?p wikibase:sitelinks ?links; wdt:P569 ?b. FILTER(?links>=25 && YEAR(?b)>=1955) $art }" tools/raw/undated.json || exit 1
for c in $ids; do [[ -s tools/raw/$c.json ]] || { echo "missing club $c" >&2; exit 1 }; done
echo "$#ids clubs, $(jq '.results.bindings|length' tools/raw/titles.json) players"
