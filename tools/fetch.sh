#!/bin/zsh
# Which clubs were in the Premier League each season, from Wikidata (CC0).
set -u; ua=${APP_UA:-football-quiz/1.0}; mkdir -p tools/raw
curl -sS -f -m 90 --retry 4 --retry-delay 8 --retry-all-errors https://query.wikidata.org/sparql -H 'Accept: application/sparql-results+json' -A "$ua" -o tools/raw/seasons.json --data-urlencode 'query=SELECT ?club ?clubLabel ?year WHERE { ?s wdt:P3450 wd:Q9448; wdt:P1923 ?club; rdfs:label ?l. FILTER(LANG(?l)="en") BIND(SUBSTR(?l,1,4) AS ?year) SERVICE wikibase:label { bd:serviceParam wikibase:language "en". } }' || exit 1
echo "$(jq '[.results.bindings[].club.value]|unique|length' tools/raw/seasons.json) clubs"
