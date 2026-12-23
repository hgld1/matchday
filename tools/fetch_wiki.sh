#!/bin/zsh
# English Wikipedia infoboxes for the N most famous candidates. Resumable: only asks for players not yet saved.
# Needs tools/raw/titles.json + Q*.json (fetch.sh). Run from the project root.
set -u; setopt null_glob
UA=${APP_UA:-football-quiz/1.0}; N=${1:-2500}
mkdir -p tools/raw/wiki tools/raw/todo
{ cat tools/extra_titles.txt; perl tools/candidates.pl } | awk '!s[$0]++' > tools/raw/candidates.txt
have=(tools/raw/wiki/*.json); : > tools/raw/have.txt
(( $#have )) && cat $have | jq -r '(.query.pages[]?|select(.revisions)|.title),(.query.redirects[]?.from)' | sort -u > tools/raw/have.txt
head -$N tools/raw/candidates.txt | grep -vxFf tools/raw/have.txt > tools/raw/todo.txt
echo "to fetch: $(wc -l < tools/raw/todo.txt)"
rm -f tools/raw/todo/t_*; split -l 50 -a 3 tools/raw/todo.txt tools/raw/todo/t_
stamp=$(date +%s)
for f in tools/raw/todo/t_*; do o=tools/raw/wiki/$stamp-${f:t}.json
 for try in 1 2 3 4; do
  code=$(curl -sS -m 60 --compressed https://en.wikipedia.org/w/api.php -A "$UA" -D tools/raw/hdr -w '%{http_code}' -o $o.part --data-urlencode "titles=$(paste -sd'|' $f)" -d 'action=query&prop=revisions&rvprop=content&rvslots=main&rvsection=0&redirects=1&format=json&formatversion=2')
  [[ $code == 200 ]] && { mv $o.part $o; break }
  w=$(grep -i '^retry-after' tools/raw/hdr | tr -dc 0-9); echo "$f http $code, waiting ${w:-10}s"; sleep ${w:-10}
 done; sleep 1
done; rm -f tools/raw/wiki/*.part
got=$(cat tools/raw/wiki/*.json | jq -r '.query.pages[]?|select(.revisions)|.title' | sort -u | wc -l)
echo "articles saved: $((got))"; (( got >= N*95/100 )) || { echo "too few articles, try again later" >&2; exit 1 }
