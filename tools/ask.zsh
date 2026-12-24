# ask FILE curl-options...: one Wikipedia API request, waiting as long as Wikipedia says when it is busy. FILE.gz is saved compressed.
ua=${APP_UA:-football-quiz/1.0}; api=https://en.wikipedia.org/w/api.php
ask(){ local out=$1 try s t=tools/raw/answer.$$; shift; for try in {1..8}; do
  if [[ $(curl -sS -m 90 --compressed $api -A "$ua" -D $t.h -w '%{http_code}' -o $t "$@") == 200 ]] && jq -e '.query // .parse' $t >/dev/null 2>&1; then
    if [[ $out == *.gz ]]; then gzip -c $t > $out.part; else cp $t $out.part; fi; mv $out.part $out; rm -f $t $t.h; return 0; fi
  s=$(grep -i '^retry-after' $t.h | tr -dc 0-9); sleep ${s:-$((try*5))}; done; rm -f $t $t.h; echo "FAILED $out" >&2; return 1 }
